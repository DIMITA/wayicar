#!/bin/sh
# Captures then compares. Usage: run.sh <test file prefix> [screen prefix ...]
set -e
cd "$(dirname "$0")/../../mobile"
suite=$1; shift
flutter test "test/pixel_perfect/${suite}_test.dart" 2>&1 | grep -vE 'Swift Package|firebase_messaging|become an error|^[0-9:]+ \+[0-9]+: [^A]' || true
node ../scripts/pixel-diff/diff.mjs "$@"
