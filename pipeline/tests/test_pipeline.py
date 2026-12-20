"""Unit tests for TapeRoom GRID pipeline using purely synthetic data (zero GRID files)."""

from __future__ import annotations

import unittest

from pipeline.grid_reader import BARON_PIT, DRAGON_PIT, parse_series_envelopes
from pipeline.roles import assign_and_settle_roles
from pipeline.build import _run_time_split_backtest
from pipeline.turning_points import (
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


if __name__ == "__main__":
    unittest.main()
