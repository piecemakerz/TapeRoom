"""Unit tests for TapeRoom GRID pipeline using purely synthetic data (zero GRID files)."""

from __future__ import annotations

import unittest

from pipeline.grid_reader import BARON_PIT, DRAGON_PIT, parse_series_envelopes
from pipeline.roles import assign_and_settle_roles
from pipeline.build import _run_time_split_backtest, _select_demo_clips
from pipeline.turning_points import (
    _classify_break,
    aggregate_team_profiles,
    build_break_discriminators,
    compute_league_baseline,
    detect_turning_points,
    timing_window_for,
)


def _make_player(pid: str, name: str, champ: str, x: float, y: float, minions: int, neutrals: int, alive: bool = True):
    return {
        "id": pid,
        "name": name,
        "character": {"name": champ},
        "position": {"x": x, "y": y},
        "alive": alive,
        "kills": 1,
        "deaths": 0,
        "unitKills": [
            {"id": "unitKills-minion", "unitName": "minion", "count": minions},
            {"id": "unitKills-neutralMinion", "unitName": "neutralMinion", "count": neutrals},
        ],
    }


def _synthetic_envelopes() -> list[dict]:
    """Generate a synthetic 25-minute game with a dramatic 20:00 Baron setup collapse + a rolled-back game."""
    envs: list[dict] = [
        {"events": [{"type": "grid-started-feed"}]},
        # Rolled-back abandoned game should be ignored
        {
            "events": [
                {
                    "type": "series-started-game",
                    "seriesState": {"valid": True, "games": [{"id": "g-abandoned", "sequenceNumber": 1, "clock": {"currentSeconds": 10}}]},
                },
                {"type": "series-!started-game", "target": {"id": "g-abandoned"}},
            ]
        },
    ]

    # Build 200s -> 1500s frames every 20s with realistic lane positions early and Baron pit fight at 1200s
    blue_base_coords = [
        ("b1", "AlphaTop ", "K'Sante", 1800, 12200, 70, 0),
        ("b2", "AlphaJgl", "Wukong", 5200, 9200, 6, 52),
        ("b3", "AlphaMid", "Orianna", 7200, 7400, 82, 0),
        ("b4", "AlphaBot", "Lucian", 12200, 2100, 78, 0),
        ("b5", "AlphaSup", "Rakan", 12000, 2400, 9, 0),
    ]
    red_base_coords = [
        ("r1", "BetaTop", "Rumble", 2600, 12800, 68, 0),
        ("r2", "BetaJgl", "Vi", 9500, 5800, 5, 48),
        ("r3", "BetaMid", "Syndra", 7800, 7600, 80, 0),
        ("r4", "BetaBot", "Jhin", 12600, 2500, 76, 0),
        ("r5", "BetaSup", "Alistar", 12400, 2800, 8, 0),
    ]

    draft = [
        {"sequenceNumber": 1, "type": "ban", "drafter": {"id": "t-blue"}, "draftable": {"name": "Azir"}},
        {"sequenceNumber": 2, "type": "ban", "drafter": {"id": "t-red"}, "draftable": {"name": "Kalista"}},
    ]

    for t in range(180, 1460, 15):
        # Blue leads +2400G up to 1185s, then collapses at Baron pit at 1200..1260s to -2600G
        if t < 1200:
            bg, rg = 25000 + t * 18, 22600 + t * 18
        elif t <= 1260:
            frac = (t - 1200) / 60.0
            bg = int(46600 + frac * 400)
            rg = int(44200 + frac * 5600)
        else:
            bg, rg = 47200 + (t - 1260) * 10, 50000 + (t - 1260) * 20

        b_players = []
        r_players = []
        for pid, name, ch, x, y, m, n in blue_base_coords:
            px, py = (x, y) if t < 1170 else (BARON_PIT[0] + 5000, BARON_PIT[1] - 4200)
            alive = not (1215 <= t <= 1255 and pid in ("b2", "b3"))
            b_players.append(_make_player(pid, name, ch, px, py, m, n, alive))
        for pid, name, ch, x, y, m, n in red_base_coords:
            px, py = (x, y) if t < 1170 else (BARON_PIT[0] + 300, BARON_PIT[1] - 200)
            r_players.append(_make_player(pid, name, ch, px, py, m, n, True))

        is_full = t in (300, 1185, 1260, 1440)
        ev_type = "player-completed-slayRiftScuttlerTop" if t == 210 else "player-purchased-item"
        actor = {"id": "b2"} if t == 210 else {"id": "r1"}

        events_batch = [
            {
                "type": ev_type,
                "actor": actor,
                "includesFullState": is_full,
                "seriesState": {
                    "valid": True,
                    "games": [
                        {
                            "id": "g-real-1",
                            "sequenceNumber": 1,
                            "startedAt": "2026-09-20T20:00:00Z",
                            "titleVersion": {"name": "16.17"},
                            "clock": {"currentSeconds": t},
                            "draftActions": draft,
                            "structures": [
                                {"id": "blue-turret-mid-1", "type": "tower", "side": "blue", "destroyed": t >= 1250, "position": {"x": 5846, "y": 6396}}
                            ],
                            "teams": [
                                {
                                    "id": "t-blue",
                                    "name": "Cloud9 Kia",
                                    "side": "blue",
                                    "won": False,
                                    "netWorth": bg,
                                    "visionScore": 140.0 if is_full else None,
                                    "forwardPercentage": 31.0 if is_full else None,
                                    "baronPowerPlays": [],
                                    "players": b_players,
                                },
                                {
                                    "id": "t-red",
                                    "name": "Rival Five",
                                    "side": "red",
                                    "won": t >= 1440,
                                    "netWorth": rg,
                                    "visionScore": 168.0 if is_full else None,
                                    "forwardPercentage": 44.0 if is_full else None,
                                    "baronPowerPlays": [{"id": "bp-0", "value": 3100}] if t >= 1260 else [],
                                    "players": r_players,
                                },
                            ],
                        }
                    ],
                },
            }
        ]
        if t == 1215:
            events_batch.append(
                {
                    "type": "player-killed-player",
                    "actor": {"id": "r2"},
                    "target": {"id": "b2"},
                    "seriesState": {"games": [{"id": "g-real-1", "clock": {"currentSeconds": t}}]},
                }
            )
            events_batch.append(
                {
                    "type": "player-completed-slayBaron",
                    "actor": {"id": "r2"},
                    "target": {"id": "slayBaron"},
                    "seriesState": {"games": [{"id": "g-real-1", "clock": {"currentSeconds": t + 10}}]},
                }
            )
        envs.append({"events": events_batch})

    return envs


class PipelineTests(unittest.TestCase):
    def test_end_to_end_synthetic_extraction_roles_and_baron_turning_point(self) -> None:
        meta = {
            "series_id": "9990001",
            "event": "LCS - Split 3 2026",
            "stage": "Playoffs",
            "scheduled_start": "2026-09-20T20:00:00Z",
        }
        games = parse_series_envelopes(iter(_synthetic_envelopes()), meta)
        self.assertEqual(len(games), 1, "Rolled-back game must be dropped")
        g = games[0]
        self.assertEqual(g.teams["blue"]["players"][0]["name"], "AlphaTop")  # trailing space stripped

        role_metrics = assign_and_settle_roles(games)
        self.assertEqual(role_metrics["firstScuttleByJunglerPct"], 100.0)
        blue_roles = {p["playerId"]: p["role"] for p in g.teams["blue"]["players"]}
        self.assertEqual(blue_roles, {"b1": "TOP", "b2": "JGL", "b3": "MID", "b4": "BOT", "b5": "SUP"})

        clips = detect_turning_points(g, max_per_game=2)
        self.assertGreaterEqual(len(clips), 1)
        top_clip = clips[0]
        self.assertEqual(top_clip["breakType"], "BARON_SETUP_COLLAPSE")
        self.assertTrue(top_clip["leadFlip"])
        self.assertEqual(top_clip["breakingTeamName"], "Cloud9 Kia")
        self.assertLess(top_clip["goldSwingBreaking"], -2000)
        self.assertEqual(top_clip["geoMeta"]["redSetupCount"], 5)
        self.assertEqual(top_clip["geoMeta"]["blueSetupCount"], 0)
        self.assertLessEqual(top_clip["endSec"] - top_clip["startSec"], 75)

        # Ensure aggregate_team_profiles works cleanly
        profiles = aggregate_team_profiles([g, g, g], clips)
        self.assertEqual(len(profiles), 2)
        c9 = next(p for p in profiles if p["name"] == "Cloud9 Kia")
        self.assertEqual(c9["breakBreakdown"][0]["breakType"], "BARON_SETUP_COLLAPSE")
        self.assertIn("liftPp", c9["breakBreakdown"][0])
        self.assertIn("timingBreakdown", c9)
        c9_ori = next(ch for ch in c9["topChampions"] if ch["champion"] == "Orianna")
        self.assertGreaterEqual(c9_ori["breakContexts"]["BARON_SETUP_COLLAPSE"]["suffered"], 1)
        rival = next(p for p in profiles if p["name"] == "Rival Five")
        rival_vi = next(ch for ch in rival["topChampions"] if ch["champion"] == "Vi")
        self.assertGreaterEqual(rival_vi["breakContexts"]["BARON_SETUP_COLLAPSE"]["caused"], 1)

    def test_league_share_and_team_lift_are_calculated(self) -> None:
        clips = [
            {"breakType": "BARON_SETUP_COLLAPSE", "breakingTeamId": "team-a", "gainingTeamId": "team-b", "breakingSide": "blue", "gainingSide": "red", "inflectionSec": 900, "goldSwingBreaking": -1000, "geoMeta": {"focusPit": "BARON", "blueSetupCount": 3, "redSetupCount": 2}},
            {"breakType": "BARON_SETUP_COLLAPSE", "breakingTeamId": "team-b", "gainingTeamId": "team-a", "breakingSide": "red", "gainingSide": "blue", "inflectionSec": 1400, "goldSwingBreaking": -800, "geoMeta": {"focusPit": "BARON", "blueSetupCount": 1, "redSetupCount": 4}},
            {"breakType": "BARON_SETUP_COLLAPSE", "breakingTeamId": "team-c", "gainingTeamId": "team-d", "breakingSide": "blue", "gainingSide": "red", "inflectionSec": 2000, "goldSwingBreaking": -700, "geoMeta": {"focusPit": "BARON", "blueSetupCount": 2, "redSetupCount": 2}},
            {"breakType": "DRAGON_SOUL_THROW", "breakingTeamId": "team-c", "gainingTeamId": "team-d", "breakingSide": "blue", "gainingSide": "red", "inflectionSec": 900, "goldSwingBreaking": -600, "geoMeta": {"focusPit": "DRAGON", "blueSetupCount": 1, "redSetupCount": 3}},
        ]
        baseline = compute_league_baseline(clips)
        profile = build_break_discriminators([clips[0]], [], baseline)
        baron = profile["breakBreakdown"][0]
        self.assertEqual(baron["leagueSharePct"], 75.0)
        self.assertEqual(baron["sharePct"], 100.0)
        self.assertEqual(baron["liftPp"], 25.0)

    def test_outnumbered_setup_delta_and_timing_windows(self) -> None:
        breaks = [
            {"breakType": "BARON_SETUP_COLLAPSE", "breakingTeamId": "team-a", "gainingTeamId": "team-b", "breakingSide": "blue", "gainingSide": "red", "inflectionSec": 900, "goldSwingBreaking": -1000, "geoMeta": {"focusPit": "BARON", "blueSetupCount": 2, "redSetupCount": 4}},
            {"breakType": "DRAGON_SOUL_THROW", "breakingTeamId": "team-a", "gainingTeamId": "team-b", "breakingSide": "red", "gainingSide": "blue", "inflectionSec": 1400, "goldSwingBreaking": -900, "geoMeta": {"focusPit": "DRAGON", "blueSetupCount": 3, "redSetupCount": 4}},
        ]
        gains = [
            {"breakType": "BARON_SETUP_COLLAPSE", "breakingTeamId": "team-b", "gainingTeamId": "team-a", "breakingSide": "red", "gainingSide": "blue", "inflectionSec": 2000, "goldSwingBreaking": -800, "geoMeta": {"focusPit": "BARON", "blueSetupCount": 5, "redSetupCount": 2}},
        ]
        baseline = compute_league_baseline([*breaks, *gains])
        profile = build_break_discriminators(breaks, gains, baseline)
        self.assertEqual(profile["avgPitSetupDelta"], -0.5)
        self.assertEqual(profile["avgPitSetupDeltaWhenGaining"], 3.0)
        self.assertEqual(profile["outnumberedBreakPct"], 50.0)
        self.assertEqual(profile["pitBreakSample"], 2)
        self.assertEqual(profile["pitGainSample"], 1)
        self.assertEqual([row["window"] for row in profile["timingBreakdown"]], ["14-22m", "22-32m", "32m+"])
        self.assertEqual([timing_window_for(t) for t in (1319, 1320, 1919, 1920)], ["14-22m", "22-32m", "22-32m", "32m+"])

        no_pit_clip = {
            "breakType": "SIDE_LANE_OVEREXTENSION",
            "breakingSide": "blue",
            "inflectionSec": 900,
            "goldSwingBreaking": -500,
            "geoMeta": {"focusPit": None},
        }
        no_pit_profile = build_break_discriminators([no_pit_clip], [], compute_league_baseline([no_pit_clip]))
        self.assertIsNone(no_pit_profile["outnumberedBreakPct"])
        self.assertIsNone(no_pit_profile["avgPitSetupDelta"])
        self.assertEqual(no_pit_profile["pitBreakSample"], 0)

    def test_backtest_reports_lift_prediction_and_league_expected_rate(self) -> None:
        train = [
            {"seriesId": "regular", "date": "2026-08-01", "breakingTeamId": "team-a", "breakType": "DRAGON_SOUL_THROW"},
            {"seriesId": "regular", "date": "2026-08-02", "breakingTeamId": "team-a", "breakType": "DRAGON_SOUL_THROW"},
            {"seriesId": "regular", "date": "2026-08-03", "breakingTeamId": "team-a", "breakType": "BARON_SETUP_COLLAPSE"},
            *[
                {"seriesId": "regular", "date": "2026-08-04", "breakingTeamId": "team-other", "breakType": "BARON_SETUP_COLLAPSE"}
                for _ in range(10)
            ],
        ]
        tests = [
            {"seriesId": "playoff", "date": "2026-09-20", "breakingTeamId": "team-a", "breakType": btype}
            for btype in ("DRAGON_SOUL_THROW", "DRAGON_SOUL_THROW", "DRAGON_SOUL_THROW", "BARON_SETUP_COLLAPSE")
        ]
        result = _run_time_split_backtest(
            [{"seriesId": "playoff", "event": "LCS - Split 3 2026", "stage": "Playoffs"}],
            [*train, *tests],
        )
        self.assertEqual(result["teamsEvaluated"], 1)
        self.assertEqual(result["liftTop1MatchPct"], 75.0)
        self.assertEqual(result["liftTop2MatchPct"], 100.0)
        self.assertGreater(result["liftTop1MatchPct"], result["liftTop1LeagueExpectedPct"])
        self.assertIn("liftMethod", result)

    def test_corrupted_epoch_clock_is_guarded_safely(self) -> None:
        envs = _synthetic_envelopes()
        # Inject a corrupted epoch-sized clock anomaly (> 7200s)
        envs.append(
            {
                "events": [
                    {
                        "type": "player-purchased-item",
                        "seriesState": {
                            "valid": True,
                            "games": [{"id": "g-real-1", "clock": {"currentSeconds": 1_750_000_000}}],
                        },
                    }
                ]
            }
        )
        meta = {"series_id": "9990002", "event": "LCS - Split 3 2026", "stage": "Playoffs", "scheduled_start": "2026-09-20T20:00:00Z"}
        games = parse_series_envelopes(iter(envs), meta)
        self.assertEqual(len(games), 1)
        self.assertLessEqual(games[0].duration_sec, 7200)
        clips = detect_turning_points(games[0], max_per_game=2)
        self.assertGreaterEqual(len(clips), 1)

    def test_mid_lane_base_push_without_baron_is_not_classified_as_baron_setup(self) -> None:
        # Kills ~3200 units from Baron pit (mid river) + 4 towers destroyed, zero Baron slain
        pre_frame = {"p": [["b1", "b", 7500, 7500, 1, 0, 0], ["r1", "r", 4900, 10200, 1, 0, 0]]}
        win_events = [
            {"t": 1860, "kind": "KILL", "side": "blue", "x": 6900.0, "y": 7900.0},
            {"t": 1863, "kind": "KILL", "side": "blue", "x": 7100.0, "y": 7800.0},
            {"t": 1880, "kind": "TOWER", "side": "blue", "x": 9000.0, "y": 9000.0},
            {"t": 1890, "kind": "TOWER", "side": "blue", "x": 10000.0, "y": 10000.0},
            {"t": 1900, "kind": "TOWER", "side": "blue", "x": 11000.0, "y": 11000.0},
            {"t": 1904, "kind": "TOWER", "side": "blue", "x": 12000.0, "y": 12000.0},
        ]
        btype, geo = _classify_break(win_events, pre_frame, "red", win_events)
        self.assertEqual(btype, "TOWER_TEMPO_COLLAPSE")
        self.assertIsNone(geo.get("focusPit"))

    def test_2026_season_scoping_excludes_2025_rosters_and_prioritizes_latest_starters(self) -> None:
        from copy import deepcopy

        meta_2025 = {
            "series_id": "8000001",
            "event": "LTA North - Split 2 2025",
            "stage": "Regular Season",
            "scheduled_start": "2025-05-10T20:00:00Z",
        }
        g25 = parse_series_envelopes(iter(_synthetic_envelopes()), meta_2025)[0]
        g25.started_at = "2025-05-10T20:00:00Z"
        g25.teams["blue"]["players"][0]["playerId"] = "old-top-2025"
        g25.teams["blue"]["players"][0]["name"] = "Departed2025"
        g25.early_samples["old-top-2025"] = g25.early_samples.pop("b1")
        g25.early_cs["old-top-2025"] = g25.early_cs.pop("b1")

        meta_2026 = {
            "series_id": "9000001",
            "event": "LCS - Split 3 2026",
            "stage": "Playoffs",
            "scheduled_start": "2026-09-20T20:00:00Z",
        }
        g26_early = parse_series_envelopes(iter(_synthetic_envelopes()), meta_2026)[0]
        g26_early.started_at = "2026-05-01T20:00:00Z"
        g26_early.teams["blue"]["players"][3]["playerId"] = "split2-bot"
        g26_early.teams["blue"]["players"][3]["name"] = "Split2Bot"
        g26_early.early_samples["split2-bot"] = g26_early.early_samples.pop("b4")
        g26_early.early_cs["split2-bot"] = g26_early.early_cs.pop("b4")

        g26_latest = deepcopy(g26_early)
        g26_latest.started_at = "2026-10-03T20:00:00Z"
        g26_latest.series_id = "9000002"
        g26_latest.teams["blue"]["players"][3]["playerId"] = "split3-bot"
        g26_latest.teams["blue"]["players"][3]["name"] = "Split3Starter"
        g26_latest.early_samples["split3-bot"] = g26_latest.early_samples.pop("split2-bot")
        g26_latest.early_cs["split3-bot"] = g26_latest.early_cs.pop("split2-bot")

        games = [g25, g25, g25, g25, g26_early, g26_early, g26_latest]
        assign_and_settle_roles(games)
        profiles = aggregate_team_profiles(games, [])
        c9 = next(p for p in profiles if p["name"] == "Cloud9 Kia")
        self.assertEqual(c9["seasonScope"], "2026")
        self.assertEqual(c9["games"], 3)
        pool_names = [rp["name"] for rp in c9["rosterPools"]]
        self.assertNotIn("Departed2025", pool_names)
        bot_entries = [rp["name"] for rp in c9["rosterPools"] if rp["role"] == "BOT"]
        self.assertEqual(bot_entries[0], "Split3Starter")

    def test_select_demo_clips_diversifies_five_distinct_teams_with_one_c9_self_scout(self) -> None:
        def _clip(cid: str, gid: str, bteam: str, gteam: str, btype: str, score: float, pit: str | None = "BARON"):
            return {
                "clipId": cid,
                "gameId": gid,
                "event": "LCS - Split 3 2026",
                "stage": "Playoffs",
                "blueTeam": {"id": bteam, "name": bteam},
                "redTeam": {"id": gteam, "name": gteam},
                "breakingTeamId": bteam,
                "breakingTeamName": bteam,
                "gainingTeamId": gteam,
                "gainingTeamName": gteam,
                "breakType": btype,
                "leadFlip": True,
                "impactScore": score,
                "geoMeta": {"focusPit": pit},
            }

        clips = [
            _clip("c1", "g1", "Cloud9 Kia", "LYON", "BARON_SETUP_COLLAPSE", 9500),
            _clip("c2", "g2", "Cloud9 Kia", "FlyQuest", "DRAGON_SOUL_THROW", 9200, "DRAGON"),
            _clip("c3", "g3", "Team Liquid Alienware", "Cloud9 Kia", "DRAGON_SOUL_THROW", 8800, "DRAGON"),
            _clip("c4", "g4", "FlyQuest", "Cloud9 Kia", "TOWER_TEMPO_COLLAPSE", 8700, None),
            _clip("c5", "g5", "LYON", "Sentinels", "BARON_SETUP_COLLAPSE", 8200, "BARON"),
            _clip("c6", "g6", "Disguised", "Cloud9 Kia", "SIDE_LANE_OVEREXTENSION", 7800, None),
        ]
        chosen = _select_demo_clips(clips, max_clips=5)
        self.assertEqual(len(chosen), 5)
        breaking_teams = [c["breakingTeamName"] for c in chosen]
        self.assertEqual(len(set(breaking_teams)), 5)
        self.assertEqual(breaking_teams.count("Cloud9 Kia"), 1)

    def test_pre_inflection_opening_kill_is_included_in_event_summary(self) -> None:
        from pipeline.grid_reader import ExtractedGame
        from pipeline.turning_points import detect_turning_points

        frames = []
        for idx, t in enumerate(range(1740, 1890, 5)):
            bg = 46000 if t < 1815 else 46000
            rg = 43500 if t < 1815 else 43500 + (t - 1815) * 80
            players = [
                ["b1", "b", 7200.0, 7200.0, 1 if t < 1814 else 0, 0, 1 if t >= 1814 else 0],
                ["b2", "b", 7300.0, 7300.0, 1, 0, 0],
                ["b3", "b", 7400.0, 7400.0, 1, 0, 0],
                ["b4", "b", 7500.0, 7500.0, 1, 0, 0],
                ["b5", "b", 7600.0, 7600.0, 1, 0, 0],
                ["r1", "r", 7250.0, 7250.0, 1, 1 if t >= 1814 else 0, 0],
                ["r2", "r", 7350.0, 7350.0, 1, 0, 0],
                ["r3", "r", 7450.0, 7450.0, 1, 0, 0],
                ["r4", "r", 7550.0, 7550.0, 1, 0, 0],
                ["r5", "r", 7650.0, 7650.0, 1, 0, 0],
            ]
            frames.append({"t": t, "bg": bg, "rg": rg, "bv": 120.0, "rv": 130.0, "bf": 30.0, "rf": 35.0, "p": players})

        events = [
            {"t": 1814, "kind": "KILL", "teamId": "t-red", "side": "red", "actorId": "r1", "actorName": "R1", "actorChamp": "Kha'Zix", "targetId": "b1", "targetName": "B1", "targetChamp": "Gnar", "x": 7200.0, "y": 7200.0},
            {"t": 1829, "kind": "KILL", "teamId": "t-red", "side": "red", "actorId": "r2", "actorName": "R2", "actorChamp": "Sylas", "targetId": "b2", "targetName": "B2", "targetChamp": "Yunara", "x": 7300.0, "y": 7300.0},
            {"t": 1831, "kind": "KILL", "teamId": "t-red", "side": "red", "actorId": "r2", "actorName": "R2", "actorChamp": "Sylas", "targetId": "b3", "targetName": "B3", "targetChamp": "Lulu", "x": 7400.0, "y": 7400.0},
            {"t": 1833, "kind": "KILL", "teamId": "t-red", "side": "red", "actorId": "r2", "actorName": "R2", "actorChamp": "Sylas", "targetId": "b4", "targetName": "B4", "targetChamp": "Aurora", "x": 7500.0, "y": 7500.0},
            {"t": 1837, "kind": "KILL", "teamId": "t-red", "side": "red", "actorId": "r1", "actorName": "R1", "actorChamp": "Kha'Zix", "targetId": "b5", "targetName": "B5", "targetChamp": "Skarner", "x": 7600.0, "y": 7600.0},
        ]
        game = ExtractedGame(
            series_id="s-open",
            game_id="g-open",
            game_number=2,
            session=1,
            event="LCS - Split 3 2026",
            stage="Playoffs",
            started_at="2026-10-03T20:00:00Z",
            patch="16.17",
            duration_sec=1885,
            winner_team_id="t-red",
            teams={
                "blue": {"teamId": "t-blue", "name": "Cloud9 Kia", "side": "blue", "won": False, "players": [{"playerId": f"b{i}", "name": f"B{i}", "champion": c, "role": r} for i, (c, r) in enumerate([("Gnar", "TOP"), ("Skarner", "JGL"), ("Aurora", "MID"), ("Yunara", "BOT"), ("Lulu", "SUP")], start=1)]},
                "red": {"teamId": "t-red", "name": "LYON", "side": "red", "won": True, "players": [{"playerId": f"r{i}", "name": f"R{i}", "champion": c, "role": r} for i, (c, r) in enumerate([("Rumble", "TOP"), ("Kha'Zix", "JGL"), ("Sylas", "MID"), ("Jhin", "BOT"), ("Nautilus", "SUP")], start=1)]},
            },
            draft_actions=[],
            frames=frames,
            events=events,
            towers=[],
        )
        clips = detect_turning_points(game, max_per_game=1)
        self.assertEqual(len(clips), 1)
        self.assertIn("5-0 fight", clips[0]["eventSummary"])

    def test_break_zones_aggregate_six_schematic_zones_without_raw_coords(self) -> None:
        from pipeline.turning_points import build_break_discriminators, compute_league_baseline

        clips = [
            {"breakType": "BARON_SETUP_COLLAPSE", "inflectionSec": 1500, "goldSwingBreaking": -3800, "breakingSide": "blue", "gainingSide": "red", "geoMeta": {"focusPit": "BARON", "blueSetupCount": 2, "redSetupCount": 4}},
            {"breakType": "SIDE_LANE_OVEREXTENSION", "inflectionSec": 1170, "goldSwingBreaking": -3200, "breakingSide": "red", "gainingSide": "blue", "geoMeta": {"focusPit": None, "isolatedAt": [2744, 12613]}},
            {"breakType": "TOWER_TEMPO_COLLAPSE", "inflectionSec": 1860, "goldSwingBreaking": -5000, "breakingSide": "red", "gainingSide": "blue", "geoMeta": {"focusPit": None, "towersFallen": 4}},
        ]
        baseline = compute_league_baseline(clips)
        disc = build_break_discriminators(clips, [], baseline)
        zones = {z["zone"]: z for z in disc["breakZones"]}
        self.assertEqual(set(zones.keys()), {"BARON_PIT", "TOP_SIDE", "TOWER_LANE"})
        self.assertAlmostEqual(sum(z["sharePct"] for z in disc["breakZones"]), 100.0, delta=0.2)
        for z in disc["breakZones"]:
            self.assertNotIn("isolatedAt", z)

    def test_pit_setup_signal_and_rolling_backtest_avoid_same_series_leakage(self) -> None:
        from pipeline.build import _run_rolling_chronological_backtest
        from pipeline.turning_points import compute_pit_setup_signal

        pit_clips = [
            {"breakType": "BARON_SETUP_COLLAPSE", "breakingSide": "blue", "goldSwingBreaking": -4000, "geoMeta": {"focusPit": "BARON", "blueSetupCount": 2, "redSetupCount": 4}},
            {"breakType": "BARON_SETUP_COLLAPSE", "breakingSide": "blue", "goldSwingBreaking": -3000, "geoMeta": {"focusPit": "BARON", "blueSetupCount": 3, "redSetupCount": 3}},
            {"breakType": "DRAGON_SOUL_THROW", "breakingSide": "red", "goldSwingBreaking": -2000, "geoMeta": {"focusPit": "DRAGON", "blueSetupCount": 3, "redSetupCount": 4}},
        ]
        sig = compute_pit_setup_signal(pit_clips)
        self.assertEqual(sig["pitBreakSample"], 3)
        self.assertEqual(sig["outnumberedCount"], 1)
        self.assertEqual(sig["tiedCount"], 1)
        self.assertEqual(sig["outnumberingCount"], 1)
        self.assertEqual(sig["outnumberedGivenUnequalPct"], 50.0)

        # Two clips in the same series s3 should not count each other as prior history
        rolling_clips = [
            {"seriesId": "s1", "date": "2026-01-10", "event": "LCS 2026", "breakingTeamId": "t1", "breakType": "BARON_SETUP_COLLAPSE"},
            {"seriesId": "s2", "date": "2026-01-12", "event": "LCS 2026", "breakingTeamId": "t1", "breakType": "BARON_SETUP_COLLAPSE"},
            {"seriesId": "s3", "date": "2026-01-15", "event": "LCS 2026", "breakingTeamId": "t1", "breakType": "DRAGON_SOUL_THROW"},
            {"seriesId": "s3", "date": "2026-01-15", "event": "LCS 2026", "breakingTeamId": "t1", "breakType": "DRAGON_SOUL_THROW"},
        ]
        rb = _run_rolling_chronological_backtest(rolling_clips, min_team_prior=2, min_global_prior=2)
        self.assertEqual(rb["evaluatedBreaks"], 2)
        self.assertEqual(rb["evaluatedSeries"], 1)
        # Prior only had BARON_SETUP_COLLAPSE (never saw s3's first DRAGON), so both s3 DRAGON clips miss Top-1
        self.assertEqual(rb["teamTop1MatchPct"], 0.0)


if __name__ == "__main__":
    unittest.main()
