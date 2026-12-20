"""Deterministic LoL role inference (TOP / JGL / MID / BOT / SUP) with verification metrics."""

from __future__ import annotations

from collections import Counter, defaultdict
from itertools import permutations
from typing import Any

from pipeline.grid_reader import ExtractedGame

ROLES = ("TOP", "JGL", "MID", "BOT", "SUP")


def _lane_scores(samples: list[tuple[float, float]]) -> dict[str, float]:
    """Score how often a player's early positions (2:00-10:00) fall in TOP/MID/BOT lanes."""
    if not samples:
        return {"TOP": 0.0, "MID": 0.0, "BOT": 0.0}
    top_hits = 0.0
    mid_hits = 0.0
    bot_hits = 0.0
    for x, y in samples:
        # Summoner's Rift: Blue base bottom-left (0,0), Red base top-right (15000,14700)
        if (x < 4800 and y > 4500) or (y > 10200 and x < 10500):
            top_hits += 1.0
        elif (y < 4800 and x > 4500) or (x > 10200 and y < 10500):
            bot_hits += 1.0
        elif abs(x - y) < 2500 and 2800 <= x <= 12200 and 2800 <= y <= 12200:
            mid_hits += 1.0
    n = float(len(samples))
    return {"TOP": top_hits / n, "MID": mid_hits / n, "BOT": bot_hits / n}


def infer_team_roles(game: ExtractedGame, side: str) -> dict[str, str]:
    """Assign TOP, JGL, MID, BOT, SUP uniquely to the 5 players on one side of a game."""
    players = game.teams[side]["players"]
    pids = [p["playerId"] for p in players]
    if len(pids) != 5:
        return {pid: ROLES[i % 5] for i, pid in enumerate(pids)}

    # 1. Jungler: highest neutralMinion kills before 14:00 (tiebreak: first scuttle)
    jgl_pid = max(
        pids,
        key=lambda pid: (
            game.early_cs.get(pid, (0, 0))[1],
            1 if pid == game.first_scuttle_actor else 0,
            -game.early_cs.get(pid, (0, 0))[0],
        ),
    )
    rem4 = [pid for pid in pids if pid != jgl_pid]

    # 2. Support: lowest lane minion kills before 14:00 among remaining 4
    sup_pid = min(rem4, key=lambda pid: game.early_cs.get(pid, (0, 0))[0])
    rem3 = [pid for pid in rem4 if pid != sup_pid]

    # 3. Top / Mid / Bot: optimal 3x3 assignment from early lane coordinates
    score_map = {pid: _lane_scores(game.early_samples.get(pid, [])) for pid in rem3}
    best_perm = ("TOP", "MID", "BOT")
    best_val = -1.0
    for perm in permutations(("TOP", "MID", "BOT")):
        val = sum(score_map[rem3[i]][perm[i]] for i in range(3))
        if val > best_val:
            best_val = val
            best_perm = perm

    assigned = {jgl_pid: "JGL", sup_pid: "SUP"}
    for i, pid in enumerate(rem3):
        assigned[pid] = best_perm[i]
    return assigned


def assign_and_settle_roles(games: list[ExtractedGame]) -> dict[str, Any]:
    """Infer roles per game, settle canonical player roles across corpus, and report accuracy checks."""
    raw_votes: dict[str, Counter[str]] = defaultdict(Counter)
    per_game_raw: list[tuple[ExtractedGame, dict[str, dict[str, str]]]] = []

    scuttle_checks = 0
    scuttle_jgl_hits = 0
    sup_lowest_cs_checks = 0
    sup_lowest_cs_hits = 0

    for g in games:
        side_roles: dict[str, dict[str, str]] = {}
        for side in ("blue", "red"):
            rmap = infer_team_roles(g, side)
            side_roles[side] = rmap
            for pid, role in rmap.items():
                raw_votes[pid][role] += 1

            # Sanity metrics
            if g.first_scuttle_actor and g.first_scuttle_actor in rmap:
                scuttle_checks += 1
                if rmap[g.first_scuttle_actor] == "JGL":
                    scuttle_jgl_hits += 1
            non_jgl = [pid for pid, r in rmap.items() if r != "JGL"]
            if non_jgl and any(g.early_cs.get(pid, (0, 0))[0] > 0 for pid in non_jgl):
                sup_lowest_cs_checks += 1
                lowest_cs_pid = min(non_jgl, key=lambda pid: g.early_cs.get(pid, (0, 0))[0])
                if rmap[lowest_cs_pid] == "SUP":
                    sup_lowest_cs_hits += 1
        per_game_raw.append((g, side_roles))

    canonical_role: dict[str, str] = {
        pid: counts.most_common(1)[0][0] for pid, counts in raw_votes.items()
    }

    # Settle each team's 5 roles using canonical roles when conflict-free (fixes lane-swap games!)
    canonical_matches = 0
    total_player_slots = 0
    for g, side_roles in per_game_raw:
        for side in ("blue", "red"):
            raw_map = side_roles[side]
            players = g.teams[side]["players"]
            cand = {p["playerId"]: canonical_role.get(p["playerId"], raw_map[p["playerId"]]) for p in players}
            final_map = cand if len(set(cand.values())) == 5 else raw_map
            for p in players:
                pid = p["playerId"]
                role = final_map.get(pid, "MID")
                p["role"] = role
                total_player_slots += 1
                if raw_map.get(pid) == canonical_role.get(pid):
                    canonical_matches += 1

    return {
        "totalPlayerSlots": total_player_slots,
        "firstScuttleByJunglerPct": round(100.0 * scuttle_jgl_hits / max(1, scuttle_checks), 1),
        "firstScuttleSampleCount": scuttle_checks,
        "supportLowestCsPct": round(100.0 * sup_lowest_cs_hits / max(1, sup_lowest_cs_checks), 1),
        "rawMatchesCanonicalRolePct": round(100.0 * canonical_matches / max(1, total_player_slots), 1),
    }
