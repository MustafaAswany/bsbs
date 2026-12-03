#!/usr/bin/env bash
# Assembles the web app (the iPhone / "add to home screen" version) into $1 from the same game files the
# Android app ships. $2 is a version label that renews the offline copy on phones.
set -euo pipefail
out="$1"; ver="${2:-dev}"
here="$(cd "$(dirname "$0")" && pwd)"; assets="$here/../app/src/main/assets"
rm -rf "$out"; mkdir -p "$out/fonts" "$out/icons"
cp "$here/index.html" "$here/manifest.webmanifest" "$out/"
cp "$assets/cats.js" "$out/"
cp "$assets"/fonts/*.woff2 "$out/fonts/"
cp "$here"/icons/*.png "$out/icons/"
sed "s/__VERSION__/$ver/" "$here/sw.js" > "$out/sw.js"
touch "$out/.nojekyll"
