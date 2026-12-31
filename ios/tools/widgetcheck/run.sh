#!/bin/bash
# bash ios/tools/widgetcheck/run.sh <folder for the pictures>   (a Mac with Xcode and XcodeGen)
# The widget's own code, copied, with one change: logos are kept in this app's folder, since it has no shared space.
set -eo pipefail
OUT=$(cd "$1" && pwd); REPO=$(cd "$(dirname "$0")/../../.." && pwd); W=$(mktemp -d)
cp "$REPO"/ios/tools/widgetcheck/{Host.swift,project.yml} "$W"; mkdir "$W/src"
cp -R "$REPO"/ios/SlateLive "$REPO"/ios/Shared "$REPO"/ios/Common "$W/src/"
sed -i '' 's/FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: group)/FileManager.default.urls(for: .documentDirectory, in: .userDomainMask).first/' "$W/src/Shared/SlateGameAttributes.swift"
cd "$W"; echo "$(date +%T) building"; xcodegen generate -q
xcodebuild -project WidgetCheck.xcodeproj -scheme WidgetCheck -destination 'generic/platform=iOS Simulator' -derivedDataPath dd build > build.log 2>&1 \
  || { grep -E "error:" -A4 build.log | head -60; exit 1; }
ID=$(xcrun simctl create widgetcheck "iPhone 17 Pro")   # on the newest iOS
echo "$(date +%T) starting the simulator"
trap 'xcrun simctl delete "$ID"' EXIT
xcrun simctl boot "$ID"; xcrun simctl bootstatus "$ID" -b > /dev/null
xcrun simctl install "$ID" dd/Build/Products/Debug-iphonesimulator/WidgetCheck.app
for P in 0 1 2 3 4 5 6 7; do
  rm -f /tmp/widgetcheck-ready
  xcrun simctl launch --terminate-running-process "$ID" com.djvillhard.widgetcheck.WidgetCheck -page $P > /dev/null
  for _ in $(seq 40); do [ -e /tmp/widgetcheck-ready ] && break; sleep 0.5; done   # Host.swift says when it's drawn
  xcrun simctl io "$ID" screenshot "$OUT/widget-$P.png" > /dev/null; echo "$(date +%T) page $P"
done
