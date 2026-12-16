#!/usr/bin/env bash
# Packages a built companion binary as a .deb.
# Usage: build-deb.sh <path-to-linux-binary> <output.deb>
set -euo pipefail
BIN="$1"
OUT="$2"
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
VERSION="$(grep -m1 '^version' "$HERE/../Cargo.toml" | sed -E 's/version = "(.*)"/\1/')"

WORK="$(mktemp -d -p /tmp)"
trap 'rm -rf "$WORK"' EXIT
ROOT="$WORK/modplatform-companion"
mkdir -p "$ROOT/DEBIAN" "$ROOT/usr/bin" "$ROOT/usr/share/applications"
chmod 755 "$ROOT" "$ROOT/DEBIAN"

cp "$BIN" "$ROOT/usr/bin/modplatform-companion"
chmod 755 "$ROOT/usr/bin/modplatform-companion"
cp "$HERE/debian/modplatform-companion.desktop" "$ROOT/usr/share/applications/"

SIZE_KB="$(du -sk "$ROOT/usr" | cut -f1)"
sed -e "s/__VERSION__/$VERSION/" -e "s/__SIZE_KB__/$SIZE_KB/" \
  "$HERE/debian/control.template" > "$ROOT/DEBIAN/control"

dpkg-deb --root-owner-group --build "$ROOT" "$OUT"
