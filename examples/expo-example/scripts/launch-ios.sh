#!/usr/bin/env bash
# Starts the example app on an iOS simulator so it connects to `storybook dev` as a headless
# runtime. Used by the `expo-example-ios` launcher in .storybook/main.ts (`storybook tools runtime
# launch --platform ios`), and runnable by hand.
#
#   scripts/launch-ios.sh [simulator-udid]   (default: $STORYBOOK_IOS_DEVICE, else the booted one)
#
# Fast path: Metro is running (or is started here) and the dev client is installed, so the app is
# opened pointed at Metro. Slow path: the app isn't installed, so it is built with `pnpm ios`.
# A Metro on the port that serves another project (or another checkout of this one) is an error; set
# RCT_METRO_PORT to use a different port.
# When this script starts Metro it keeps running with it; the launcher stops it with Storybook.
set -euo pipefail

cd "$(dirname "$0")/.."

DEVICE="${1:-${STORYBOOK_IOS_DEVICE:-booted}}"
METRO_PORT="${RCT_METRO_PORT:-8081}"
BUNDLE_ID="com.storybook.example"
export EXPO_PUBLIC_STORYBOOK_ENABLED=true

metro_running() {
  [ "$(curl -s --max-time 2 "http://localhost:${METRO_PORT}/status" || true)" = "packager-status:running" ]
}

# The project a running Metro serves, from the header Expo adds to /status (URI-encoded).
metro_project_root() {
  curl -s --max-time 2 -o /dev/null -D - "http://localhost:${METRO_PORT}/status" |
    tr -d '\r' | sed -n 's/^x-react-native-project-root: //Ip'
}

METRO_PID=""
if metro_running; then
  METRO_ROOT="$(metro_project_root)"
  PROJECT_ROOT="$(node -p 'encodeURI(process.cwd())')"
  if [ -n "$METRO_ROOT" ] && [ "$METRO_ROOT" != "$PROJECT_ROOT" ]; then
    echo "Metro on :${METRO_PORT} serves another project (${METRO_ROOT}); set RCT_METRO_PORT to a free port" >&2
    exit 1
  fi
  echo "Metro is already running on :${METRO_PORT}"
else
  echo "Starting Metro on :${METRO_PORT}"
  npx expo start --dev-client --port "${METRO_PORT}" &
  METRO_PID=$!
  trap '[ -n "$METRO_PID" ] && kill "$METRO_PID" 2>/dev/null || true' EXIT
  for _ in $(seq 1 120); do
    metro_running && break
    kill -0 "$METRO_PID" 2>/dev/null || { echo "Metro exited" >&2; exit 1; }
    sleep 1
  done
  metro_running || { echo "Metro did not start" >&2; exit 1; }
fi

if [ "$DEVICE" != "booted" ]; then
  xcrun simctl bootstatus "$DEVICE" -b >/dev/null
fi

if xcrun simctl get_app_container "$DEVICE" "$BUNDLE_ID" >/dev/null 2>&1; then
  echo "Opening ${BUNDLE_ID} on ${DEVICE}"
  xcrun simctl openurl "$DEVICE" \
    "${BUNDLE_ID}://expo-development-client/?url=http%3A%2F%2Flocalhost%3A${METRO_PORT}"
else
  echo "${BUNDLE_ID} is not installed on ${DEVICE}; building it"
  # Expo sees that Metro is already running for this project, so it only builds, installs and opens.
  if [ "$DEVICE" = "booted" ]; then
    pnpm run ios --port "${METRO_PORT}"
  else
    pnpm run ios --port "${METRO_PORT}" --device "$DEVICE"
  fi
fi

# Keep Metro alive for the app when this script started it.
if [ -n "$METRO_PID" ]; then
  wait "$METRO_PID"
fi
