"""TapeRoom full GRID LoL corpus pipeline & LICENSE §4(b) hosted demo-pack builder.

Worker processes parse each .jsonl.zst series, infer per-game roles, detect 14:00+
60-second turning-point clips, and discard full-game frame arrays before IPC return —
cutting cross-process memory & serialization by >95% across all 745 LoL series.

Usage:
    python -m pipeline.build                  # Full 745-series / 1,682-valid-game build
    python -m pipeline.build --lcs-only       # Fast LCS 2026-only build
"""

from __future__ import annotations

import argparse
import csv
import json
import os
import time
from collections import Counter, defaultdict
from concurrent.futures import ProcessPoolExecutor, as_completed
from pathlib import Path
from typing import Any

from pipeline.grid_reader import MAP_BOUNDS, parse_series_file
from pipeline.roles import infer_team_roles
from pipeline.turning_points import (
    _find_frame_at,
    _gold_diff_blue,
    _is_2026_record,
    build_break_discriminators,
    compute_league_baseline,
    compute_pit_setup_signal,
    detect_turning_points,
    rank_break_lift,
)

LICENSE_NOTICE = (
    "Match data provided by GRID. League of Legends is a trademark of Riot Games, Inc. "
    "This project is not endorsed by Riot Games. Hosted demo contains aggregated team statistics "
    "plus 5 small 75-second turning-point demonstration excerpts (<0.01% of corpus) strictly under "
    "Sky's The Limit 2026 GRID Hackathon License Section 4(b)."
)


def _load_dotenv(root: Path) -> None:
    env_file = root / ".env"
    if not env_file.exists():
        return
    for raw in env_file.read_text(encoding="utf-8").splitlines():
        line = raw.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        k, v = line.split("=", 1)
        os.environ.setdefault(k.strip(), v.strip().strip('"').strip("'"))


def _resolve_data_dir(root: Path, cli_dir: str | None) -> Path:
    if cli_dir:
        return Path(cli_dir)
    if os.environ.get("STL_DATA_DIR"):
        return Path(os.environ["STL_DATA_DIR"])
    candidates = [
        root.parent / "stl-hackathon-2026-grid-starter",
    ]
    for c in candidates:
        if c.exists():
            return c
    return candidates[0]


def _worker_process_series(
    args: tuple[str, dict[str, Any], dict[tuple[str, str, int], dict[str, Any]]],
) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    """Parse one series in a worker process and return compact game summaries + 60s clips."""
    fpath, smeta, valid_idx = args
    games = parse_series_file(Path(fpath), smeta, valid_idx)
    summaries: list[dict[str, Any]] = []
    clips: list[dict[str, Any]] = []

    for g in games:
        side_roles: dict[str, dict[str, str]] = {}
        scuttle_checked = False
        scuttle_hit = False
        sup_checks = 0
        sup_hits = 0

        for side in ("blue", "red"):
            rmap = infer_team_roles(g, side)
            side_roles[side] = rmap
            for p in g.teams[side]["players"]:
                p["role"] = rmap.get(p["playerId"], "MID")

            if g.first_scuttle_actor and g.first_scuttle_actor in rmap:
                scuttle_checked = True
                scuttle_hit = rmap[g.first_scuttle_actor] == "JGL"

            non_jgl = [pid for pid, r in rmap.items() if r != "JGL"]
            if non_jgl and any(g.early_cs.get(pid, (0, 0))[0] > 0 for pid in non_jgl):
                sup_checks += 1
                lowest_cs_pid = min(non_jgl, key=lambda pid: g.early_cs.get(pid, (0, 0))[0])
                if rmap[lowest_cs_pid] == "SUP":
                    sup_hits += 1

        game_clips = detect_turning_points(g, max_per_game=2)
        clips.extend(game_clips)

        f15 = _find_frame_at(g.frames, min(900, g.duration_sec))
        g15_blue = _gold_diff_blue(f15)

        summaries.append(
            {
                "seriesId": g.series_id,
                "gameId": g.game_id,
                "gameNumber": g.game_number,
                "event": g.event,
                "stage": g.stage,
                "startedAt": g.started_at,
                "date": g.started_at[:10],
                "patch": g.patch,
                "durationSec": g.duration_sec,
                "g15Blue": g15_blue,
                "teams": g.teams,
                "draftActions": g.draft_actions,
                "scuttleChecked": scuttle_checked,
                "scuttleHit": scuttle_hit,
                "supChecks": sup_checks,
                "supHits": sup_hits,
            }
        )
    return summaries, clips


def _settle_roles_and_aggregate(
    game_summaries: list[dict[str, Any]],
    all_clips: list[dict[str, Any]],
) -> tuple[dict[str, Any], list[dict[str, Any]]]:
    """Settle canonical roles across the full corpus, patch clips, and aggregate team profiles."""
    raw_votes: dict[str, Counter[str]] = defaultdict(Counter)
    scuttle_checks = 0
    scuttle_hits = 0
    sup_checks = 0
    sup_hits = 0

    for g in game_summaries:
        if g["scuttleChecked"]:
            scuttle_checks += 1
            if g["scuttleHit"]:
                scuttle_hits += 1
        sup_checks += g["supChecks"]
        sup_hits += g["supHits"]
        for side in ("blue", "red"):
            for p in g["teams"][side]["players"]:
                raw_votes[p["playerId"]][p["role"]] += 1

    canonical: dict[str, str] = {pid: cnts.most_common(1)[0][0] for pid, cnts in raw_votes.items()}

    total_slots = 0
    canonical_matches = 0
    for g in game_summaries:
        for side in ("blue", "red"):
            players = g["teams"][side]["players"]
            cand = {p["playerId"]: canonical.get(p["playerId"], p["role"]) for p in players}
            use_canonical = len(set(cand.values())) == 5
            for p in players:
                total_slots += 1
                if p["role"] == canonical.get(p["playerId"]):
                    canonical_matches += 1
                if use_canonical:
                    p["role"] = cand[p["playerId"]]

    # Update clip roster roles with canonical roles (when conflict-free per side)
    for c in all_clips:
        for side in ("blue", "red"):
            side_p = [p for p in c["roster"] if p["side"] == side]
            cand = {p["id"]: canonical.get(p["id"], p["role"]) for p in side_p}
            if len(set(cand.values())) == 5:
                for p in side_p:
                    p["role"] = cand[p["id"]]

    role_metrics = {
        "totalPlayerSlots": total_slots,
        "firstScuttleByJunglerPct": round(100.0 * scuttle_hits / max(1, scuttle_checks), 1),
        "firstScuttleSampleCount": scuttle_checks,
        "supportLowestCsPct": round(100.0 * sup_hits / max(1, sup_checks), 1),
        "rawMatchesCanonicalRolePct": round(100.0 * canonical_matches / max(1, total_slots), 1),
    }

    # Aggregate team profiles (scope teams with >=3 2026 games to 2026 so departed 2025 rosters stay isolated)
    league_baseline_all = compute_league_baseline(all_clips)
    clips_2026 = [c for c in all_clips if _is_2026_record(c.get("event", ""), c.get("date", ""))]
    league_baseline_2026 = compute_league_baseline(clips_2026) if clips_2026 else league_baseline_all

    games_2026_count: Counter[str] = Counter()
    for g in game_summaries:
        if _is_2026_record(g["event"], g["date"]):
            for side in ("blue", "red"):
                games_2026_count[g["teams"][side]["teamId"]] += 1
    scoped_2026_teams = {tid for tid, cnt in games_2026_count.items() if cnt >= 3}

    team_stats: dict[str, dict[str, Any]] = {}

    def _get(tid: str, name: str) -> dict[str, Any]:
        rec = team_stats.get(tid)
        if rec is None:
            rec = {
                "teamId": tid,
                "name": name,
                "events": set(),
                "games": 0,
                "wins": 0,
                "blueGames": 0,
                "blueWins": 0,
                "redGames": 0,
                "redWins": 0,
                "lead15Games": 0,
                "lead15Wins": 0,
                "deficit15Games": 0,
                "deficit15Wins": 0,
                "baronPPValues": [],
                "visionEndValues": [],
                "forwardEndValues": [],
                "breaksAgainst": Counter(),
                "breaksCaused": Counter(),
                "breakSwingSum": defaultdict(int),
                "breakClips": [],
                "gainClips": [],
                "championStats": defaultdict(lambda: {"picks": 0, "wins": 0, "roles": Counter()}),
                "champBreakCaused": defaultdict(Counter),
                "champBreakSuffered": defaultdict(Counter),
                "playerPools": defaultdict(
                    lambda: {"name": "", "roles": Counter(), "champions": defaultdict(lambda: {"picks": 0, "wins": 0})}
                ),
                "bansAgainst": Counter(),
                "recentDate": "",
                "latestGameKey": ("", "", 0),
                "latestStarterIds": set(),
            }
            team_stats[tid] = rec
        if name:
            rec["name"] = name
        return rec

    for g in game_summaries:
        g_is_2026 = _is_2026_record(g["event"], g["date"])
        g15_blue = g["g15Blue"]
        g_key = (g.get("startedAt") or g["date"], g["seriesId"], g["gameNumber"])
        for side in ("blue", "red"):
            t = g["teams"][side]
            tid = t["teamId"]
            if tid in scoped_2026_teams and not g_is_2026:
                continue
            rec = _get(tid, t["name"])
            rec["events"].add(g["event"])
            rec["games"] += 1
            if t["won"]:
                rec["wins"] += 1
            if side == "blue":
                rec["blueGames"] += 1
                if t["won"]:
                    rec["blueWins"] += 1
            else:
                rec["redGames"] += 1
                if t["won"]:
                    rec["redWins"] += 1
            if g["date"] > rec["recentDate"]:
                rec["recentDate"] = g["date"]
            if g_key >= rec["latestGameKey"]:
                rec["latestGameKey"] = g_key
                rec["latestStarterIds"] = {p["playerId"] for p in t["players"]}

            g15_team = g15_blue if side == "blue" else -g15_blue
            if g15_team >= 1000:
                rec["lead15Games"] += 1
                if t["won"]:
                    rec["lead15Wins"] += 1
            elif g15_team <= -1000:
                rec["deficit15Games"] += 1
                if t["won"]:
                    rec["deficit15Wins"] += 1

            for bp in t.get("baronPowerPlays") or []:
                rec["baronPPValues"].append(int(bp["value"]))
            if t.get("finalVision") is not None:
                rec["visionEndValues"].append(float(t["finalVision"]))
            if t.get("finalForwardPct") is not None:
                rec["forwardEndValues"].append(float(t["finalForwardPct"]))

            for p in t["players"]:
                champ = p["champion"]
                role = p.get("role", "MID")
                cs = rec["championStats"][champ]
                cs["picks"] += 1
                if t["won"]:
                    cs["wins"] += 1
                cs["roles"][role] += 1

                pp = rec["playerPools"][p["playerId"]]
                pp["name"] = p["name"]
                pp["roles"][role] += 1
                pp["champions"][champ]["picks"] += 1
                if t["won"]:
                    pp["champions"][champ]["wins"] += 1

        blue_tid = g["teams"]["blue"]["teamId"]
        red_tid = g["teams"]["red"]["teamId"]
        for da in g["draftActions"]:
            if da["type"] == "ban" and da["champion"]:
                if da["teamId"] == blue_tid and (red_tid not in scoped_2026_teams or g_is_2026) and red_tid in team_stats:
                    team_stats[red_tid]["bansAgainst"][da["champion"]] += 1
                elif da["teamId"] == red_tid and (blue_tid not in scoped_2026_teams or g_is_2026) and blue_tid in team_stats:
                    team_stats[blue_tid]["bansAgainst"][da["champion"]] += 1

    for clip in all_clips:
        c_is_2026 = _is_2026_record(clip.get("event", ""), clip.get("date", ""))
        btid = clip["breakingTeamId"]
        gtid = clip["gainingTeamId"]
        btype = clip["breakType"]
        roster = clip.get("roster") or []
        if btid in team_stats and (btid not in scoped_2026_teams or c_is_2026):
            team_stats[btid]["breaksAgainst"][btype] += 1
            team_stats[btid]["breakSwingSum"][btype] += int(clip["goldSwingBreaking"])
            team_stats[btid]["breakClips"].append(clip)
            for p in roster:
                if p.get("side") == clip.get("breakingSide") and p.get("champion"):
                    team_stats[btid]["champBreakSuffered"][p["champion"]][btype] += 1
        if gtid in team_stats and (gtid not in scoped_2026_teams or c_is_2026):
            team_stats[gtid]["breaksCaused"][btype] += 1
            team_stats[gtid]["gainClips"].append(clip)
            for p in roster:
                if p.get("side") == clip.get("gainingSide") and p.get("champion"):
                    team_stats[gtid]["champBreakCaused"][p["champion"]][btype] += 1

    profiles: list[dict[str, Any]] = []
    for tid, r in team_stats.items():
        if r["games"] < 3:
            continue
        total_breaks = sum(r["breaksAgainst"].values())
        baseline = league_baseline_2026 if tid in scoped_2026_teams else league_baseline_all
        break_discriminators = build_break_discriminators(r["breakClips"], r["gainClips"], baseline)

        top_champs = []
        for champ, cs in sorted(
            r["championStats"].items(),
            key=lambda kv: (kv[1]["picks"], kv[1]["wins"]),
            reverse=True,
        )[:15]:
            role = cs["roles"].most_common(1)[0][0] if cs["roles"] else "MID"
            caused_map = r["champBreakCaused"].get(champ, {})
            suffered_map = r["champBreakSuffered"].get(champ, {})
            btypes = sorted(set(caused_map.keys()) | set(suffered_map.keys()))
            break_contexts = {
                bt: {"caused": int(caused_map.get(bt, 0)), "suffered": int(suffered_map.get(bt, 0))}
                for bt in btypes
            }
            top_champs.append(
                {
                    "champion": champ,
                    "role": role,
                    "picks": cs["picks"],
                    "wins": cs["wins"],
                    "winRatePct": round(100.0 * cs["wins"] / max(1, cs["picks"]), 1),
                    "bansAgainst": r["bansAgainst"].get(champ, 0),
                    "breakContexts": break_contexts,
                }
            )

        latest_starters = r["latestStarterIds"]
        roster_pools = []
        for pid, pp in sorted(
            r["playerPools"].items(),
            key=lambda kv: (kv[0] not in latest_starters, -sum(c["picks"] for c in kv[1]["champions"].values())),
        )[:7]:
            role = pp["roles"].most_common(1)[0][0] if pp["roles"] else "MID"
            pool_list = [
                {
                    "champion": cname,
                    "picks": cval["picks"],
                    "wins": cval["wins"],
                    "winRatePct": round(100.0 * cval["wins"] / max(1, cval["picks"]), 1),
                }
                for cname, cval in sorted(
                    pp["champions"].items(),
                    key=lambda kv: (kv[1]["picks"], kv[1]["wins"]),
                    reverse=True,
                )[:14]
            ]
            roster_pools.append(
                {
                    "playerId": pid,
                    "name": pp["name"],
                    "role": role,
                    "games": sum(c["picks"] for c in pp["champions"].values()),
                    "champions": pool_list,
                }
            )

        avg_bpp = round(sum(r["baronPPValues"]) / len(r["baronPPValues"])) if r["baronPPValues"] else 0
        avg_vis = round(sum(r["visionEndValues"]) / len(r["visionEndValues"]), 1) if r["visionEndValues"] else None
        avg_fwd = round(sum(r["forwardEndValues"]) / len(r["forwardEndValues"]), 1) if r["forwardEndValues"] else None
        is_lcs26 = any("LCS" in ev and "2026" in ev for ev in r["events"])

        profiles.append(
            {
                "teamId": tid,
                "name": r["name"],
                "isLcs2026": is_lcs26,
                "seasonScope": "2026" if tid in scoped_2026_teams else "all",
                "events": sorted(r["events"]),
                "recentDate": r["recentDate"],
                "games": r["games"],
                "wins": r["wins"],
                "winRatePct": round(100.0 * r["wins"] / max(1, r["games"]), 1),
                "blueWinRatePct": round(100.0 * r["blueWins"] / max(1, r["blueGames"]), 1),
                "redWinRatePct": round(100.0 * r["redWins"] / max(1, r["redGames"]), 1),
                "lead15ConversionPct": round(100.0 * r["lead15Wins"] / max(1, r["lead15Games"]), 1)
                if r["lead15Games"]
                else None,
                "lead15Sample": r["lead15Games"],
                "deficit15ComebackPct": round(100.0 * r["deficit15Wins"] / max(1, r["deficit15Games"]), 1)
                if r["deficit15Games"]
                else None,
                "deficit15Sample": r["deficit15Games"],
                "avgBaronPowerPlay": avg_bpp,
                "baronSample": len(r["baronPPValues"]),
                "avgEndVision": avg_vis,
                "avgForwardPct": avg_fwd,
                "totalBreaksAgainst": total_breaks,
                "totalBreaksCaused": sum(r["breaksCaused"].values()),
                "breakBreakdown": break_discriminators["breakBreakdown"],
                "breakZones": break_discriminators["breakZones"],
                "timingBreakdown": break_discriminators["timingBreakdown"],
                "avgPitSetupDelta": break_discriminators["avgPitSetupDelta"],
                "avgPitSetupDeltaWhenGaining": break_discriminators["avgPitSetupDeltaWhenGaining"],
                "outnumberedBreakPct": break_discriminators["outnumberedBreakPct"],
                "leagueOutnumberedBreakPct": break_discriminators["leagueOutnumberedBreakPct"],
                "pitBreakSample": break_discriminators["pitBreakSample"],
                "pitGainSample": break_discriminators["pitGainSample"],
                "topChampions": top_champs,
                "rosterPools": roster_pools,
            }
        )

    profiles.sort(key=lambda p: (not p["isLcs2026"], p["name"] != "Cloud9 Kia", -p["games"]))
    return role_metrics, profiles


def _run_time_split_backtest(game_summaries: list[dict[str, Any]], all_clips: list[dict[str, Any]]) -> dict[str, Any]:
    """External validity test (L02): train break profiles strictly BEFORE LCS Split 3 Playoffs,
    then compare frequency- and league-relative team break predictions on Split 3 Playoffs."""
    playoff_series = {
        g["seriesId"] for g in game_summaries if "LCS - Split 3 2026" in g["event"] and "Playoff" in g["stage"]
    }
    train_clips = [c for c in all_clips if c["seriesId"] not in playoff_series and c["date"] < "2026-09-10"]
    test_clips = [c for c in all_clips if c["seriesId"] in playoff_series]

    prior_breaks: dict[str, Counter[str]] = {}
    for c in train_clips:
        btid = c["breakingTeamId"]
        prior_breaks.setdefault(btid, Counter())[c["breakType"]] += 1

    evaluated = 0
    teams_evaluated: set[str] = set()
    top1_hits = 0
    top2_hits = 0
    baseline_hits = 0
    global_top1_hits = 0
    lift_top1_hits = 0
    lift_top2_hits = 0
    lift_top1_expected = 0.0
    lift_top2_expected = 0.0
    global_breaks = Counter(c["breakType"] for c in train_clips)
    global_total = sum(global_breaks.values())
    league_share = {break_type: 100.0 * count / max(1, global_total) for break_type, count in global_breaks.items()}
    global_top1 = [k for k, _ in global_breaks.most_common(1)]
    global_top2 = [k for k, _ in global_breaks.most_common(2)]

    for c in test_clips:
        btid = c["breakingTeamId"]
        hist = prior_breaks.get(btid)
        if not hist or sum(hist.values()) < 3:
            continue
        evaluated += 1
        teams_evaluated.add(btid)
        top2 = [k for k, _ in hist.most_common(2)]
        lift_ranked = rank_break_lift(hist, league_share)
        lift_top2 = [row["breakType"] for row in lift_ranked[:2]]
        if c["breakType"] == top2[0]:
            top1_hits += 1
        if c["breakType"] in top2:
            top2_hits += 1
        if c["breakType"] in global_top2:
            baseline_hits += 1
        if c["breakType"] in global_top1:
            global_top1_hits += 1
        if c["breakType"] == lift_top2[0]:
            lift_top1_hits += 1
        if c["breakType"] in lift_top2:
            lift_top2_hits += 1
        lift_top1_expected += league_share.get(lift_top2[0], 0.0) / 100.0
        lift_top2_expected += sum(league_share.get(break_type, 0.0) for break_type in lift_top2) / 100.0

    lift_top1_match_pct = round(100.0 * lift_top1_hits / max(1, evaluated), 1)
    lift_top1_league_expected_pct = round(100.0 * lift_top1_expected / max(1, evaluated), 1)

    return {
        "splitDescription": "Train: pre-2026-09-10 matches -> Test: LCS Split 3 2026 Playoffs",
        "playoffSeriesCount": len(playoff_series),
        "evaluatedPlayoffBreaks": evaluated,
        "teamTop1MatchPct": round(100.0 * top1_hits / max(1, evaluated), 1),
        "teamTop2MatchPct": round(100.0 * top2_hits / max(1, evaluated), 1),
        "globalTop2BaselinePct": round(100.0 * baseline_hits / max(1, evaluated), 1),
        "globalTop1BaselinePct": round(100.0 * global_top1_hits / max(1, evaluated), 1),
        "liftTop1MatchPct": lift_top1_match_pct,
        "liftTop2MatchPct": round(100.0 * lift_top2_hits / max(1, evaluated), 1),
        "liftTop1LeagueExpectedPct": lift_top1_league_expected_pct,
        "liftTop2LeagueExpectedPct": round(100.0 * lift_top2_expected / max(1, evaluated), 1),
        "liftTop1EdgePp": round(lift_top1_match_pct - lift_top1_league_expected_pct, 1),
        "teamsEvaluated": len(teams_evaluated),
        "liftMethod": (
            "Rank each team's training break share minus training league share; ties by count then break type. "
            "League-expected hit rates sum training league shares of the predicted types."
        ),
    }


def _run_rolling_chronological_backtest(
    all_clips: list[dict[str, Any]],
    min_team_prior: int = 8,
    min_global_prior: int = 50,
) -> dict[str, Any]:
    """Expanding-window series-level chronological backtest across all 2026 matches (zero same-series leakage)."""
    by_series: dict[str, list[dict[str, Any]]] = defaultdict(list)
    for clip in all_clips:
        by_series[clip["seriesId"]].append(clip)

    ordered_series = sorted(
        by_series.items(),
        key=lambda kv: (min(c.get("date", "") for c in kv[1]), kv[0]),
    )

    prior_breaks: dict[str, Counter[str]] = defaultdict(Counter)
    global_breaks: Counter[str] = Counter()

    evaluated = 0
    teams_evaluated: set[str] = set()
    series_evaluated: set[str] = set()
    top1_hits = 0
    top2_hits = 0
    global_top1_hits = 0
    global_top2_hits = 0
    lift_top1_hits = 0
    lift_top2_hits = 0
    lift_top1_expected = 0.0
    lift_top2_expected = 0.0

    for sid, series_clips in ordered_series:
        global_total = sum(global_breaks.values())
        if global_total >= min_global_prior:
            league_share = {bt: 100.0 * cnt / global_total for bt, cnt in global_breaks.items()}
            g_top1 = [k for k, _ in global_breaks.most_common(1)]
            g_top2 = [k for k, _ in global_breaks.most_common(2)]
            for clip in series_clips:
                if not _is_2026_record(clip.get("event", ""), clip.get("date", "")):
                    continue
                btid = clip["breakingTeamId"]
                hist = prior_breaks.get(btid)
                if not hist or sum(hist.values()) < min_team_prior:
                    continue
                evaluated += 1
                teams_evaluated.add(btid)
                series_evaluated.add(sid)
                t_top2 = [k for k, _ in hist.most_common(2)]
                lift_ranked = rank_break_lift(hist, league_share)
                l_top2 = [row["breakType"] for row in lift_ranked[:2]]
                actual = clip["breakType"]
                if actual == t_top2[0]:
                    top1_hits += 1
                if actual in t_top2:
                    top2_hits += 1
                if actual in g_top1:
                    global_top1_hits += 1
                if actual in g_top2:
                    global_top2_hits += 1
                if actual == l_top2[0]:
                    lift_top1_hits += 1
                if actual in l_top2:
                    lift_top2_hits += 1
                lift_top1_expected += league_share.get(l_top2[0], 0.0) / 100.0
                lift_top2_expected += sum(league_share.get(bt, 0.0) for bt in l_top2) / 100.0

        # Update expanding history strictly AFTER scoring the entire series
        for clip in series_clips:
            prior_breaks[clip["breakingTeamId"]][clip["breakType"]] += 1
            global_breaks[clip["breakType"]] += 1

    l1_match = round(100.0 * lift_top1_hits / max(1, evaluated), 1)
    l1_exp = round(100.0 * lift_top1_expected / max(1, evaluated), 1)
    l2_match = round(100.0 * lift_top2_hits / max(1, evaluated), 1)
    l2_exp = round(100.0 * lift_top2_expected / max(1, evaluated), 1)

    return {
        "splitDescription": f"Expanding series-level chronological 2026 evaluation (team prior >= {min_team_prior} breaks)",
        "evaluatedSeries": len(series_evaluated),
        "evaluatedBreaks": evaluated,
        "teamsEvaluated": len(teams_evaluated),
        "teamTop1MatchPct": round(100.0 * top1_hits / max(1, evaluated), 1),
        "teamTop2MatchPct": round(100.0 * top2_hits / max(1, evaluated), 1),
        "globalTop1BaselinePct": round(100.0 * global_top1_hits / max(1, evaluated), 1),
        "globalTop2BaselinePct": round(100.0 * global_top2_hits / max(1, evaluated), 1),
        "liftTop1MatchPct": l1_match,
        "liftTop1LeagueExpectedPct": l1_exp,
        "liftTop1EdgePp": round(l1_match - l1_exp, 1),
        "liftTop2MatchPct": l2_match,
        "liftTop2LeagueExpectedPct": l2_exp,
        "liftTop2EdgePp": round(l2_match - l2_exp, 1),
    }


def _select_demo_clips(all_clips: list[dict[str, Any]], max_clips: int = 5) -> list[dict[str, Any]]:
    """Select <=5 diverse 2026 LCS Playoff/Split 75s excerpts across 5 distinct teams under LICENSE §4(b).

    Prioritizes:
      1. Four distinct LCS 2026 rival teams breaking (preferring Cloud9 matches, Playoff stages,
         objective-pit setups, and lead flips across distinct break types).
      2. Exactly one Cloud9 Kia self-scout clip so coaches can demo both Opponent and Self-Scout modes.
    """
    lcs_2026 = [c for c in all_clips if "LCS" in c["event"] and "2026" in c["event"]]
    pool = lcs_2026 if len(lcs_2026) >= max_clips else all_clips

    def _is_c9(name: str) -> bool:
        return "Cloud9" in name

    def _is_c9_match(clip: dict[str, Any]) -> bool:
        return _is_c9(clip["blueTeam"]["name"]) or _is_c9(clip["redTeam"]["name"])

    def _is_playoff(clip: dict[str, Any]) -> bool:
        return "Playoff" in clip["stage"]

    def _is_main_lcs(clip: dict[str, Any]) -> bool:
        return "Promotion" not in clip["event"]

    def _has_pit(clip: dict[str, Any]) -> bool:
        return bool((clip.get("geoMeta") or {}).get("focusPit"))

    def _rank_key(clip: dict[str, Any]) -> tuple[Any, ...]:
        return (
            not _is_main_lcs(clip),
            not _is_playoff(clip),
            not _is_c9_match(clip),
            not clip["leadFlip"],
            not _has_pit(clip),
            -clip["impactScore"],
        )

    rivals = sorted([c for c in pool if not _is_c9(c["breakingTeamName"])], key=_rank_key)
    self_clips = sorted([c for c in pool if _is_c9(c["breakingTeamName"])], key=_rank_key)

    chosen: list[dict[str, Any]] = []
    seen_games: set[str] = set()
    seen_teams: set[str] = set()
    seen_types: set[str] = set()

    rival_cap = max(0, max_clips - (1 if self_clips else 0))

    # Pass 1: distinct rival breaking teams + distinct break types
    for c in rivals:
        if len(chosen) >= rival_cap:
            break
        if c["gameId"] in seen_games or c["breakingTeamId"] in seen_teams or c["breakType"] in seen_types:
            continue
        chosen.append(c)
        seen_games.add(c["gameId"])
        seen_teams.add(c["breakingTeamId"])
        seen_types.add(c["breakType"])

    # Pass 2: distinct rival breaking teams (allow repeated break type if needed)
    for c in rivals:
        if len(chosen) >= rival_cap:
            break
        if c["gameId"] in seen_games or c["breakingTeamId"] in seen_teams:
            continue
        chosen.append(c)
        seen_games.add(c["gameId"])
        seen_teams.add(c["breakingTeamId"])
        seen_types.add(c["breakType"])

    # Pass 3: add 1 Cloud9 Kia self-scout clip (preferring an unseen break type)
    if self_clips and len(chosen) < max_clips:
        c9_pick = next(
            (c for c in self_clips if c["gameId"] not in seen_games and c["breakType"] not in seen_types),
            next((c for c in self_clips if c["gameId"] not in seen_games), None),
        )
        if c9_pick is not None:
            chosen.append(c9_pick)
            seen_games.add(c9_pick["gameId"])
            seen_teams.add(c9_pick["breakingTeamId"])
            seen_types.add(c9_pick["breakType"])

    # Pass 4: fallback fill if corpus is tiny (e.g. synthetic test)
    for c in sorted(pool, key=_rank_key):
        if len(chosen) >= max_clips:
            break
        if c["gameId"] in seen_games:
            continue
        chosen.append(c)
        seen_games.add(c["gameId"])

    return chosen


def main() -> None:
    parser = argparse.ArgumentParser(description="Build TapeRoom local full index and §4(b) hosted demo pack.")
    parser.add_argument("--data-dir", help="Path to local stl-hackathon-2026-grid-starter clone")
    parser.add_argument("--lcs-only", action="store_true", help="Process only LCS 2026 series for quick iteration")
    parser.add_argument("--workers", type=int, default=max(1, min(6, (os.cpu_count() or 4))), help="Worker processes")
    args = parser.parse_args()

    root = Path(__file__).resolve().parent.parent
    _load_dotenv(root)
    data_dir = _resolve_data_dir(root, args.data_dir)
    if not (data_dir / "lol" / "series.csv").exists():
        raise SystemExit(f"[pipeline] GRID data not found at {data_dir}. Set STL_DATA_DIR to your local clone.")

    t0 = time.perf_counter()

    valid_games_index: dict[tuple[str, str, int], dict[str, Any]] = {}
    with open(data_dir / "meta" / "games.csv", encoding="utf-8") as f:
        for row in csv.DictReader(f):
            if row.get("title") != "lol":
                continue
            key = (row["series_id"].strip(), row["game_id"].strip(), int(row.get("session") or 1))
            valid_games_index[key] = row

    with open(data_dir / "lol" / "series.csv", encoding="utf-8") as f:
        series_rows = list(csv.DictReader(f))
    if args.lcs_only:
        series_rows = [r for r in series_rows if "LCS" in r["event"] and "2026" in r["event"]]

    tasks = []
    for row in series_rows:
        fp = data_dir / row["file"]
        if fp.exists():
            sid = row["series_id"].strip()
            sub_idx = {k: v for k, v in valid_games_index.items() if k[0] == sid}
            tasks.append((str(fp), row, sub_idx))

    print(f"[pipeline] Streaming {len(tasks)} LoL series from {data_dir} using {args.workers} workers...", flush=True)
    game_summaries: list[dict[str, Any]] = []
    all_clips: list[dict[str, Any]] = []
    done_cnt = 0

    if args.workers > 1 and len(tasks) > 8:
        with ProcessPoolExecutor(max_workers=args.workers) as pool:
            futures = [pool.submit(_worker_process_series, item) for item in tasks]
            for fut in as_completed(futures):
                sums, clps = fut.result()
                game_summaries.extend(sums)
                all_clips.extend(clps)
                done_cnt += 1
                if done_cnt % 150 == 0 or done_cnt == len(tasks):
                    print(
                        f"[pipeline] Progress: {done_cnt}/{len(tasks)} series | "
                        f"{len(game_summaries)} valid games | {len(all_clips)} clips ({time.perf_counter()-t0:.1f}s)",
                        flush=True,
                    )
    else:
        for item in tasks:
            sums, clps = _worker_process_series(item)
            game_summaries.extend(sums)
            all_clips.extend(clps)
            done_cnt += 1

    role_metrics, profiles = _settle_roles_and_aggregate(game_summaries, all_clips)
    all_clips.sort(key=lambda c: -c["impactScore"])
    backtest = _run_time_split_backtest(game_summaries, all_clips)
    rolling_backtest = _run_rolling_chronological_backtest(all_clips)
    pit_setup_signal = compute_pit_setup_signal(all_clips)
    demo_clips = _select_demo_clips(all_clips, max_clips=5)

    elapsed = round(time.perf_counter() - t0, 2)
    corpus_summary = {
        "seriesParsed": len(tasks),
        "validGames": len(game_summaries),
        "totalTurningPoints": len(all_clips),
        "leadFlipTurningPoints": sum(1 for c in all_clips if c["leadFlip"]),
        "teamsProfiled": len(profiles),
        "pipelineSeconds": elapsed,
        "roleVerification": role_metrics,
        "backtest": backtest,
        "rollingBacktest": rolling_backtest,
        "pitSetupSignal": pit_setup_signal,
    }

    # 1. Local full pack (gitignored: .local-data/taperoom-full.json)
    local_dir = root / ".local-data"
    local_dir.mkdir(parents=True, exist_ok=True)
    demo_ids = {c["clipId"] for c in demo_clips}
    local_clips = [*demo_clips, *[c for c in all_clips if c["clipId"] not in demo_ids][:115]]
    full_pack = {
        "mode": "local-full",
        "generatedAt": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "licenseNotice": LICENSE_NOTICE,
        "mapBounds": MAP_BOUNDS,
        "summary": corpus_summary,
        "teams": profiles,
        "clips": local_clips,
    }
    full_path = local_dir / "taperoom-full.json"
    full_path.write_text(json.dumps(full_pack, separators=(",", ":")), encoding="utf-8")

    # 2. Hosted LICENSE §4(b) demo pack (web/public/demo-pack.json)
    demo_teams = [p for p in profiles if p["isLcs2026"]] or profiles[:12]
    demo_pack = {
        "mode": "hosted-demo-excerpt",
        "generatedAt": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "licenseNotice": LICENSE_NOTICE,
        "mapBounds": MAP_BOUNDS,
        "summary": corpus_summary,
        "teams": demo_teams,
        "clips": demo_clips,
    }
    demo_path = root / "web" / "public" / "demo-pack.json"
    demo_path.parent.mkdir(parents=True, exist_ok=True)
    demo_path.write_text(json.dumps(demo_pack, separators=(",", ":")), encoding="utf-8")

    print(
        f"[pipeline] DONE in {elapsed}s | roles={role_metrics} | "
        f"full={full_path.stat().st_size // 1024} KB ({len(local_clips)} clips) | "
        f"demo={demo_path.stat().st_size // 1024} KB ({len(demo_clips)} clips)",
        flush=True,
    )
    print(f"[pipeline] Backtest: {json.dumps(backtest)}", flush=True)
    print(f"[pipeline] RollingBacktest: {json.dumps(rolling_backtest)}", flush=True)
    print(f"[pipeline] PitSetupSignal: {json.dumps(pit_setup_signal)}", flush=True)
    print("[pipeline] Curated §4(b) Demo Clips:", flush=True)
    for c in demo_clips:
        print(
            f"  - {c['clipId']} | {c['date']} | {c['headline']} | "
            f"{c['goldBeforeBreaking']:+}G -> {c['goldAfterBreaking']:+}G | {c['breakLabel']} | frames={len(c['frames'])}",
            flush=True,
        )


if __name__ == "__main__":
    main()
