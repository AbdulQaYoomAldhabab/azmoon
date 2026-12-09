#!/bin/bash
# Builds Azmoon.app next to this script.
set -euo pipefail
cd "$(dirname "$0")"
APP=build/Azmoon.app
rm -rf "$APP"; mkdir -p "$APP/Contents/MacOS" "$APP/Contents/Resources"
# universal binary: Apple Silicon + Intel
for ARCH in arm64 x86_64; do
  swiftc -O -swift-version 5 -target $ARCH-apple-macos14.0 Sources/*.swift -o "build/Azmoon-$ARCH" \
    -framework AppKit -framework SwiftUI -framework QuartzCore -framework Carbon -framework ServiceManagement -framework AVFoundation
done
lipo -create build/Azmoon-arm64 build/Azmoon-x86_64 -output "$APP/Contents/MacOS/Azmoon"
rm build/Azmoon-arm64 build/Azmoon-x86_64
cp assets/azmoon.png assets/head.png "$APP/Contents/Resources/"
mkdir -p "$APP/Contents/Resources/clips" && cp assets/clips/*.png "$APP/Contents/Resources/clips/"
mkdir -p "$APP/Contents/Resources/sfx" && cp assets/sfx/*.wav "$APP/Contents/Resources/sfx/"
cp assets/AppIcon.icns "$APP/Contents/Resources/"
cat > "$APP/Contents/Info.plist" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>CFBundleIdentifier</key><string>dev.local.azmoon</string>
  <key>CFBundleName</key><string>Azmoon</string>
  <key>CFBundleDisplayName</key><string>عَظْمون</string>
  <key>CFBundleExecutable</key><string>Azmoon</string>
  <key>CFBundleIconFile</key><string>AppIcon</string>
  <key>CFBundlePackageType</key><string>APPL</string>
  <key>CFBundleShortVersionString</key><string>1.0</string>
  <key>CFBundleVersion</key><string>1</string>
  <key>LSMinimumSystemVersion</key><string>14.0</string>
  <key>LSUIElement</key><true/>
  <key>NSHighResolutionCapable</key><true/>
  <key>CFBundleDevelopmentRegion</key><string>ar</string>
</dict></plist>
PLIST
codesign --force --deep -s - "$APP"
echo "Built $APP"
