#!/bin/bash
# Builds the app and packages it as dist/Azmoon-<version>.dmg (drag to Applications).
set -euo pipefail
cd "$(dirname "$0")"
./build.sh
VER=$(/usr/libexec/PlistBuddy -c "Print CFBundleShortVersionString" build/Azmoon.app/Contents/Info.plist)
STAGE=build/dmg
rm -rf "$STAGE"; mkdir -p "$STAGE" dist
cp -R build/Azmoon.app "$STAGE/"
ln -s /Applications "$STAGE/Applications"
rm -f "dist/Azmoon-$VER.dmg"
hdiutil create -volname "Azmoon" -srcfolder "$STAGE" -ov -format UDZO "dist/Azmoon-$VER.dmg" >/dev/null
rm -rf "$STAGE"
echo "Built dist/Azmoon-$VER.dmg"
