#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
out="$PWD/dist"
staging=$(mktemp -d "${TMPDIR:-/tmp}/pace-package.XXXXXX")
trap 'rm -rf "$staging"' EXIT
app="$staging/Pace.app"
arch=$(uname -m)
mkdir -p "$app/Contents/MacOS" "$app/Contents/Resources" "$staging/Pace.iconset" "$out"

(
  cd ../apps/web
  if [[ ! -x node_modules/.bin/vite ]]; then pnpm install --frozen-lockfile; fi
  pnpm exec tsc -b
  pnpm exec vite build --mode desktop --outDir "$app/Contents/Resources/web"
)
cp Info.plist "$app/Contents/"
swiftc -swift-version 6 -O -target "$arch-apple-macos13.3" main.swift -o "$app/Contents/MacOS/Pace"
swift icon.swift "$staging/Pace.iconset"
iconutil -c icns "$staging/Pace.iconset" -o "$app/Contents/Resources/Pace.icns"
codesign --force --sign - "$app"
codesign --verify --strict "$app"
mkdir "$staging/volume"
ditto "$app" "$staging/volume/Pace.app"
ln -s /Applications "$staging/volume/Applications"
hdiutil create -quiet -volname Pace -format UDZO -srcfolder "$staging/volume" "$staging/Pace.dmg"
# Replace only our completed build outputs so a failed build preserves the previous copy.
rm -rf "$out/Pace.app"
ditto "$app" "$out/Pace.app"
mv -f "$staging/Pace.dmg" "$out/Pace-macOS-$arch.dmg"
echo "$out/Pace-macOS-$arch.dmg"
