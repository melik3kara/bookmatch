#!/bin/bash
# Mac'te çalıştır: mac/derle.sh → mac/cikti/Kitapligim.dmg
set -euo pipefail
cd "$(dirname "$0")"; rm -rf cikti; A=cikti/dmg/Kitaplığım.app; mkdir -p "$A/Contents/MacOS" "$A/Contents/Resources" cikti/ikon.iconset
for m in arm64 x86_64; do swiftc -O -target $m-apple-macos13.0 main.swift -o cikti/$m; done
lipo -create cikti/arm64 cikti/x86_64 -output "$A/Contents/MacOS/Kitapligim"
for s in 16 32 128 256 512; do sips -z $s $s ikon.png --out cikti/ikon.iconset/icon_${s}x$s.png >/dev/null; sips -z $((s*2)) $((s*2)) ikon.png --out cikti/ikon.iconset/icon_${s}x$s@2x.png >/dev/null; done
iconutil -c icns cikti/ikon.iconset -o "$A/Contents/Resources/ikon.icns"
cp Info.plist "$A/Contents/Info.plist"; plutil -lint "$A/Contents/Info.plist"
codesign --force --sign - "$A"; codesign --verify --strict "$A"
ln -s /Applications cikti/dmg/Applications
hdiutil create -volname "Kitaplığım" -srcfolder cikti/dmg -format UDZO -ov cikti/Kitapligim.dmg >/dev/null
ls -la cikti/Kitapligim.dmg
