#!/bin/sh
set -eu
: "${XP_DIST:?Set XP_DIST to an unpacked XP 8 SDK directory}"
set -- "$XP_DIST"/system/*/script-impl-*.jar
test -f "$1" || { echo "XP script-impl jar not found" >&2; exit 1; }
mkdir -p build/engine-home
"$XP_DIST/jdk/bin/java" -Duser.home="$PWD/build/engine-home" \
    -cp "$1:$XP_DIST/mods/*" test/Engines.java
