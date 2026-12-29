#!/bin/bash
# Builds the desktop tools on this Mac: web part (Vite) + small Swift shell → "mac/Su Araçları.app"
set -euo pipefail
cd "$(dirname "$0")/.."
npx vite build -c vite.mac.config.ts --logLevel warn
npx vite build --base / --outDir mac/build/defter --emptyOutDir --logLevel error
APP="mac/SU'rreal.app"; rm -rf "$APP"; mkdir -p "$APP/Contents/MacOS" "$APP/Contents/Resources" mac/build/icon.iconset
cp -R mac/build/web "$APP/Contents/Resources/web"; cp -cR mac/build/defter "$APP/Contents/Resources/defter"
for s in 16 32 128 256 512; do sips -z $s $s public/icon-512.png --out mac/build/icon.iconset/icon_${s}x${s}.png >/dev/null; done
iconutil -c icns mac/build/icon.iconset -o "$APP/Contents/Resources/icon.icns"
cat > "$APP/Contents/Info.plist" <<P
<?xml version="1.0" encoding="UTF-8"?><!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict><key>CFBundleIdentifier</key><string>app.surreal.journal.araclar</string><key>CFBundleName</key><string>SU'rreal</string><key>CFBundleExecutable</key><string>SuAraclari</string><key>CFBundleIconFile</key><string>icon</string><key>CFBundlePackageType</key><string>APPL</string><key>CFBundleShortVersionString</key><string>1.0</string><key>CFBundleVersion</key><string>1</string><key>LSMinimumSystemVersion</key><string>14.0</string><key>NSHighResolutionCapable</key><true/><key>NSMicrophoneUsageDescription</key><string>Yalnız sen mikrofon ya da ses kaydı düğmesine basınca dinler. Kaydettiğin ses, sen saklarsan dosyalarına konur.</string><key>NSSpeechRecognitionUsageDescription</key><string>Söylediklerin yazıya çevrilir.</string><key>NSDesktopFolderUsageDescription</key><string>Camın arkasında masaüstü resmin görünsün diye.</string></dict></plist>
P
xcrun swiftc -O -swift-version 5 -parse-as-library -target arm64-apple-macos14.0 mac/Sources/App.swift ios/App/App/Kulak.swift -o "$APP/Contents/MacOS/SuAraclari"
codesign --force --sign - "$APP" 2>/dev/null
# --kur: puts it in Applications and an icon on the desktop
if [ "${1:-}" = "--kur" ]; then rm -rf "/Applications/SU'rreal.app"; cp -cR "$APP" "/Applications/SU'rreal.app"; ln -sfn "/Applications/SU'rreal.app" "$HOME/Desktop/SU'rreal"; fi
echo "tamam: $APP"
