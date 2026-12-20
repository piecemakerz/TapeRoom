"""Streaming reader for GRID League of Legends .jsonl.zst series feeds.

Handles all documented GRID data caveats:
- Multi-session files (e.g. LoL 2885343 where sequenceNumber resets at grid-started-feed)
- Explicit rollback events ('!'-prefixed actions such as series-!started-game)
- Empty/abandoned 0-second game shells
- Merging includesFullState snapshots with partial state deltas
- Stripping trailing whitespace in player/team/champion display names
"""

from __future__ import annotations

import json
import math
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, Iterator

try:
    from compression import zstd as _stdlib_zstd

    def open_zst_text(path: Path):
        return _stdlib_zstd.open(path, "rt", encoding="utf-8")

except ImportError:  # Python < 3.14 fallback
    import zstandard as _zstandard  # type: ignore

    def open_zst_text(path: Path):
        return _zstandard.open(path, "rt", encoding="utf-8")


BARON_PIT = (4936.0, 10388.0)
DRAGON_PIT = (9956.0, 4542.0)
BLUE_BASE = (400.0, 400.0)
RED_BASE = (14600.0, 14300.0)
MAP_BOUNDS = {"minX": 0.0, "maxX": 15000.0, "minY": -300.0, "maxY": 14700.0}

OBJECTIVE_TYPES = {
    "player-completed-slayDragon": "DRAGON",
    "player-completed-slayElderDragon": "ELDER_DRAGON",
    "player-completed-slayBaron": "BARON",
    "player-completed-slayRiftHerald": "HERALD",
    "player-completed-slayVoidGrub": "VOID_GRUB",
    "player-destroyed-tower": "TOWER",
    "team-destroyed-tower": "TOWER",
}


def _clean(value: Any) -> str:
    return str(value).strip() if value is not None else ""


def dist2d(ax: float, ay: float, bx: float, by: float) -> float:
    return math.hypot(ax - bx, ay - by)


def _extract_unit_kills(player: dict[str, Any]) -> tuple[int, int]:
    """Return (minion_kills, neutral_minion_kills) from GRID player unitKills list."""
    minions = 0
    neutrals = 0
    for item in player.get("unitKills") or []:
        uname = _clean(item.get("unitName") or item.get("id"))
        cnt = int(item.get("count") or 0)
        if "neutralMinion" in uname:
            neutrals = max(neutrals, cnt)
        elif uname == "minion" or uname.endswith("-minion"):
            minions = max(minions, cnt)
    return minions, neutrals


@dataclass
class ExtractedGame:
    series_id: str
    game_id: str
    game_number: int
    session: int
    event: str
    stage: str
    started_at: str
    patch: str
    duration_sec: int
    winner_team_id: str
    teams: dict[str, dict[str, Any]]  # side ('blue'|'red') -> team metadata & players
    draft_actions: list[dict[str, Any]]
    frames: list[dict[str, Any]]
    events: list[dict[str, Any]]
    towers: list[dict[str, Any]]
    early_samples: dict[str, list[tuple[float, float]]] = field(default_factory=dict)
    early_cs: dict[str, tuple[int, int]] = field(default_factory=dict)  # pid -> (minions, neutrals) at <=14m
    first_scuttle_actor: str = ""


def parse_series_envelopes(
    envelopes: Iterator[dict[str, Any]],
    series_meta: dict[str, Any],
    valid_games_index: dict[tuple[str, str, int], dict[str, Any]] | None = None,
) -> list[ExtractedGame]:
    """Parse GRID envelopes from a single series into cleaned ExtractedGame records."""
    series_id = _clean(series_meta.get("series_id"))
    event_name = _clean(series_meta.get("event"))
    stage_name = _clean(series_meta.get("stage"))
    scheduled_start = _clean(series_meta.get("scheduled_start"))

    session_num = 0
    # Keyed by (session_num, game_id)
    games_acc: dict[tuple[int, str], dict[str, Any]] = {}
    rolled_back_games: set[tuple[int, str]] = set()
    session_valid_flag: dict[int, bool] = {}

    for env in envelopes:
        for ev in env.get("events") or []:
            etype = _clean(ev.get("type"))
            if etype == "grid-started-feed":
                session_num += 1
                session_valid_flag[session_num] = True
                continue
            if session_num == 0:
                session_num = 1
                session_valid_flag[session_num] = True

            # Handle game start rollbacks explicitly
            if etype == "series-!started-game":
                target_id = _clean((ev.get("target") or {}).get("id"))
                if target_id:
                    rolled_back_games.add((session_num, target_id))
                continue

            ss = ev.get("seriesState") or {}
            if "valid" in ss and ss["valid"] is not None:
                session_valid_flag[session_num] = bool(ss["valid"])

            games_list = ss.get("games") or []
            is_full = bool(ev.get("includesFullState"))
            active_game_id = ""
            active_clock = None

            for g in games_list:
                gid = _clean(g.get("id"))
                if not gid or (session_num, gid) in rolled_back_games:
                    continue

                key = (session_num, gid)
                acc = games_acc.get(key)
                if acc is None:
                    acc = {
                        "game_id": gid,
                        "session": session_num,
                        "game_number": int(g.get("sequenceNumber") or len(games_acc) + 1),
                        "started_at": _clean(g.get("startedAt") or scheduled_start),
                        "patch": _clean((g.get("titleVersion") or {}).get("name") or ""),
                        "max_clock": 0,
                        "winner_team_id": "",
                        "teams": {},  # team_id -> info
                        "team_side": {},  # team_id -> 'blue'|'red'
                        "player_team": {},  # pid -> team_id
                        "player_name": {},  # pid -> name
                        "player_champ": {},  # pid -> champion
                        "player_pos": {},  # pid -> (x, y)
                        "player_alive": {},  # pid -> bool
                        "player_kd": {},  # pid -> [kills, deaths]
                        "last_vis": {},  # side -> float
                        "last_fwd": {},  # side -> float
                        "baron_pp": {},  # side -> list[dict]
                        "draft_actions": [],
                        "towers": {},  # struct_id -> dict
                        "frames": [],
                        "last_frame_t": -999,
                        "events": [],
                        "early_samples": {},  # pid -> [(x,y)]
                        "early_cs": {},  # pid -> (minions, neutrals)
                        "first_scuttle_actor": "",
                    }
                    games_acc[key] = acc

                if g.get("sequenceNumber"):
                    acc["game_number"] = int(g["sequenceNumber"])
                if g.get("startedAt") and not acc["started_at"]:
                    acc["started_at"] = _clean(g["startedAt"])
                tv = (g.get("titleVersion") or {}).get("name")
                if tv:
                    acc["patch"] = _clean(tv)

                if g.get("draftActions") and len(g["draftActions"]) >= len(acc["draft_actions"]):
                    cleaned_draft = []
                    for da in g["draftActions"]:
                        cleaned_draft.append(
                            {
                                "seq": int(da.get("sequenceNumber") or len(cleaned_draft) + 1),
                                "type": _clean(da.get("type")),
                                "teamId": _clean((da.get("drafter") or {}).get("id")),
                                "champion": _clean((da.get("draftable") or {}).get("name")),
                            }
                        )
                    acc["draft_actions"] = cleaned_draft

                clk_obj = g.get("clock") or {}
                clk = clk_obj.get("currentSeconds")
                if clk is not None:
                    clk = int(clk)
                    # Guard against corrupted/epoch clock anomalies (> 2 hours for a single LoL match)
                    if clk < 0 or clk > 7200:
                        clk = None
                if clk is not None:
                    if clk > acc["max_clock"]:
                        acc["max_clock"] = clk
                    active_game_id = gid
                    active_clock = clk

                # Update structures (exact turret positions + destruction timing)
                for st in g.get("structures") or []:
                    sid = _clean(st.get("id"))
                    if not sid:
                        continue
                    pos = st.get("position") or {}
                    rec = acc["towers"].get(sid)
                    if rec is None and "x" in pos and "y" in pos:
                        rec = {
                            "id": sid,
                            "type": _clean(st.get("type") or "tower"),
                            "side": _clean(st.get("side")),
                            "x": round(float(pos["x"]), 1),
                            "y": round(float(pos["y"]), 1),
                            "destroyedAt": None,
                        }
                        acc["towers"][sid] = rec
                    if rec is not None and st.get("destroyed") and rec["destroyedAt"] is None and clk is not None:
                        rec["destroyedAt"] = clk

                # Update teams & players
                teams_in_g = g.get("teams") or []
                blue_gold = None
                red_gold = None
                pos_count = 0

                for t in teams_in_g:
                    tid = _clean(t.get("id"))
                    if not tid:
                        continue
                    tname = _clean(t.get("name"))
                    tside = _clean(t.get("side")).lower()
                    if tside in ("blue", "red"):
                        acc["team_side"][tid] = tside
                    else:
                        tside = acc["team_side"].get(tid, "")

                    trec = acc["teams"].setdefault(
                        tid,
                        {"teamId": tid, "name": tname, "side": tside, "won": False, "players": {}},
                    )
                    if tname:
                        trec["name"] = tname
                    if tside:
                        trec["side"] = tside
                    if t.get("won"):
                        trec["won"] = True
                        acc["winner_team_id"] = tid

                    if t.get("visionScore") is not None and tside:
                        acc["last_vis"][tside] = round(float(t["visionScore"]), 1)
                    if t.get("forwardPercentage") is not None and tside:
                        acc["last_fwd"][tside] = round(float(t["forwardPercentage"]), 1)
                    if t.get("baronPowerPlays") and tside:
                        acc["baron_pp"][tside] = [
                            {"id": _clean(bp.get("id")), "value": int(bp.get("value") or 0)}
                            for bp in t["baronPowerPlays"]
                        ]

                    if "netWorth" in t and t["netWorth"] is not None:
                        if tside == "blue":
                            blue_gold = int(t["netWorth"])
                        elif tside == "red":
                            red_gold = int(t["netWorth"])

                    for pl in t.get("players") or []:
                        pid = _clean(pl.get("id"))
                        if not pid:
                            continue
                        acc["player_team"][pid] = tid
                        pname = _clean(pl.get("name"))
                        if pname:
                            acc["player_name"][pid] = pname
                        cname = _clean((pl.get("character") or {}).get("name"))
                        if cname:
                            acc["player_champ"][pid] = cname

                        prec = trec["players"].setdefault(
                            pid, {"playerId": pid, "name": pname, "champion": cname}
                        )
                        if pname:
                            prec["name"] = pname
                        if cname:
                            prec["champion"] = cname

                        if "alive" in pl and pl["alive"] is not None:
                            acc["player_alive"][pid] = bool(pl["alive"])
                        if "kills" in pl or "deaths" in pl:
                            cur_kd = acc["player_kd"].get(pid, [0, 0])
                            if pl.get("kills") is not None:
                                cur_kd[0] = int(pl["kills"])
                            if pl.get("deaths") is not None:
                                cur_kd[1] = int(pl["deaths"])
                            acc["player_kd"][pid] = cur_kd

                        pos = pl.get("position")
                        if pos and pos.get("x") is not None and pos.get("y") is not None:
                            px, py = float(pos["x"]), float(pos["y"])
                            acc["player_pos"][pid] = (round(px, 1), round(py, 1))
                            pos_count += 1
                            if clk is not None and 120 <= clk <= 600:
                                samples = acc["early_samples"].setdefault(pid, [])
                                if len(samples) < 40:
                                    samples.append((px, py))

                        if clk is not None and clk <= 840 and pl.get("unitKills"):
                            m_k, n_k = _extract_unit_kills(pl)
                            prev_m, prev_n = acc["early_cs"].get(pid, (0, 0))
                            acc["early_cs"][pid] = (max(prev_m, m_k), max(prev_n, n_k))

                # Capture compact frame snapshot when all 10 positions + team gold are present
                if (
                    clk is not None
                    and pos_count == 10
                    and blue_gold is not None
                    and red_gold is not None
                    and (clk - acc["last_frame_t"] >= 2 or is_full)
                ):
                    players_vec = []
                    for tid_k, trec_k in acc["teams"].items():
                        side_k = trec_k.get("side", "")
                        if side_k not in ("blue", "red"):
                            continue
                        for pid_k in trec_k["players"]:
                            px, py = acc["player_pos"].get(pid_k, (0.0, 0.0))
                            alive_k = 1 if acc["player_alive"].get(pid_k, True) else 0
                            kd = acc["player_kd"].get(pid_k, [0, 0])
                            players_vec.append(
                                [pid_k, side_k[0], px, py, alive_k, kd[0], kd[1]]
                            )
                    if len(players_vec) == 10:
                        acc["frames"].append(
                            {
                                "t": clk,
                                "bg": blue_gold,
                                "rg": red_gold,
                                "bv": acc["last_vis"].get("blue"),
                                "rv": acc["last_vis"].get("red"),
                                "bf": acc["last_fwd"].get("blue"),
                                "rf": acc["last_fwd"].get("red"),
                                "p": players_vec,
                            }
                        )
                        acc["last_frame_t"] = clk

            # Record key events (kills, objectives, towers, first scuttle)
            if active_game_id and active_clock is not None:
                acc = games_acc.get((session_num, active_game_id))
                if acc is not None:
                    actor = ev.get("actor") or {}
                    target = ev.get("target") or {}
                    actor_id = _clean(actor.get("id"))
                    target_id = _clean(target.get("id"))

                    if (
                        not acc["first_scuttle_actor"]
                        and etype in ("player-completed-slayRiftScuttlerTop", "player-completed-slayRiftScuttlerBot")
                        and actor_id
                    ):
                        acc["first_scuttle_actor"] = actor_id

                    if etype == "player-killed-player" and actor_id and target_id:
                        ax, ay = acc["player_pos"].get(target_id) or acc["player_pos"].get(actor_id) or (7500.0, 7500.0)
                        killer_tid = acc["player_team"].get(actor_id, "")
                        acc["events"].append(
                            {
                                "t": active_clock,
                                "kind": "KILL",
                                "teamId": killer_tid,
                                "side": acc["team_side"].get(killer_tid, ""),
                                "actorId": actor_id,
                                "actorName": acc["player_name"].get(actor_id, actor_id),
                                "actorChamp": acc["player_champ"].get(actor_id, ""),
                                "targetId": target_id,
                                "targetName": acc["player_name"].get(target_id, target_id),
                                "targetChamp": acc["player_champ"].get(target_id, ""),
                                "x": ax,
                                "y": ay,
                            }
                        )
                    elif etype in OBJECTIVE_TYPES:
                        kind = OBJECTIVE_TYPES[etype]
                        tid_ev = actor_id if etype.startswith("team-") else acc["player_team"].get(actor_id, "")
                        if kind == "BARON":
                            ex, ey = BARON_PIT
                        elif kind in ("DRAGON", "ELDER_DRAGON"):
                            ex, ey = DRAGON_PIT
                        elif kind in ("HERALD", "VOID_GRUB"):
                            ex, ey = BARON_PIT
                        else:
                            # Tower destroyed
                            tinfo = acc["towers"].get(target_id)
                            if tinfo:
                                ex, ey = tinfo["x"], tinfo["y"]
                                if tinfo["destroyedAt"] is None:
                                    tinfo["destroyedAt"] = active_clock
                            else:
                                ex, ey = acc["player_pos"].get(actor_id, (7500.0, 7500.0))
                        acc["events"].append(
                            {
                                "t": active_clock,
                                "kind": kind,
                                "teamId": tid_ev,
                                "side": acc["team_side"].get(tid_ev, ""),
                                "actorId": actor_id,
                                "actorName": acc["player_name"].get(actor_id, _clean((actor.get("state") or {}).get("name"))),
                                "targetId": target_id,
                                "x": ex,
                                "y": ey,
                            }
                        )

    results: list[ExtractedGame] = []
    for (sess, gid), acc in games_acc.items():
        if (sess, gid) in rolled_back_games:
            continue
        if not session_valid_flag.get(sess, True):
            continue
        if valid_games_index is not None:
            meta_row = valid_games_index.get((series_id, gid, sess))
            if meta_row is None or _clean(meta_row.get("session_valid")).lower() != "true":
                continue
        else:
            meta_row = None

        # Skip empty/abandoned games (< 10 minutes or < 10 frames)
        if acc["max_clock"] < 600 or len(acc["frames"]) < 10:
            continue

        by_side: dict[str, dict[str, Any]] = {}
        for tid_k, trec_k in acc["teams"].items():
            side_k = trec_k.get("side", "")
            if side_k not in ("blue", "red"):
                continue
            by_side[side_k] = {
                "teamId": tid_k,
                "name": trec_k["name"],
                "side": side_k,
                "won": bool(trec_k["won"]),
                "baronPowerPlays": acc["baron_pp"].get(side_k, []),
                "finalVision": acc["last_vis"].get(side_k),
                "finalForwardPct": acc["last_fwd"].get(side_k),
                "players": list(trec_k["players"].values()),
            }
        if "blue" not in by_side or "red" not in by_side:
            continue

        winner_tid = acc["winner_team_id"]
        if not winner_tid and meta_row:
            winner_tid = _clean(meta_row.get("winner_team_id"))
            for side_k in ("blue", "red"):
                by_side[side_k]["won"] = by_side[side_k]["teamId"] == winner_tid

        patch_val = acc["patch"] or (_clean(meta_row.get("patch")) if meta_row else "")
        results.append(
            ExtractedGame(
                series_id=series_id,
                game_id=gid,
                game_number=int(meta_row["game_number"]) if (meta_row and meta_row.get("game_number")) else acc["game_number"],
                session=sess,
                event=event_name,
                stage=stage_name,
                started_at=acc["started_at"],
                patch=patch_val,
                duration_sec=acc["max_clock"],
                winner_team_id=winner_tid,
                teams=by_side,
                draft_actions=acc["draft_actions"],
                frames=acc["frames"],
                events=acc["events"],
                towers=list(acc["towers"].values()),
                early_samples=acc["early_samples"],
                early_cs=acc["early_cs"],
                first_scuttle_actor=acc["first_scuttle_actor"],
            )
        )

    results.sort(key=lambda g: (g.session, g.game_number))
    return results


def parse_series_file(
    file_path: Path,
    series_meta: dict[str, Any],
    valid_games_index: dict[tuple[str, str, int], dict[str, Any]] | None = None,
) -> list[ExtractedGame]:
    with open_zst_text(file_path) as fh:
        envelopes = (json.loads(line) for line in fh if line.strip())
        return parse_series_envelopes(envelopes, series_meta, valid_games_index)
