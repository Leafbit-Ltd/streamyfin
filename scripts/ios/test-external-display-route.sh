#!/usr/bin/env bash
# ExternalDisplayRoute is Foundation only, so it compiles and runs with swiftc alone, like the other
# standalone checks: no Xcode test target, no simulator.
set -euo pipefail
cd "$(dirname "$0")/../.."
test_dir=$(mktemp -d "${TMPDIR:-/tmp}/streamyfin-external-display-route.XXXXXX")
trap 'rm -rf "$test_dir"' EXIT
swiftc -module-cache-path "$test_dir/modules" \
  modules/mpv-player/ios/ExternalDisplayRoute.swift tests/native/ExternalDisplayRouteTests.swift \
  -o "$test_dir/test"
"$test_dir/test"
