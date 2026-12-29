#!/bin/bash
# Write site/html5Simple/resources/build.json with the current git version
# and UTC deploy time. Run from the repository root before syncing the site.

set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
OUT="$ROOT/site/html5Simple/resources/build.json"

cd "$ROOT"

VERSION="$(git rev-parse --short HEAD)"
if [ -n "$(git status --porcelain)" ]; then
  VERSION="${VERSION}+"
fi
DEPLOYED_AT="$(date -u +"%Y-%m-%dT%H:%M:%SZ")"

mkdir -p "$(dirname "$OUT")"
cat > "$OUT" <<EOF
{
  "version": "${VERSION}",
  "deployedAt": "${DEPLOYED_AT}"
}
EOF

echo "Stamped ${OUT}: ${VERSION} ${DEPLOYED_AT}"
