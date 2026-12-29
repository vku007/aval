#!/usr/bin/env python3
"""Remove cloud users and finishes written by seed_ladder_users_cloud.py.

Deletes `ladder-seed-NNN` user objects and their ladder history objects.
Strips facts whose instance id starts with `ladder-seed-` from every period
file. Drops closed-period results for those seed ids. The viewer user object
stays. Seed medals are removed, and the coin grant is subtracted once when
the marker object is still present.

Writes need `--yes`. `--dry-run` prints the plan and writes nothing.

Usage:
    python3 utils/remove_ladder_users_cloud.py --dry-run
    python3 utils/remove_ladder_users_cloud.py --yes
"""

from __future__ import annotations

import argparse
import sys
from pathlib import Path
from urllib.parse import unquote

sys.path.insert(0, str(Path(__file__).resolve().parent))

from ladder_seed_lib import (  # noqa: E402
    VIEWER_MEDAL_PREFIX,
    is_seed_fact,
    is_seed_user_id,
)
from ladder_seed_s3 import (  # noqa: E402
    BUCKET,
    JSON_PREFIX,
    VIEWER_MARKER_KEY,
    delete_key,
    get_json,
    history_key,
    list_keys,
    lookup_cognito_user,
    put_json_retry,
    s3_uri,
    user_key,
)


def main() -> None:
    parser = argparse.ArgumentParser(description="Remove cloud ladder seed users and their finishes.")
    parser.add_argument("--viewer-email", default="test-admin@vkp-test.local", help="Cognito email of the viewer the seed updated")
    parser.add_argument("--viewer-id", default="", help="Cognito sub of the viewer; skips the email lookup")
    parser.add_argument("--dry-run", action="store_true", help="print what would be removed and write nothing")
    parser.add_argument("--yes", action="store_true", help="delete seed objects from the production data bucket")
    args = parser.parse_args()
    if not args.dry_run and not args.yes:
        raise SystemExit("Refusing to write the production bucket. Pass --dry-run or --yes.")

    viewer = lookup_cognito_user(user_id=args.viewer_id) if args.viewer_id else lookup_cognito_user(email=args.viewer_email)
    marker, _etag = get_json(VIEWER_MARKER_KEY)
    if isinstance(marker, dict) and isinstance(marker.get("viewerId"), str) and marker["viewerId"]:
        viewer_id = marker["viewerId"]
    else:
        viewer_id = viewer["sub"]

    removed_users = remove_seed_users(args.dry_run)
    removed_history = remove_seed_history(args.dry_run)
    period_notes = clean_periods(viewer_id, args.dry_run)
    viewer_note = clean_viewer(viewer_id, args.dry_run)

    print(f"Bucket: {BUCKET}")
    print(f"Seed users removed: {removed_users}")
    print(f"Seed history files removed: {removed_history}")
    for note in period_notes:
        print(note)
    print(viewer_note)
    if args.dry_run:
        print("Dry run. No S3 objects were changed.")
    else:
        print(f"Cleaned s3://{BUCKET}/json/")


def remove_seed_users(dry_run: bool) -> int:
    count = 0
    for key in list_keys(f"{JSON_PREFIX}users/"):
        user_id = id_from_key(key, f"{JSON_PREFIX}users/")
        if not user_id or not is_seed_user_id(user_id):
            continue
        count += 1
        if not dry_run:
            delete_key(key)
    return count


def remove_seed_history(dry_run: bool) -> int:
    count = 0
    for key in list_keys(f"{JSON_PREFIX}ladders/history/"):
        user_id = id_from_key(key, f"{JSON_PREFIX}ladders/history/")
        if not user_id or not is_seed_user_id(user_id):
            continue
        count += 1
        if not dry_run:
            delete_key(key)
    return count


def clean_periods(viewer_id: str, dry_run: bool) -> list[str]:
    keys = list_keys(f"{JSON_PREFIX}ladders/periods/")
    if not keys:
        return ["No period files."]
    notes = []
    for key in keys:
        document, etag = get_json(key)
        if not isinstance(document, dict):
            continue
        facts = document.get("facts")
        if not isinstance(facts, list):
            facts = []
        kept_facts = [fact for fact in facts if not is_seed_fact(fact)]
        removed = len(facts) - len(kept_facts)
        results = document.get("results")
        if not isinstance(results, list):
            results = []
        viewer_still_present = any(
            isinstance(fact, dict) and fact.get("playerId") == viewer_id for fact in kept_facts
        )
        kept_results = []
        dropped_results = 0
        for result in results:
            if not isinstance(result, dict):
                kept_results.append(result)
                continue
            player_id = result.get("playerId")
            if isinstance(player_id, str) and is_seed_user_id(player_id):
                dropped_results += 1
                continue
            if player_id == viewer_id and not viewer_still_present and removed:
                dropped_results += 1
                continue
            kept_results.append(result)
        if removed == 0 and dropped_results == 0:
            continue
        empty = not kept_facts and not kept_results
        name = key.rsplit("/", 1)[-1]
        period_key_value = document.get("periodKey")
        if empty:
            notes.append(f"Delete empty period {name}")
            if not dry_run:
                delete_key(key)
        else:
            notes.append(f"{name}: removed {removed} finishes, {dropped_results} results")
            if not dry_run:
                put_json_retry(key, lambda current, viewer=viewer_id: strip_period(current, viewer))
        if not viewer_still_present and removed:
            clean_viewer_history(viewer_id, period_key_value, dry_run)
    if not notes:
        notes.append("No seed finishes found in period files.")
    return notes


def clean_viewer_history(viewer_id: str, period_key_value: object, dry_run: bool) -> None:
    if not isinstance(period_key_value, str) or not period_key_value:
        return
    key = history_key(viewer_id)
    document, _etag = get_json(key)
    if not isinstance(document, dict):
        return
    rows = document.get("rows")
    if not isinstance(rows, list):
        return
    kept = [row for row in rows if not (isinstance(row, dict) and row.get("periodKey") == period_key_value)]
    if len(kept) == len(rows):
        return
    if dry_run:
        return
    if not kept:
        delete_key(key)
        return
    put_json_retry(key, lambda current, period=period_key_value: strip_history(current, period))


def clean_viewer(viewer_id: str, dry_run: bool) -> str:
    key = user_key(viewer_id)
    data, _etag = get_json(key)
    marker, _marker_etag = get_json(VIEWER_MARKER_KEY)
    if not isinstance(data, dict):
        if marker is not None and not dry_run:
            delete_key(VIEWER_MARKER_KEY)
        return f"Viewer file {s3_uri(key)} is absent. Nothing to strip."
    inventory = data.get("inventory")
    if not isinstance(inventory, dict):
        if marker is not None and not dry_run:
            delete_key(VIEWER_MARKER_KEY)
        return f"Viewer {viewer_id} has no inventory object. Left the user file."
    medals = inventory.get("medals")
    removed_medals = 0
    if isinstance(medals, list):
        kept = []
        for medal in medals:
            medal_id = medal.get("id") if isinstance(medal, dict) else None
            if isinstance(medal_id, str) and medal_id.startswith(VIEWER_MEDAL_PREFIX):
                removed_medals += 1
                continue
            kept.append(medal)
        inventory["medals"] = kept
    coins_note = "coins unchanged"
    subtract = isinstance(marker, dict)
    if subtract:
        coins = marker.get("coins")
        if isinstance(coins, dict):
            for coin, amount in coins.items():
                if coin not in ("gold", "silver", "copper") or not isinstance(amount, int) or amount < 0:
                    continue
                current = inventory.get(coin, 0)
                if not isinstance(current, int) or current < 0:
                    current = 0
                inventory[coin] = max(0, current - amount)
            coins_note = f"subtracted {coins}"
    changed = removed_medals > 0 or subtract
    if changed and not dry_run:
        put_json_retry(key, lambda current, marker_data=marker: strip_viewer(current, marker_data))
        if marker is not None:
            delete_key(VIEWER_MARKER_KEY)
    if changed:
        return f"Viewer {viewer_id}: removed {removed_medals} seed medals, {coins_note}."
    return f"Viewer {viewer_id}: no seed medals or coin marker."


def strip_period(current: dict | None, viewer_id: str) -> dict:
    document = dict(current) if isinstance(current, dict) else {}
    facts = document.get("facts")
    if not isinstance(facts, list):
        facts = []
    kept_facts = [fact for fact in facts if not is_seed_fact(fact)]
    removed = len(facts) - len(kept_facts)
    results = document.get("results")
    if not isinstance(results, list):
        results = []
    viewer_still_present = any(
        isinstance(fact, dict) and fact.get("playerId") == viewer_id for fact in kept_facts
    )
    kept_results = []
    for result in results:
        if not isinstance(result, dict):
            kept_results.append(result)
            continue
        player_id = result.get("playerId")
        if isinstance(player_id, str) and is_seed_user_id(player_id):
            continue
        if player_id == viewer_id and not viewer_still_present and removed:
            continue
        kept_results.append(result)
    document["facts"] = kept_facts
    document["results"] = kept_results
    return document


def strip_history(current: dict | None, period_key_value: str) -> dict:
    document = dict(current) if isinstance(current, dict) else {"rows": []}
    rows = document.get("rows")
    if not isinstance(rows, list):
        rows = []
    document["rows"] = [
        row for row in rows if not (isinstance(row, dict) and row.get("periodKey") == period_key_value)
    ]
    return document


def strip_viewer(current: dict | None, marker: dict | None) -> dict:
    data = dict(current) if isinstance(current, dict) else {}
    inventory = data.get("inventory")
    if not isinstance(inventory, dict):
        return data
    medals = inventory.get("medals")
    if isinstance(medals, list):
        inventory["medals"] = [
            medal
            for medal in medals
            if not (
                isinstance(medal, dict)
                and isinstance(medal.get("id"), str)
                and medal["id"].startswith(VIEWER_MEDAL_PREFIX)
            )
        ]
    if isinstance(marker, dict):
        coins = marker.get("coins")
        if isinstance(coins, dict):
            for coin, amount in coins.items():
                if coin not in ("gold", "silver", "copper") or not isinstance(amount, int) or amount < 0:
                    continue
                current_amount = inventory.get(coin, 0)
                if not isinstance(current_amount, int) or current_amount < 0:
                    current_amount = 0
                inventory[coin] = max(0, current_amount - amount)
    data["inventory"] = inventory
    return data


def id_from_key(key: str, prefix: str) -> str | None:
    if not key.startswith(prefix) or not key.endswith(".json"):
        return None
    encoded = key[len(prefix):-5]
    if not encoded or "/" in encoded:
        return None
    try:
        return unquote(encoded)
    except Exception:
        return encoded


if __name__ == "__main__":
    main()
