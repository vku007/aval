"""Shared paths and clocks for the local ladder seed.

The local API (`npm run dev` in apiv2) reads JSON under DATA_DIR.
Boards are folded from period files, not from a scan of user documents.
Coins and medals live on the user file and do not move a board.
"""

from __future__ import annotations

import json
from datetime import datetime, timedelta, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DEFAULT_DATA_DIR = ROOT / "apiv2" / ".local-data"
JSON_PREFIX = "json"

USER_ID_PREFIX = "ladder-seed-"
FACT_ID_PREFIX = "ladder-seed-"
VIEWER_MEDAL_PREFIX = "medal-ladder-seed-"
VIEWER_MARKER = "ladder-seed-viewer.json"
DEFINITION_ID = "chapter-i"

# Added once to the local viewer (test-admin) so Inventory is not empty.
VIEWER_COINS = {"gold": 3, "silver": 11, "copper": 2}

ITEM_KEYS = (
    "stones",
    "scissors",
    "papers",
    "NA_effect_stone",
    "NA_effect_scissors",
    "NA_effect_papers",
    "NT_effect",
)

FIRST_NAMES = (
    "Ada", "Milo", "Nora", "Hugo", "Lina", "Otto", "Vera", "Ivan", "Thea", "Jonas",
    "Esme", "Karl", "Freya", "Nils", "Ida", "Ruben", "Sigrid", "Leif", "Maja", "Erik",
)
LAST_NAMES = (
    "Shore", "Venn", "Hale", "Crowe", "Berg", "Quinn", "Dal", "Frost", "Keller", "Marin",
)


def check_clocks() -> None:
    """The same instants Period.ts locks. Fail before any file is written."""
    noon = _utc(2026, 12, 13, 12)
    day = period_at(noon, "day")
    week = period_at(noon, "week")
    season = period_at(noon, "season")
    if day["periodKey"] != "2026-12-13" or day["endAt"] != _utc(2026, 12, 14):
        raise SystemExit("day clock does not match 13 Dec 2026")
    if week["periodKey"] != "2026-W50" or week["endAt"] != _utc(2026, 12, 14):
        raise SystemExit("week clock does not match 2026-W50")
    if season["periodKey"] != "2026-Q4" or season["endAt"] != _utc(2027, 1, 1):
        raise SystemExit("season clock does not match 2026-Q4")

    new_year = _utc(2027, 1, 1, 12)
    if period_at(new_year, "week")["periodKey"] != "2026-W53":
        raise SystemExit("1 Jan 2027 must stay in week 2026-W53")
    if period_at(new_year, "season")["periodKey"] != "2027-Q1":
        raise SystemExit("1 Jan 2027 must be season 2027-Q1")

    end_2020 = _utc(2020, 12, 31, 12)
    if period_at(end_2020, "week")["periodKey"] != "2020-W53":
        raise SystemExit("31 Dec 2020 must be week 2020-W53")
    if period_at(_utc(2026, 10, 1, 12), "season")["periodKey"] != "2026-Q4":
        raise SystemExit("1 Oct 2026 must be season 2026-Q4")


def period_at(now_ms: int, clock: str) -> dict:
    dt = datetime.fromtimestamp(now_ms / 1000, tz=timezone.utc)
    if clock == "day":
        start = datetime(dt.year, dt.month, dt.day, tzinfo=timezone.utc)
        end = start + timedelta(days=1)
        return {"clock": "day", "periodKey": start.strftime("%Y-%m-%d"), "startAt": _ms(start), "endAt": _ms(end)}
    if clock == "week":
        iso = dt.isocalendar()
        start = datetime(dt.year, dt.month, dt.day, tzinfo=timezone.utc) - timedelta(days=dt.weekday())
        end = start + timedelta(days=7)
        return {
            "clock": "week",
            "periodKey": f"{iso.year}-W{iso.week:02d}",
            "startAt": _ms(start),
            "endAt": _ms(end),
        }
    if clock == "season":
        quarter = (dt.month - 1) // 3 + 1
        start_month = (quarter - 1) * 3 + 1
        start = datetime(dt.year, start_month, 1, tzinfo=timezone.utc)
        if start_month == 10:
            end = datetime(dt.year + 1, 1, 1, tzinfo=timezone.utc)
        else:
            end = datetime(dt.year, start_month + 3, 1, tzinfo=timezone.utc)
        return {
            "clock": "season",
            "periodKey": f"{dt.year}-Q{quarter}",
            "startAt": _ms(start),
            "endAt": _ms(end),
        }
    raise SystemExit(f"unknown clock: {clock}")


def data_root(data_dir: Path) -> Path:
    return data_dir / JSON_PREFIX


def users_dir(data_dir: Path) -> Path:
    return data_root(data_dir) / "users"


def periods_dir(data_dir: Path) -> Path:
    return data_root(data_dir) / "ladders" / "periods"


def history_dir(data_dir: Path) -> Path:
    return data_root(data_dir) / "ladders" / "history"


def viewer_marker_path(data_dir: Path) -> Path:
    return data_dir / VIEWER_MARKER


def user_path(data_dir: Path, user_id: str) -> Path:
    return users_dir(data_dir) / f"{user_id}.json"


def zero_items() -> dict:
    return {key: 0 for key in ITEM_KEYS}


def write_json(path: Path, data: object) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, indent=2) + "\n", encoding="utf-8")


def read_json(path: Path) -> dict:
    return json.loads(path.read_text(encoding="utf-8"))


def is_seed_user_id(user_id: str) -> bool:
    if not user_id.startswith(USER_ID_PREFIX):
        return False
    suffix = user_id[len(USER_ID_PREFIX):]
    return suffix.isdigit() and len(suffix) >= 1


def is_seed_fact(fact: object) -> bool:
    if not isinstance(fact, dict):
        return False
    instance_id = fact.get("instanceId")
    return isinstance(instance_id, str) and instance_id.startswith(FACT_ID_PREFIX)


def player_name(index: int) -> str:
    """index is 1-based. Neighbors on the board do not share a surname."""
    slot = index - 1
    first = FIRST_NAMES[slot % len(FIRST_NAMES)]
    last = LAST_NAMES[(slot + slot // len(FIRST_NAMES)) % len(LAST_NAMES)]
    name = f"{first} {last}"
    if index <= len(FIRST_NAMES) * len(LAST_NAMES):
        return name
    return f"{name} {index}"


def _utc(year: int, month: int, day: int, hour: int = 0) -> int:
    return _ms(datetime(year, month, day, hour, tzinfo=timezone.utc))


def _ms(dt: datetime) -> int:
    return int(dt.timestamp()) * 1000
