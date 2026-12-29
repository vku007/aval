#!/usr/bin/env python3
"""Write cloud ladder players so the open day, week, and season boards have rows.

Same fake field as `seed_ladder_users.py`. Documents go to the API data bucket
instead of `apiv2/.local-data`. Seed players are S3 user files named
`ladder-seed-NNN`. They are not Cognito accounts and cannot sign in.

The viewer is a real Cognito user. The default email is
`test-admin@vkp-test.local`. Pass `--viewer-email` for the account you will
open the live ladder with.

Writes need `--yes`. `--dry-run` prints the plan and writes nothing.

Usage:
    python3 utils/seed_ladder_users_cloud.py --dry-run
    python3 utils/seed_ladder_users_cloud.py --yes
    python3 utils/seed_ladder_users_cloud.py --yes --viewer-email admin@vkp-consulting.fr
"""

from __future__ import annotations

import argparse
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from ladder_seed_lib import (  # noqa: E402
    VIEWER_COINS,
    VIEWER_MEDAL_PREFIX,
    check_clocks,
    is_seed_fact,
    period_at,
    zero_items,
)
from ladder_seed_s3 import (  # noqa: E402
    BUCKET,
    VIEWER_MARKER_KEY,
    get_json,
    history_key,
    lookup_cognito_user,
    period_key,
    put_json,
    put_json_retry,
    s3_uri,
    user_key,
)
from seed_ladder_users import build_field, ordinal  # noqa: E402


def main() -> None:
    parser = argparse.ArgumentParser(description="Seed cloud ladder users, coins, medals, and open-period finishes.")
    parser.add_argument("--count", type=int, default=100, help="number of seed users (default 100)")
    parser.add_argument("--viewer-email", default="test-admin@vkp-test.local", help="Cognito email of the signed-in viewer")
    parser.add_argument("--viewer-id", default="", help="Cognito sub of the viewer; skips the email lookup")
    parser.add_argument("--dry-run", action="store_true", help="print the plan and write nothing")
    parser.add_argument("--yes", action="store_true", help="write the seed to the production data bucket")
    args = parser.parse_args()
    if args.count < 1 or args.count > 500:
        raise SystemExit("--count must be from 1 to 500")
    if not args.dry_run and not args.yes:
        raise SystemExit("Refusing to write the production bucket. Pass --dry-run or --yes.")

    check_clocks()
    viewer = resolve_viewer(args.viewer_email, args.viewer_id)
    now = time.time_ns() // 1_000_000
    windows = {clock: period_at(now, clock) for clock in ("day", "week", "season")}
    earliest = max(window["startAt"] for window in windows.values())
    if now < earliest:
        raise SystemExit("clock check produced a finish time outside the open periods")

    viewer_name = existing_viewer_name(viewer)
    field = build_field(args.count, viewer["sub"], viewer_name, now, earliest, windows["week"])
    print_plan(args, viewer, windows, field)
    if args.dry_run:
        print("Dry run. No S3 objects were changed.")
        return

    for player in field:
        if player["kind"] == "seed":
            put_seed_user(player)
    merge_viewer(viewer["sub"], field, now, windows["week"])
    facts = [fact for player in field for fact in player["facts"]]
    for window in windows.values():
        merge_period(window, facts)
    print(f"Wrote objects under s3://{BUCKET}/json/")
    print("Reload the ladder scene. The next ladder GET reads these objects.")


def resolve_viewer(email: str, user_id: str) -> dict:
    if user_id:
        return lookup_cognito_user(user_id=user_id)
    return lookup_cognito_user(email=email)


def existing_viewer_name(viewer: dict) -> str:
    data, _etag = get_json(user_key(viewer["sub"]))
    if isinstance(data, dict):
        name = data.get("name")
        if isinstance(name, str) and name.strip():
            return name
    name = viewer.get("name")
    if isinstance(name, str) and name.strip():
        return name
    return "Test Admin"


def put_seed_user(player: dict) -> None:
    put_json_retry(user_key(player["playerId"]), lambda _current: player["user"])


def merge_viewer(viewer_id: str, field: list[dict], now: int, week: dict) -> None:
    viewer = next(player for player in field if player["kind"] == "viewer")
    marker, _marker_etag = get_json(VIEWER_MARKER_KEY)

    def build(current: dict | None) -> dict:
        if isinstance(current, dict):
            data = dict(current)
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
            amount = inventory.get(coin, 0)
            inventory[coin] = amount if isinstance(amount, int) and amount >= 0 else 0
        medals = inventory.get("medals")
        if not isinstance(medals, list):
            medals = []
        known = {medal.get("id") for medal in medals if isinstance(medal, dict)}
        for medal in viewer["medals"]:
            if medal["id"] not in known:
                medals.append(medal)
        inventory["medals"] = medals
        if marker is None:
            for coin, amount in VIEWER_COINS.items():
                inventory[coin] = inventory[coin] + amount
        data["inventory"] = inventory
        return data

    put_json_retry(user_key(viewer_id), build)
    if marker is None:
        put_json(
            VIEWER_MARKER_KEY,
            {"viewerId": viewer_id, "coins": VIEWER_COINS, "periodKey": week["periodKey"], "appliedAt": now},
            None,
        )


def merge_period(window: dict, facts: list[dict]) -> None:
    def build(current: dict | None) -> dict:
        if isinstance(current, dict):
            document = dict(current)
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
            return document
        return {
            "periodKey": window["periodKey"],
            "clock": window["clock"],
            "endAt": window["endAt"],
            "facts": facts,
            "closed": False,
            "results": [],
        }

    put_json_retry(period_key(window["periodKey"]), build)


def print_plan(args: argparse.Namespace, viewer: dict, windows: dict, field: list[dict]) -> None:
    seed_users = [player for player in field if player["kind"] == "seed"]
    ranked = sorted(field, key=lambda player: player["score"], reverse=True)
    place = next(index for index, player in enumerate(ranked, start=1) if player["kind"] == "viewer")
    fact_count = sum(len(player["facts"]) for player in field)
    viewer_player = next(player for player in field if player["kind"] == "viewer")
    print(f"Bucket: {BUCKET}")
    print(f"Seed users: {len(seed_users)} under s3://{BUCKET}/json/users/ladder-seed-NNN.json")
    print("Seed players are S3 profiles only. They are not Cognito users.")
    print(f"Finishes written into day, week, and season: {fact_count}")
    for clock in ("day", "week", "season"):
        window = windows[clock]
        print(f"  {clock}: {s3_uri(period_key(window['periodKey']))}")
    print(
        f"Viewer {viewer.get('email') or viewer['sub']} ({viewer['sub']}) is {ordinal(place)} of {len(field)} "
        f"on the seeded score ({viewer_player['score']} points), so the ladder window has neighbors."
    )
    print("A finish already stored for that player is added to this score.")
    print(f"Viewer coins, once: {VIEWER_COINS}. Marker: {s3_uri(VIEWER_MARKER_KEY)}")
    print(f"History files are not written. Close still grants into {s3_uri(history_key(viewer['sub']))} later.")
    print(f"Viewer seed medals use ids starting with {VIEWER_MEDAL_PREFIX}")


if __name__ == "__main__":
    main()
