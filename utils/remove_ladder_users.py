#!/usr/bin/env python3
"""Remove users and finishes written by seed_ladder_users.py.

Deletes `ladder-seed-NNN` user files and their ladder history files.
Strips facts whose instance id starts with `ladder-seed-` from every period
file. Drops closed-period results for those seed ids. If the local viewer has
no finish left in a period file, that viewer's results for the file are dropped
too, and matching history rows are removed.

The viewer user file stays. Seed medals (ids starting with `medal-ladder-seed-`)
are removed. The coin grant is subtracted once, only when the marker file
written by the seed script is still present. Counts do not go below zero.

Usage:
    python3 utils/remove_ladder_users.py
    python3 utils/remove_ladder_users.py --data-dir apiv2/.local-data
"""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from ladder_seed_lib import (  # noqa: E402
    DEFAULT_DATA_DIR,
    VIEWER_MEDAL_PREFIX,
    history_dir,
    is_seed_fact,
    is_seed_user_id,
    periods_dir,
    read_json,
    user_path,
    users_dir,
    viewer_marker_path,
    write_json,
)


def main() -> None:
    parser = argparse.ArgumentParser(description="Remove local ladder seed users and their finishes.")
    parser.add_argument("--data-dir", type=Path, default=DEFAULT_DATA_DIR, help="local API DATA_DIR")
    parser.add_argument("--viewer-id", default="test-admin", help="user id the seed script updated in place")
    parser.add_argument("--dry-run", action="store_true", help="print what would be removed and write nothing")
    args = parser.parse_args()
    data_dir = args.data_dir.resolve()

    removed_users = remove_seed_users(data_dir, args.dry_run)
    removed_history = remove_seed_history(data_dir, args.dry_run)
    period_notes = clean_periods(data_dir, args.viewer_id, args.dry_run)
    viewer_note = clean_viewer(data_dir, args.viewer_id, args.dry_run)

    print(f"Seed users removed: {removed_users}")
    print(f"Seed history files removed: {removed_history}")
    for note in period_notes:
        print(note)
    print(viewer_note)
    if args.dry_run:
        print("Dry run. No files were changed.")
    else:
        print(f"Cleaned {data_dir}")


def remove_seed_users(data_dir: Path, dry_run: bool) -> int:
    folder = users_dir(data_dir)
    if not folder.is_dir():
        return 0
    count = 0
    for path in sorted(folder.glob("*.json")):
        user_id = path.stem
        if not is_seed_user_id(user_id):
            continue
        count += 1
        if not dry_run:
            path.unlink()
    return count


def remove_seed_history(data_dir: Path, dry_run: bool) -> int:
    folder = history_dir(data_dir)
    if not folder.is_dir():
        return 0
    count = 0
    for path in sorted(folder.glob("*.json")):
        if not is_seed_user_id(path.stem):
            continue
        count += 1
        if not dry_run:
            path.unlink()
    return count


def clean_periods(data_dir: Path, viewer_id: str, dry_run: bool) -> list[str]:
    folder = periods_dir(data_dir)
    if not folder.is_dir():
        return ["No period files."]
    notes = []
    for path in sorted(folder.glob("*.json")):
        document = read_json(path)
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
        document["facts"] = kept_facts
        document["results"] = kept_results
        empty = not kept_facts and not kept_results
        if empty:
            notes.append(f"Delete empty period {path.name}")
            if not dry_run:
                path.unlink()
        else:
            notes.append(f"{path.name}: removed {removed} finishes, {dropped_results} results")
            if not dry_run:
                write_json(path, document)
        if not viewer_still_present and removed:
            clean_viewer_history(data_dir, viewer_id, document.get("periodKey"), dry_run)
    if not notes:
        notes.append("No seed finishes found in period files.")
    return notes


def clean_viewer_history(data_dir: Path, viewer_id: str, period_key: object, dry_run: bool) -> None:
    if not isinstance(period_key, str) or not period_key:
        return
    path = history_dir(data_dir) / f"{viewer_id}.json"
    if not path.exists():
        return
    document = read_json(path)
    rows = document.get("rows")
    if not isinstance(rows, list):
        return
    kept = [row for row in rows if not (isinstance(row, dict) and row.get("periodKey") == period_key)]
    if len(kept) == len(rows):
        return
    if not kept:
        if not dry_run:
            path.unlink()
        return
    document["rows"] = kept
    if not dry_run:
        write_json(path, document)


def clean_viewer(data_dir: Path, viewer_id: str, dry_run: bool) -> str:
    path = user_path(data_dir, viewer_id)
    marker = viewer_marker_path(data_dir)
    if not path.exists():
        if marker.exists() and not dry_run:
            marker.unlink()
        return f"Viewer file {path.name} is absent. Nothing to strip."
    data = read_json(path)
    inventory = data.get("inventory")
    if not isinstance(inventory, dict):
        if marker.exists() and not dry_run:
            marker.unlink()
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
    subtract = marker.exists()
    if subtract:
        marker_data = read_json(marker)
        coins = marker_data.get("coins") if isinstance(marker_data, dict) else None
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
        data["inventory"] = inventory
        write_json(path, data)
        if marker.exists():
            marker.unlink()
    if changed:
        return f"Viewer {viewer_id}: removed {removed_medals} seed medals, {coins_note}."
    return f"Viewer {viewer_id}: no seed medals or coin marker."


if __name__ == "__main__":
    main()
