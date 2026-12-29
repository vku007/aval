"""S3 and Cognito access for the cloud ladder seed.

The live API reads the same JSON documents as the local store, from
`s3://data-1-088455116440/json/`. Period writes use the object ETag so a
finish that lands during the seed is not overwritten. These helpers call
the AWS CLI. They do not create Cognito accounts.
"""

from __future__ import annotations

import json
import subprocess
import tempfile
from pathlib import Path
from urllib.parse import quote

BUCKET = "data-1-088455116440"
REGION = "eu-north-1"
JSON_PREFIX = "json/"
USER_POOL_ID = "eu-north-1_OxGtXG08i"
VIEWER_MARKER_KEY = f"{JSON_PREFIX}ladders/ladder-seed-viewer.json"
RETRY_LIMIT = 5


class PreconditionFailed(Exception):
    """The object changed between the read and the write."""


def user_key(user_id: str) -> str:
    return f"{JSON_PREFIX}users/{quote(user_id, safe='')}.json"


def period_key(period_key_value: str) -> str:
    return f"{JSON_PREFIX}ladders/periods/{quote(period_key_value, safe='')}.json"


def history_key(player_id: str) -> str:
    return f"{JSON_PREFIX}ladders/history/{quote(player_id, safe='')}.json"


def s3_uri(key: str) -> str:
    return f"s3://{BUCKET}/{key}"


def lookup_cognito_user(*, email: str | None = None, user_id: str | None = None) -> dict:
    if user_id:
        data = _aws_json(
            "cognito-idp",
            "admin-get-user",
            "--user-pool-id",
            USER_POOL_ID,
            "--username",
            user_id,
        )
        attrs = {item["Name"]: item["Value"] for item in data.get("UserAttributes", [])}
        username = data.get("Username") or user_id
    elif email:
        data = _aws_json(
            "cognito-idp",
            "list-users",
            "--user-pool-id",
            USER_POOL_ID,
            "--filter",
            f'email = "{email}"',
        )
        users = data.get("Users") or []
        if not users:
            raise SystemExit(f"No Cognito user with email {email}")
        if len(users) > 1:
            raise SystemExit(f"More than one Cognito user with email {email}")
        attrs = {item["Name"]: item["Value"] for item in users[0].get("Attributes", [])}
        username = users[0].get("Username") or attrs.get("sub")
    else:
        raise SystemExit("viewer email or viewer id is required")

    sub = attrs.get("sub") or username
    if not sub:
        raise SystemExit("Cognito user has no sub")
    display = attrs.get("custom:display_name") or attrs.get("email") or sub
    return {
        "username": username,
        "sub": sub,
        "email": attrs.get("email") or "",
        "name": display,
    }


def get_json(key: str) -> tuple[dict | None, str | None]:
    with tempfile.TemporaryDirectory() as folder:
        body_path = Path(folder) / "object.json"
        result = subprocess.run(
            [
                "aws",
                "s3api",
                "get-object",
                "--bucket",
                BUCKET,
                "--key",
                key,
                "--region",
                REGION,
                str(body_path),
            ],
            capture_output=True,
            text=True,
        )
        if result.returncode != 0:
            err = (result.stderr or result.stdout or "").strip()
            if "NoSuchKey" in err or "Not Found" in err or "404" in err:
                return None, None
            raise SystemExit(f"S3 get failed for {s3_uri(key)}: {err}")
        meta = json.loads(result.stdout or "{}")
        data = json.loads(body_path.read_text(encoding="utf-8"))
        etag = meta.get("ETag")
        return data, etag


def put_json(key: str, data: object, etag: str | None) -> None:
    with tempfile.TemporaryDirectory() as folder:
        body_path = Path(folder) / "object.json"
        body_path.write_text(json.dumps(data, indent=2) + "\n", encoding="utf-8")
        command = [
            "aws",
            "s3api",
            "put-object",
            "--bucket",
            BUCKET,
            "--key",
            key,
            "--region",
            REGION,
            "--body",
            str(body_path),
            "--content-type",
            "application/json",
        ]
        if etag:
            command.extend(["--if-match", etag])
        else:
            command.extend(["--if-none-match", "*"])
        result = subprocess.run(command, capture_output=True, text=True)
        if result.returncode != 0:
            err = (result.stderr or result.stdout or "").strip()
            if "PreconditionFailed" in err or "412" in err:
                raise PreconditionFailed(key)
            # A missing object cannot satisfy If-None-Match on some retries after a race
            # that created then deleted; treat other errors as fatal.
            raise SystemExit(f"S3 put failed for {s3_uri(key)}: {err}")


def delete_key(key: str) -> None:
    result = subprocess.run(
        [
            "aws",
            "s3api",
            "delete-object",
            "--bucket",
            BUCKET,
            "--key",
            key,
            "--region",
            REGION,
        ],
        capture_output=True,
        text=True,
    )
    if result.returncode != 0:
        err = (result.stderr or result.stdout or "").strip()
        raise SystemExit(f"S3 delete failed for {s3_uri(key)}: {err}")


def list_keys(prefix: str) -> list[str]:
    keys: list[str] = []
    token = None
    while True:
        command = [
            "aws",
            "s3api",
            "list-objects-v2",
            "--bucket",
            BUCKET,
            "--prefix",
            prefix,
            "--region",
            REGION,
            "--output",
            "json",
        ]
        if token:
            command.extend(["--continuation-token", token])
        data = _run_json(command)
        for item in data.get("Contents") or []:
            key = item.get("Key")
            if isinstance(key, str):
                keys.append(key)
        if not data.get("IsTruncated"):
            break
        token = data.get("NextContinuationToken")
        if not token:
            break
    return keys


def put_json_retry(key: str, build) -> dict:
    """Read, rebuild, and put until the ETag matches. `build(current)` returns the next document."""
    last_error = None
    for _ in range(RETRY_LIMIT):
        current, etag = get_json(key)
        document = build(current)
        try:
            put_json(key, document, etag)
            return document
        except PreconditionFailed as error:
            last_error = error
    raise SystemExit(f"S3 write kept racing for {s3_uri(key)}: {last_error}")


def _aws_json(*args: str) -> dict:
    return _run_json(["aws", *args, "--region", REGION, "--output", "json"])


def _run_json(command: list[str]) -> dict:
    result = subprocess.run(command, capture_output=True, text=True)
    if result.returncode != 0:
        err = (result.stderr or result.stdout or "").strip()
        raise SystemExit(err or f"command failed: {' '.join(command)}")
    text = result.stdout.strip()
    if not text:
        return {}
    return json.loads(text)
