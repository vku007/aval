#!/usr/bin/env python3
"""Write local ladder players so the open day, week, and season boards have rows.

The local API does not scan user files for a board. It reads
`json/ladders/periods/{periodKey}.json`. This script writes that file for the
current UTC day, week, and season, and writes one user file per seed player
with coins and medals.

`npm run dev` signs every request in as test-admin. A board window is empty
unless that id has a finish, so the script also places Test Admin on the boards
and adds a few coins and medals to that user file. Existing campaigns on
test-admin are left in place. Seed facts use instance ids that start with
`ladder-seed-`, which `remove_ladder_users.py` deletes.

Usage:
    python3 utils/seed_ladder_users.py
    python3 utils/seed_ladder_users.py --count 100 --data-dir apiv2/.local-data
"""

from __future__ import annotations

import argparse
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from ladder_seed_lib import (  # noqa: E402
    DEFAULT_DATA_DIR,
    DEFINITION_ID,
    FACT_ID_PREFIX,
    USER_ID_PREFIX,
    VIEWER_COINS,
    VIEWER_MEDAL_PREFIX,
    check_clocks,
    history_dir,
    is_seed_fact,
    period_at,
    periods_dir,
    player_name,
    read_json,
    user_path,
    users_dir,
    viewer_marker_path,
    write_json,
    zero_items,
)

# 12th place sits just outside the top 10% once 100 other players are on the board.
VIEWER_PLACE = 12
SCORE_BASE = 1800
SCORE_STEP = 17


def main() -> None:
    parser = argparse.ArgumentParser(description="Seed local ladder users, coins, medals, and open-period finishes.")
    parser.add_argument("--count", type=int, default=100, help="number of seed users (default 100)")
    parser.add_argument("--data-dir", type=Path, default=DEFAULT_DATA_DIR, help="local API DATA_DIR")
    parser.add_argument("--viewer-id", default="test-admin", help="user id the local client signs in as")
    parser.add_argument("--dry-run", action="store_true", help="print the plan and write nothing")
    args = parser.parse_args()
    if args.count < 1 or args.count > 500:
        raise SystemExit("--count must be from 1 to 500")

    check_clocks()
    now = time.time_ns() // 1_000_000
    windows = {clock: period_at(now, clock) for clock in ("day", "week", "season")}
    earliest = max(window["startAt"] for window in windows.values())
    if now < earliest:
        raise SystemExit("clock check produced a finish time outside the open periods")

    viewer_name = existing_viewer_name(args.data_dir, args.viewer_id)
    field = build_field(args.count, args.viewer_id, viewer_name, now, earliest, windows["week"])
    if args.dry_run:
        print_plan(args, windows, field)
        return

    data_dir = args.data_dir.resolve()
    for player in field:
        if player["kind"] == "seed":
            write_json(user_path(data_dir, player["playerId"]), player["user"])
    merge_viewer(data_dir, args.viewer_id, field, now, windows["week"])
    facts = [fact for player in field for fact in player["facts"]]
    for window in windows.values():
        merge_period(data_dir, window, facts)
    print_plan(args, windows, field)
    print(f"Wrote files under {data_dir}")
    print("Restart is not required. Reload the ladder scene. The local API reads these files on the next GET.")


def existing_viewer_name(data_dir: Path, viewer_id: str) -> str:
    path = user_path(data_dir, viewer_id)
    if not path.exists():
        return "Test Admin"
    name = read_json(path).get("name")
    if isinstance(name, str) and name.strip():
        return name
    return "Test Admin"


def build_field(count: int, viewer_id: str, viewer_name: str, now: int, earliest: int, week: dict) -> list[dict]:
    total = count + 1
    viewer_index = min(VIEWER_PLACE, total) - 1
    previous_week = period_at(week["startAt"] - 1, "week")
    players = []
    seed_number = 0
    for index in range(total):
        score = SCORE_BASE - index * SCORE_STEP
        if score < 0:
            score = 0
        finished_at = max(earliest, now - index * 1000)
        if index == viewer_index:
            players.append(viewer_player(viewer_id, viewer_name, score, finished_at, previous_week, now))
            continue
        seed_number += 1
        players.append(seed_player(seed_number, score, finished_at, previous_week, earliest, now))
    return players


def seed_player(number: int, score: int, finished_at: int, previous_week: dict, earliest: int, now: int) -> dict:
    player_id = f"{USER_ID_PREFIX}{number:03d}"
    name = player_name(number)
    finishes = finish_count(number)
    silver = 1 + ((number * 7) % 20)
    turns = 12 + (number % 10)
    copper = number % 4
    facts = []
    for nth in range(1, finishes + 1):
        main = nth == 1
        facts.append(fact(
            instance_id=f"{FACT_ID_PREFIX}{number:03d}-{nth}",
            player_id=player_id,
            name=name,
            finished_at=max(earliest, finished_at - (nth - 1) * 1000),
            total=score if main else 0,
            turns=turns if main else 40,
            silver=silver if main else 0,
            copper=copper if main else 0,
        ))
    medals = medals_for(number, facts[0], silver, turns, score, previous_week, now)
    user = {
        "name": name,
        "externalId": 910000 + number,
        "campaigns": [],
        "settings": {},
        "inventory": {
            "gold": number % 6,
            "silver": 4 + (number % 18),
            "copper": number % 5,
            "items": zero_items(),
            "medals": medals,
        },
        "personalBests": {
            DEFINITION_ID: {
                "time": {"value": turns, "instanceId": facts[0]["instanceId"], "finishedAt": facts[0]["finishedAt"]},
                "score": {"value": score, "instanceId": facts[0]["instanceId"], "finishedAt": facts[0]["finishedAt"]},
                "silver": {"value": silver, "instanceId": facts[0]["instanceId"], "finishedAt": facts[0]["finishedAt"]},
                "copper": {"value": copper, "instanceId": facts[0]["instanceId"], "finishedAt": facts[0]["finishedAt"]},
            }
        },
    }
    return {"kind": "seed", "playerId": player_id, "name": name, "score": score, "facts": facts, "user": user}


def viewer_player(viewer_id: str, viewer_name: str, score: int, finished_at: int, previous_week: dict, now: int) -> dict:
    turns = 15
    silver = 6
    facts = [
        fact(
            instance_id=f"{FACT_ID_PREFIX}viewer-1",
            player_id=viewer_id,
            name=viewer_name,
            finished_at=finished_at,
            total=score,
            turns=turns,
            silver=silver,
            copper=2,
        ),
        fact(
            instance_id=f"{FACT_ID_PREFIX}viewer-2",
            player_id=viewer_id,
            name=viewer_name,
            finished_at=finished_at,
            total=0,
            turns=40,
            silver=0,
            copper=0,
        ),
    ]
    medals = [
        campaign_medal(f"{VIEWER_MEDAL_PREFIX}viewer-campaign", facts[0], now),
        mastery_medal(f"{VIEWER_MEDAL_PREFIX}viewer-mastery", "Silver", "time", 16, now),
        ladder_medal(f"{VIEWER_MEDAL_PREFIX}viewer-ladder", "Gold", "top10", 8, 8, previous_week, now),
    ]
    return {
        "kind": "viewer",
        "playerId": viewer_id,
        "name": viewer_name,
        "score": score,
        "facts": facts,
        "medals": medals,
    }


def finish_count(number: int) -> int:
    if number <= 8:
        return 4
    if number <= 20:
        return 3
    if number <= 45:
        return 2
    return 1


def fact(instance_id: str, player_id: str, name: str, finished_at: int, total: int, turns: int, silver: int, copper: int) -> dict:
    return {
        "instanceId": instance_id,
        "playerId": player_id,
        "name": name,
        "definitionId": DEFINITION_ID,
        "finishedAt": finished_at,
        "total": total,
        "turns": turns,
        "victories": 8,
        "silver": silver,
        "copper": copper,
    }


def medals_for(number: int, main: dict, silver: int, turns: int, score: int, previous_week: dict, now: int) -> list[dict]:
    medals = [campaign_medal(f"medal-{FACT_ID_PREFIX}{number:03d}-campaign", main, now)]
    if turns <= 14:
        medals.append(mastery_medal(f"medal-{FACT_ID_PREFIX}{number:03d}-time", "Gold", "time", 14, now))
    elif turns <= 16:
        medals.append(mastery_medal(f"medal-{FACT_ID_PREFIX}{number:03d}-time", "Silver", "time", 16, now))
    if score >= 1000:
        medals.append(mastery_medal(f"medal-{FACT_ID_PREFIX}{number:03d}-score", "Gold", "score", 1000, now))
    elif score >= 500:
        medals.append(mastery_medal(f"medal-{FACT_ID_PREFIX}{number:03d}-score", "Silver", "score", 500, now))
    if silver >= 5:
        medals.append(mastery_medal(f"medal-{FACT_ID_PREFIX}{number:03d}-silver", "Gold", "silver", 5, now))
    elif silver >= 3:
        medals.append(mastery_medal(f"medal-{FACT_ID_PREFIX}{number:03d}-silver", "Silver", "silver", 3, now))
    if number <= 10:
        medals.append(ladder_medal(f"medal-{FACT_ID_PREFIX}{number:03d}-ladder", "Gold", "top10", number, 10, previous_week, now))
    elif number <= 50:
        medals.append(ladder_medal(f"medal-{FACT_ID_PREFIX}{number:03d}-ladder", "Silver", "top50", number, 40, previous_week, now))
    return medals


def campaign_medal(medal_id: str, main: dict, now: int) -> dict:
    return {
        "id": medal_id,
        "madeOf": "Silver",
        "weight": 1,
        "createdTime": now,
        "source": {
            "type": "campaign",
            "definitionId": DEFINITION_ID,
            "instanceId": main["instanceId"],
        },
    }


def mastery_medal(medal_id: str, metal: str, metric: str, threshold: int, now: int) -> dict:
    return {
        "id": medal_id,
        "madeOf": metal,
        "weight": 1,
        "createdTime": now,
        "source": {
            "type": "mastery",
            "definitionId": DEFINITION_ID,
            "metric": metric,
            "threshold": threshold,
        },
    }


def ladder_medal(medal_id: str, metal: str, bracket: str, rank: int, top_percent: int, previous_week: dict, now: int) -> dict:
    return {
        "id": medal_id,
        "madeOf": metal,
        "weight": 1,
        "createdTime": max(0, previous_week["endAt"] - 1),
        "source": {
            "type": "ladder",
            "ladderId": "score/global/week",
            "periodKey": previous_week["periodKey"],
            "rank": rank,
            "topPercent": top_percent,
            "bracket": bracket,
        },
    }


def merge_viewer(data_dir: Path, viewer_id: str, field: list[dict], now: int, week: dict) -> None:
    viewer = next(player for player in field if player["kind"] == "viewer")
    path = user_path(data_dir, viewer_id)
    if path.exists():
        data = read_json(path)
    else:
        data = {
            "name": viewer["name"],
            "externalId": 1,
            "campaigns": [],
            "settings": {},
            "personalBests": {},
        }
    inventory = data.get("inventory")
    if not isinstance(inventory, dict):
        inventory = {}
    items = inventory.get("items")
    if not isinstance(items, dict):
        items = {}
    for key, value in zero_items().items():
        items.setdefault(key, value)
    inventory["items"] = items
    for coin in ("gold", "silver", "copper"):
        current = inventory.get(coin, 0)
        inventory[coin] = current if isinstance(current, int) and current >= 0 else 0
    medals = inventory.get("medals")
    if not isinstance(medals, list):
        medals = []
    known = {medal.get("id") for medal in medals if isinstance(medal, dict)}
    for medal in viewer["medals"]:
        if medal["id"] not in known:
            medals.append(medal)
    inventory["medals"] = medals
    marker = viewer_marker_path(data_dir)
    if not marker.exists():
        for coin, amount in VIEWER_COINS.items():
            inventory[coin] = inventory[coin] + amount
        write_json(marker, {"viewerId": viewer_id, "coins": VIEWER_COINS, "periodKey": week["periodKey"], "appliedAt": now})
    data["inventory"] = inventory
    write_json(path, data)


def merge_period(data_dir: Path, window: dict, facts: list[dict]) -> None:
    path = periods_dir(data_dir) / f"{window['periodKey']}.json"
    if path.exists():
        document = read_json(path)
        existing = document.get("facts")
        if not isinstance(existing, list):
            existing = []
        kept = [fact for fact in existing if not is_seed_fact(fact)]
        document["facts"] = kept + facts
        for key, value in (
            ("periodKey", window["periodKey"]),
            ("clock", window["clock"]),
            ("endAt", window["endAt"]),
        ):
            document.setdefault(key, value)
        document.setdefault("closed", False)
        document.setdefault("results", [])
    else:
        document = {
            "periodKey": window["periodKey"],
            "clock": window["clock"],
            "endAt": window["endAt"],
            "facts": facts,
            "closed": False,
            "results": [],
        }
    write_json(path, document)


def ordinal(place: int) -> str:
    if 10 <= place % 100 <= 20:
        suffix = "th"
    else:
        suffix = {1: "st", 2: "nd", 3: "rd"}.get(place % 10, "th")
    return f"{place}{suffix}"


def print_plan(args: argparse.Namespace, windows: dict, field: list[dict]) -> None:
    seed_users = [player for player in field if player["kind"] == "seed"]
    viewer = next(player for player in field if player["kind"] == "viewer")
    ranked = sorted(field, key=lambda player: player["score"], reverse=True)
    place = next(index for index, player in enumerate(ranked, start=1) if player["kind"] == "viewer")
    fact_count = sum(len(player["facts"]) for player in field)
    print(f"Seed users: {len(seed_users)} in {users_dir(args.data_dir)}")
    print(f"Finishes written into day, week, and season: {fact_count}")
    for clock in ("day", "week", "season"):
        window = windows[clock]
        print(f"  {clock}: {periods_dir(args.data_dir) / (window['periodKey'] + '.json')}")
    print(
        f"Viewer {viewer['playerId']} is {ordinal(place)} of {len(field)} "
        f"on the seeded score ({viewer['score']} points), so the ladder window has neighbors."
    )
    print("A finish already stored for that player is added to this score.")
    print(f"Viewer coins, once: {VIEWER_COINS}. Marker: {viewer_marker_path(args.data_dir)}")
    print(f"History files are not written. Close still grants into {history_dir(args.data_dir)} later.")


if __name__ == "__main__":
    main()
