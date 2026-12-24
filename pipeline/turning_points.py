"""14:00+ 60-second mid/late-game turning-point detector & coaching break taxonomy."""

from __future__ import annotations

from bisect import bisect_left
from collections import Counter, defaultdict
from typing import Any

from pipeline.grid_reader import (
    BARON_PIT,
    BLUE_BASE,
    DRAGON_PIT,
    RED_BASE,
    ExtractedGame,
    dist2d,
)

BREAK_META: dict[str, dict[str, str]] = {
    "BARON_SETUP_COLLAPSE": {
        "label": "Baron Setup Collapse",
        "short": "Baron Setup",
        "counterArchetype": "Early River Control + Hard-Engage Baron Punish",
        "draftAction": "Prioritize river-control Support/Jungle + long-range engage to force face-checks 60s before Baron.",
    },
    "DRAGON_SOUL_THROW": {
        "label": "Dragon / Elder Flip",
        "short": "Dragon Setup",
        "counterArchetype": "Zone-Control Mid + Objective Shred",
        "draftAction": "Draft zone-control Mid/ADC to establish bottom-river choke first at -45s before Dragon spawn.",
    },
    "SIDE_LANE_OVEREXTENSION": {
        "label": "Side-Lane Catch & Cascade",
        "short": "Side Overextend",
        "counterArchetype": "Global Pick / Semi-Global Collapse",
        "draftAction": "Draft side-lane punishment (global/semi-global ultimate or high-mobility jungler) to convert isolated catches into Baron/Tower.",
    },
    "TOWER_TEMPO_COLLAPSE": {
        "label": "Mid-Game Tower Cascade",
        "short": "Tower Tempo",
        "counterArchetype": "Waveclear Anchor + Counter-Siege",
        "draftAction": "Protect waveclear Mid/Bot picks in Phase 1 and punish over-extended siege timers with flank TP.",
    },
    "MID_GAME_SKIRMISH_FLIP": {
        "label": "Mid/Late Teamfight Swing",
        "short": "Teamfight Flip",
        "counterArchetype": "2-Item Teamfight Scaling + Disengage",
        "draftAction": "Avoid coin-flip river skirmishes before 2-item spikes; draft front-to-back teamfight insurance.",
    },
}

TIMING_WINDOWS = (
    ("14-22m", 840, 1320),
    ("22-32m", 1320, 1920),
    ("32m+", 1920, None),
)


BREAK_ZONE_LABELS: dict[str, str] = {
    "BARON_PIT": "Baron Pit",
    "DRAGON_PIT": "Dragon Pit",
    "TOP_SIDE": "Top Side",
    "BOT_SIDE": "Bot Side",
    "TOWER_LANE": "Lane / Siege",
    "MID_RIVER": "Mid / River",
}


def classify_break_zone(clip: dict[str, Any]) -> str:
    """Map a turning point to one of 6 coarse schematic Summoner's Rift zones (aggregated §4(b) safe)."""
    btype = clip.get("breakType", "")
    geo = clip.get("geoMeta") or {}
    if btype == "BARON_SETUP_COLLAPSE" or geo.get("focusPit") == "BARON":
        return "BARON_PIT"
    if btype == "DRAGON_SOUL_THROW" or geo.get("focusPit") == "DRAGON":
        return "DRAGON_PIT"
    if btype == "SIDE_LANE_OVEREXTENSION":
        iso = geo.get("isolatedAt")
        if isinstance(iso, (list, tuple)) and len(iso) == 2:
            return "TOP_SIDE" if float(iso[0]) < float(iso[1]) else "BOT_SIDE"
        return "TOP_SIDE" if geo.get("laneSide") == "TOP" else "BOT_SIDE"
    if btype == "TOWER_TEMPO_COLLAPSE":
        return "TOWER_LANE"
    return "MID_RIVER"


def timing_window_for(seconds: int) -> str:
    if seconds < 1320:
        return "14-22m"
    if seconds < 1920:
        return "22-32m"
    return "32m+"


def pit_setup_for_side(clip: dict[str, Any], side: str) -> tuple[int, int] | None:
    geo = clip.get("geoMeta") or {}
    if side not in {"blue", "red"} or geo.get("focusPit") not in {"BARON", "DRAGON"}:
        return None
    blue_count = geo.get("blueSetupCount")
    red_count = geo.get("redSetupCount")
    if blue_count is None or red_count is None:
        return None
    team_count, opp_count = (blue_count, red_count) if side == "blue" else (red_count, blue_count)
    return int(team_count), int(opp_count)


def compute_league_baseline(all_clips: list[dict[str, Any]]) -> dict[str, Any]:
    break_counts = Counter(clip["breakType"] for clip in all_clips)
    total_breaks = sum(break_counts.values())
    timing_counts = Counter(timing_window_for(int(clip["inflectionSec"])) for clip in all_clips)
    pit_deltas: list[int] = []
    pit_outnumbered = 0
    for clip in all_clips:
        setup = pit_setup_for_side(clip, clip.get("breakingSide", ""))
        if setup is None:
            continue
        team_count, opp_count = setup
        pit_deltas.append(team_count - opp_count)
        if team_count < opp_count:
            pit_outnumbered += 1

    return {
        "breakSharePct": {
            break_type: round(100.0 * count / max(1, total_breaks), 1)
            for break_type, count in break_counts.items()
        },
        "timingSharePct": {
            window: round(100.0 * timing_counts.get(window, 0) / max(1, total_breaks), 1)
            for window, _, _ in TIMING_WINDOWS
        },
        "outnumberedBreakPct": round(100.0 * pit_outnumbered / len(pit_deltas), 1) if pit_deltas else None,
        "avgPitSetupDelta": round(sum(pit_deltas) / len(pit_deltas), 1) if pit_deltas else None,
        "pitSample": len(pit_deltas),
    }


def compute_pit_setup_signal(all_clips: list[dict[str, Any]]) -> dict[str, Any]:
    """Full-corpus empirical breakdown of -15s objective setup headcounts across all pit breaks."""
    outnumbered = 0
    tied = 0
    outnumbering = 0
    deltas: list[int] = []
    swings_outnumbered: list[int] = []
    swings_other: list[int] = []

    for clip in all_clips:
        setup = pit_setup_for_side(clip, clip.get("breakingSide", ""))
        if setup is None:
            continue
        team_count, opp_count = setup
        delta = team_count - opp_count
        deltas.append(delta)
        swing = int(clip.get("goldSwingBreaking", 0))
        if delta < 0:
            outnumbered += 1
            swings_outnumbered.append(swing)
        elif delta == 0:
            tied += 1
            swings_other.append(swing)
        else:
            outnumbering += 1
            swings_other.append(swing)

    total = len(deltas)
    unequal = outnumbered + outnumbering
    return {
        "pitBreakSample": total,
        "outnumberedCount": outnumbered,
        "tiedCount": tied,
        "outnumberingCount": outnumbering,
        "outnumberedPct": round(100.0 * outnumbered / total, 1) if total else None,
        "tiedPct": round(100.0 * tied / total, 1) if total else None,
        "outnumberingPct": round(100.0 * outnumbering / total, 1) if total else None,
        "unequalSample": unequal,
        "outnumberedGivenUnequalPct": round(100.0 * outnumbered / unequal, 1) if unequal else None,
        "avgBreakingDelta": round(sum(deltas) / total, 2) if total else None,
        "avgGoldSwingOutnumbered": round(sum(swings_outnumbered) / len(swings_outnumbered))
        if swings_outnumbered
        else None,
        "avgGoldSwingNotOutnumbered": round(sum(swings_other) / len(swings_other)) if swings_other else None,
    }


def rank_break_lift(counter: Counter[str], league_share: dict[str, float]) -> list[dict[str, Any]]:
    total = sum(counter.values())
    ranked = []
    for break_type, count in counter.items():
        share_pct = round(100.0 * count / max(1, total), 1)
        league_share_pct = round(league_share.get(break_type, 0.0), 1)
        ranked.append(
            {
                "breakType": break_type,
                "count": count,
                "sharePct": share_pct,
                "leagueSharePct": league_share_pct,
                "liftPp": round(share_pct - league_share_pct, 1),
            }
        )
    return sorted(ranked, key=lambda row: (-row["liftPp"], -row["count"], row["breakType"]))


def build_break_discriminators(
    break_clips: list[dict[str, Any]],
    gain_clips: list[dict[str, Any]],
    baseline: dict[str, Any],
) -> dict[str, Any]:
    break_counts = Counter(clip["breakType"] for clip in break_clips)
    total_breaks = sum(break_counts.values())
    break_swing_sum: dict[str, int] = defaultdict(int)
    for clip in break_clips:
        break_swing_sum[clip["breakType"]] += int(clip.get("goldSwingBreaking", 0))

    break_breakdown = []
    league_break_shares = baseline.get("breakSharePct", {})
    for break_type, count in break_counts.most_common():
        meta = BREAK_META[break_type]
        share_pct = round(100.0 * count / max(1, total_breaks), 1)
        league_share_pct = round(league_break_shares.get(break_type, 0.0), 1)
        break_breakdown.append(
            {
                "breakType": break_type,
                "label": meta["label"],
                "short": meta["short"],
                "count": count,
                "sharePct": share_pct,
                "leagueSharePct": league_share_pct,
                "liftPp": round(share_pct - league_share_pct, 1),
                "avgGoldSwing": round(break_swing_sum[break_type] / count),
                "counterArchetype": meta["counterArchetype"],
                "draftAction": meta["draftAction"],
            }
        )

    timing_counts = Counter(timing_window_for(int(clip["inflectionSec"])) for clip in break_clips)
    league_timing_shares = baseline.get("timingSharePct", {})
    timing_breakdown = []
    for window, _, _ in TIMING_WINDOWS:
        count = timing_counts.get(window, 0)
        share_pct = round(100.0 * count / max(1, total_breaks), 1)
        league_share_pct = round(league_timing_shares.get(window, 0.0), 1)
        timing_breakdown.append(
            {
                "window": window,
                "count": count,
                "sharePct": share_pct,
                "leagueSharePct": league_share_pct,
                "liftPp": round(share_pct - league_share_pct, 1),
            }
        )

    break_setup = [
        setup
        for clip in break_clips
        if (setup := pit_setup_for_side(clip, clip.get("breakingSide", ""))) is not None
    ]
    gain_setup = [
        setup
        for clip in gain_clips
        if (setup := pit_setup_for_side(clip, clip.get("gainingSide", ""))) is not None
    ]
    break_deltas = [team_count - opp_count for team_count, opp_count in break_setup]
    gain_deltas = [team_count - opp_count for team_count, opp_count in gain_setup]

    zone_counts: Counter[str] = Counter()
    zone_swing_sum: dict[str, int] = defaultdict(int)
    for clip in break_clips:
        zone_id = classify_break_zone(clip)
        zone_counts[zone_id] += 1
        zone_swing_sum[zone_id] += int(clip.get("goldSwingBreaking", 0))
    break_zones = [
        {
            "zone": zone_id,
            "label": BREAK_ZONE_LABELS[zone_id],
            "count": count,
            "sharePct": round(100.0 * count / max(1, total_breaks), 1),
            "avgGoldSwing": round(zone_swing_sum[zone_id] / count),
        }
        for zone_id, count in zone_counts.most_common()
    ]

    return {
        "breakBreakdown": break_breakdown,
        "breakZones": break_zones,
        "timingBreakdown": timing_breakdown,
        "avgPitSetupDelta": round(sum(break_deltas) / len(break_deltas), 1) if break_deltas else None,
        "avgPitSetupDeltaWhenGaining": round(sum(gain_deltas) / len(gain_deltas), 1) if gain_deltas else None,
        "outnumberedBreakPct": round(100.0 * sum(delta < 0 for delta in break_deltas) / len(break_deltas), 1)
        if break_deltas
        else None,
        "leagueOutnumberedBreakPct": baseline.get("outnumberedBreakPct"),
        "pitBreakSample": len(break_deltas),
        "pitGainSample": len(gain_deltas),
    }


def _gold_diff_blue(frame: dict[str, Any]) -> int:
    return int(frame["bg"]) - int(frame["rg"])


def _find_frame_at(frames: list[dict[str, Any]], target_t: int, times: list[int] | None = None) -> dict[str, Any]:
    if times is None:
        times = [int(fr["t"]) for fr in frames]
    idx = bisect_left(times, target_t)
    if idx <= 0:
        return frames[0]
    if idx >= len(frames):
        return frames[-1]
    before = frames[idx - 1]
    after = frames[idx]
    return before if abs(before["t"] - target_t) <= abs(after["t"] - target_t) else after


def _pit_headcount(frame: dict[str, Any], pit: tuple[float, float], radius: float = 4200.0) -> tuple[int, int]:
    """Return (blue_count, red_count) of alive players within radius of pit."""
    b_cnt = 0
    r_cnt = 0
    for p in frame["p"]:
        # [pid, side_char, x, y, alive, kills, deaths]
        if not p[4]:
            continue
        if dist2d(p[2], p[3], pit[0], pit[1]) <= radius:
            if p[1] == "b":
                b_cnt += 1
            else:
                r_cnt += 1
    return b_cnt, r_cnt


def _classify_break(
    win_events: list[dict[str, Any]],
    pre_frame: dict[str, Any],
    breaking_side: str,
    obj_events: list[dict[str, Any]] | None = None,
) -> tuple[str, dict[str, Any]]:
    """Classify the macro cause of a 60-second turning point using events + {x,y} geometry."""
    kinds = Counter(e["kind"] for e in win_events)
    obj_kinds = Counter(e["kind"] for e in (obj_events if obj_events is not None else win_events))
    kills = [e for e in win_events if e["kind"] == "KILL"]
    breaking_deaths = [e for e in kills if e.get("side") != breaking_side]

    # Tight pit proximity radius (2600u) avoids misclassifying mid-lane aces as Baron/Dragon setups
    baron_kills = sum(1 for e in kills if dist2d(e["x"], e["y"], BARON_PIT[0], BARON_PIT[1]) <= 2600)
    dragon_kills = sum(1 for e in kills if dist2d(e["x"], e["y"], DRAGON_PIT[0], DRAGON_PIT[1]) <= 2600)
    is_base_push = kinds["TOWER"] >= 3

    b_baron_pre, r_baron_pre = _pit_headcount(pre_frame, BARON_PIT)
    b_drag_pre, r_drag_pre = _pit_headcount(pre_frame, DRAGON_PIT)

    if obj_kinds["BARON"] > 0 or (
        baron_kills >= 2 and not is_base_push and obj_kinds["ELDER_DRAGON"] == 0 and obj_kinds["DRAGON"] == 0
    ):
        return (
            "BARON_SETUP_COLLAPSE",
            {
                "focusPit": "BARON",
                "blueSetupCount": b_baron_pre,
                "redSetupCount": r_baron_pre,
            },
        )

    if obj_kinds["ELDER_DRAGON"] > 0 or obj_kinds["DRAGON"] > 0 or (dragon_kills >= 2 and not is_base_push):
        return (
            "DRAGON_SOUL_THROW",
            {
                "focusPit": "DRAGON",
                "blueSetupCount": b_drag_pre,
                "redSetupCount": r_drag_pre,
            },
        )

    # Check if the first death of the breaking team happened isolated in deep side lane
    if breaking_deaths:
        first_d = breaking_deaths[0]
        fx, fy = float(first_d["x"]), float(first_d["y"])
        own_base = BLUE_BASE if breaking_side == "blue" else RED_BASE
        is_side = (fx < 4300 and fy > 4300) or (fy > 10700 and fx < 10700) or (fy < 4300 and fx > 4300) or (fx > 10700 and fy < 10700)
        if is_side and dist2d(fx, fy, own_base[0], own_base[1]) > 7500:
            # Check isolation at pre_frame or nearest frame
            teammates = [p for p in pre_frame["p"] if p[1] == breaking_side[0] and p[4]]
            near_allies = sum(1 for p in teammates if dist2d(p[2], p[3], fx, fy) <= 3600)
            if near_allies <= 2:
                other_dists = sorted(
                    dist2d(p[2], p[3], fx, fy)
                    for p in teammates
                    if p[0] != first_d.get("targetId")
                )
                nearest_ally = round(other_dists[0]) if other_dists else None
                return (
                    "SIDE_LANE_OVEREXTENSION",
                    {
                        "focusPit": None,
                        "isolatedAt": [round(fx), round(fy)],
                        "laneSide": "TOP" if fx < fy else "BOT",
                        "nearestAllyDist": nearest_ally,
                    },
                )

    if kinds["TOWER"] >= 2:
        return ("TOWER_TEMPO_COLLAPSE", {"focusPit": None, "towersFallen": kinds["TOWER"]})

    return ("MID_GAME_SKIRMISH_FLIP", {"focusPit": None, "killsInWindow": len(kills)})


def detect_turning_points(game: ExtractedGame, max_per_game: int = 2) -> list[dict[str, Any]]:
    """Detect the 1-2 highest-impact 60-second mid/late-game turning points (>= 14:00)."""
    frames = game.frames
    if len(frames) < 12 or game.duration_sec < 960:
        return []

    frame_times = [int(fr["t"]) for fr in frames]
    max_frame_t = min(frame_times[-1], 7200)
    if max_frame_t < 960:
        return []

    # Candidate start times every 15s from 14:00 (840s) to max_frame_t - 45s
    end_limit = max(855, max_frame_t - 45)
    candidates: list[dict[str, Any]] = []

    for t0 in range(840, end_limit, 15):
        t1 = min(t0 + 60, max_frame_t)
        if t1 - t0 < 35:
            continue
        f0 = _find_frame_at(frames, t0, frame_times)
        f1 = _find_frame_at(frames, t1, frame_times)
        g0 = _gold_diff_blue(f0)
        g1 = _gold_diff_blue(f1)
        swing_blue = g1 - g0  # positive = Blue gained; negative = Red gained
        abs_swing = abs(swing_blue)

        win_events = [e for e in game.events if t0 <= e["t"] <= t1]
        if abs_swing < 1400 and not any(e["kind"] in ("BARON", "ELDER_DRAGON", "DRAGON") for e in win_events):
            continue

        # Leverage weight: prefer contested / lead-flipping moments over +10k garbage time
        lead_flip = (g0 > 400 and g1 < -400) or (g0 < -400 and g1 > 400)
        if abs(g0) <= 3500:
            leverage = 1.25
        elif abs(g0) <= 6000:
            leverage = 0.95
        elif abs(g0) <= 8500:
            leverage = 0.55
        else:
            leverage = 0.25
        if lead_flip:
            leverage += 0.45

        obj_bonus = 0.0
        for e in win_events:
            k = e["kind"]
            if k == "ELDER_DRAGON":
                obj_bonus += 3200
            elif k == "BARON":
                obj_bonus += 2800
            elif k == "DRAGON":
                obj_bonus += 1300
            elif k == "HERALD":
                obj_bonus += 900
            elif k == "TOWER":
                obj_bonus += 850
            elif k == "KILL":
                obj_bonus += 380

        score = (abs_swing + obj_bonus) * leverage
        # Direction: which team broke (lost the 60s window)?
        if swing_blue >= 0:
            gaining_side = "blue"
            breaking_side = "red"
        else:
            gaining_side = "red"
            breaking_side = "blue"

        candidates.append(
            {
                "t0": t0,
                "t1": t1,
                "score": round(score, 1),
                "g0Blue": g0,
                "g1Blue": g1,
                "swingBlue": swing_blue,
                "absSwing": abs_swing,
                "leadFlip": lead_flip,
                "gainingSide": gaining_side,
                "breakingSide": breaking_side,
                "winEvents": win_events,
            }
        )

    if not candidates:
        return []

    # Non-maximum suppression (keep windows >= 120s apart)
    candidates.sort(key=lambda c: c["score"], reverse=True)
    selected: list[dict[str, Any]] = []
    for c in candidates:
        if all(abs(c["t0"] - s["t0"]) >= 120 for s in selected):
            selected.append(c)
        if len(selected) >= max_per_game:
            break

    clips: list[dict[str, Any]] = []
    blue_team = game.teams["blue"]
    red_team = game.teams["red"]

    for idx, c in enumerate(selected, start=1):
        start_sec = max(0, c["t0"] - 15)  # 15s pre-roll to inspect objective setup
        end_sec = c["t1"]
        pre_frame = _find_frame_at(frames, start_sec)
        clip_frames = [fr for fr in frames if start_sec - 3 <= fr["t"] <= end_sec + 3]
        if len(clip_frames) < 4:
            continue

        # Include major objective kills & opening kills up to 5s before t0 (e.g. 19:29 Dragon or 30:14 pick)
        obj_trigger_events = [
            e
            for e in game.events
            if (c["t0"] - 5 <= e["t"] <= c["t1"] and e["kind"] in ("BARON", "DRAGON", "ELDER_DRAGON"))
            or (c["t0"] <= e["t"] <= c["t1"])
        ]
        summary_kills = [
            e for e in game.events if c["t0"] - 5 <= e["t"] <= c["t1"] and e["kind"] == "KILL"
        ]
        break_type, geo_meta = _classify_break(c["winEvents"], pre_frame, c["breakingSide"], obj_trigger_events)
        b_meta = BREAK_META[break_type]

        breaking_team = game.teams[c["breakingSide"]]
        gaining_team = game.teams[c["gainingSide"]]

        # Compute gold diff from breaking team's perspective
        sign = 1 if c["breakingSide"] == "blue" else -1
        b_gold_before = c["g0Blue"] * sign
        b_gold_after = c["g1Blue"] * sign
        b_gold_delta = b_gold_after - b_gold_before

        # Vision & forward% at clip start vs end
        f_start = clip_frames[0]
        f_end = clip_frames[-1]
        vis_key_b = "bv" if c["breakingSide"] == "blue" else "rv"
        vis_key_g = "rv" if c["breakingSide"] == "blue" else "bv"
        fwd_key_b = "bf" if c["breakingSide"] == "blue" else "rf"
        fwd_key_g = "rf" if c["breakingSide"] == "blue" else "bf"

        # Summarize key objectives/kills for clean coach headline
        ev_counts = Counter(e["kind"] for e in obj_trigger_events)
        obj_parts = []
        if ev_counts["ELDER_DRAGON"]:
            obj_parts.append("Elder Dragon")
        if ev_counts["BARON"]:
            obj_parts.append("Baron Nashor")
        if ev_counts["DRAGON"] and not ev_counts["ELDER_DRAGON"]:
            obj_parts.append("Dragon")
        if ev_counts["TOWER"]:
            obj_parts.append(f"{ev_counts['TOWER']} Tower{'s' if ev_counts['TOWER'] > 1 else ''}")
        kill_b = sum(1 for e in summary_kills if e["side"] == c["breakingSide"])
        kill_g = sum(1 for e in summary_kills if e["side"] == c["gainingSide"])
        if kill_g or kill_b:
            obj_parts.append(f"{kill_g}-{kill_b} fight")
        event_summary = " + ".join(obj_parts) if obj_parts else "Macro tempo swing"

        def _fmt_mmss(sec: int) -> str:
            return f"{sec // 60:02d}:{sec % 60:02d}"

        headline = (
            f"{breaking_team['name']} {b_meta['short']} ({_fmt_mmss(c['t0'])}–{_fmt_mmss(c['t1'])})"
            if not c["leadFlip"]
            else f"LEAD FLIP: {gaining_team['name']} breaks {breaking_team['name']} ({_fmt_mmss(c['t0'])})"
        )

        # Build concise coach diagnosis bullets from real telemetry
        diagnosis: list[str] = [
            f"Gold swing: {b_gold_before:+,}G → {b_gold_after:+,}G ({b_gold_delta:+,}G in 60s for {breaking_team['name']}).",
            f"Window trigger: {event_summary}.",
        ]
        if geo_meta.get("focusPit"):
            pit_name = "Baron" if geo_meta["focusPit"] == "BARON" else "Dragon"
            b_cnt = geo_meta["blueSetupCount"] if c["breakingSide"] == "blue" else geo_meta["redSetupCount"]
            g_cnt = geo_meta["redSetupCount"] if c["breakingSide"] == "blue" else geo_meta["blueSetupCount"]
            diagnosis.append(
                f"Setup at -15s ({pit_name} pit): {gaining_team['name']} staged {g_cnt} players vs {breaking_team['name']} {b_cnt}."
            )
        if f_end.get(vis_key_b) is not None and f_end.get(vis_key_g) is not None:
            v_diff = round(float(f_end[vis_key_b]) - float(f_end[vis_key_g]), 1)
            diagnosis.append(f"Team vision differential: {v_diff:+.1f} ({breaking_team['name']} vs {gaining_team['name']}).")
        if f_end.get(fwd_key_b) is not None and f_end.get(fwd_key_g) is not None:
            diagnosis.append(
                f"Map forward pressure: {breaking_team['name']} {f_end[fwd_key_b]}% vs {gaining_team['name']} {f_end[fwd_key_g]}%."
            )

        # Compact players roster map for UI rendering
        roster = []
        for side_k in ("blue", "red"):
            for p in game.teams[side_k]["players"]:
                roster.append(
                    {
                        "id": p["playerId"],
                        "name": p["name"],
                        "champion": p["champion"],
                        "role": p.get("role", "MID"),
                        "side": side_k,
                    }
                )

        # Compact clip events (including 15s pre-roll)
        clip_events = [
            e for e in game.events if start_sec <= e["t"] <= end_sec
        ]

        clips.append(
            {
                "clipId": f"{game.series_id}-g{game.game_number}-tp{idx}",
                "seriesId": game.series_id,
                "gameId": game.game_id,
                "gameNumber": game.game_number,
                "event": game.event,
                "stage": game.stage,
                "date": game.started_at[:10],
                "patch": game.patch,
                "durationSec": game.duration_sec,
                "startSec": start_sec,
                "inflectionSec": c["t0"],
                "endSec": end_sec,
                "impactScore": c["score"],
                "leadFlip": c["leadFlip"],
                "breakType": break_type,
                "breakLabel": b_meta["label"],
                "counterArchetype": b_meta["counterArchetype"],
                "draftAction": b_meta["draftAction"],
                "headline": headline,
                "eventSummary": event_summary,
                "diagnosis": diagnosis,
                "blueTeam": {"id": blue_team["teamId"], "name": blue_team["name"], "won": blue_team["won"]},
                "redTeam": {"id": red_team["teamId"], "name": red_team["name"], "won": red_team["won"]},
                "breakingTeamId": breaking_team["teamId"],
                "breakingTeamName": breaking_team["name"],
                "breakingSide": c["breakingSide"],
                "gainingTeamId": gaining_team["teamId"],
                "gainingTeamName": gaining_team["name"],
                "gainingSide": c["gainingSide"],
                "goldBeforeBreaking": b_gold_before,
                "goldAfterBreaking": b_gold_after,
                "goldSwingBreaking": b_gold_delta,
                "geoMeta": geo_meta,
                "roster": roster,
                "towers": game.towers,
                "frames": clip_frames,
                "events": clip_events,
            }
        )

    return clips


def _is_2026_record(event: str, date_str: str) -> bool:
    return "2026" in event or date_str >= "2026-01-01"


def aggregate_team_profiles(
    games: list[ExtractedGame],
    all_clips: list[dict[str, Any]],
) -> list[dict[str, Any]]:
    """Build aggregated mid/late-game macro profiles & Fearless win-condition tables per team.

    Teams with >=3 games in 2026 are scoped to 2026 matches so departed 2025 rosters do not
    pollute current Fearless Draft pools, and each team's latest starting five are prioritized.
    """
    league_baseline_all = compute_league_baseline(all_clips)
    clips_2026 = [c for c in all_clips if _is_2026_record(c.get("event", ""), c.get("date", ""))]
    league_baseline_2026 = compute_league_baseline(clips_2026) if clips_2026 else league_baseline_all

    games_2026_count: Counter[str] = Counter()
    for g in games:
        if _is_2026_record(g.event, g.started_at[:10]):
            for side in ("blue", "red"):
                games_2026_count[g.teams[side]["teamId"]] += 1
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
                "playerPools": defaultdict(lambda: {"name": "", "roles": Counter(), "champions": defaultdict(lambda: {"picks": 0, "wins": 0})}),
                "bansAgainst": Counter(),
                "recentDate": "",
                "latestGameKey": ("", "", 0),
                "latestStarterIds": set(),
            }
            team_stats[tid] = rec
        if name:
            rec["name"] = name
        return rec

    for g in games:
        g_date = g.started_at[:10]
        g_is_2026 = _is_2026_record(g.event, g_date)
        f15 = _find_frame_at(g.frames, min(900, g.duration_sec))
        g15_blue = _gold_diff_blue(f15)
        g_key = (g.started_at, g.series_id, g.game_number)

        for side in ("blue", "red"):
            t = g.teams[side]
            tid = t["teamId"]
            if tid in scoped_2026_teams and not g_is_2026:
                continue
            rec = _get(tid, t["name"])
            rec["events"].add(g.event)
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
            if g_date > rec["recentDate"]:
                rec["recentDate"] = g_date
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

        # Bans against each team (respect team season scope)
        blue_tid = g.teams["blue"]["teamId"]
        red_tid = g.teams["red"]["teamId"]
        for da in g.draft_actions:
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

        # Top priority champions (enablers to ban or protect)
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

        # Compact player pools: prioritize latest starting 5, then games played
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
                "lead15ConversionPct": round(100.0 * r["lead15Wins"] / max(1, r["lead15Games"]), 1) if r["lead15Games"] else None,
                "lead15Sample": r["lead15Games"],
                "deficit15ComebackPct": round(100.0 * r["deficit15Wins"] / max(1, r["deficit15Games"]), 1) if r["deficit15Games"] else None,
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
    return profiles
