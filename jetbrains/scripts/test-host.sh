#!/usr/bin/env bash
# Compiles and runs the plugin's JUnit tests for the IDE-independent host
# classes (the loopback viewer server, session storage and format table) with a
# plain JDK, so CI can check them without downloading an IDE SDK. The Gradle
# `test` task, which also runs the tests that need IDE classes, remains the
# full check on a machine with a local IDE.
set -euo pipefail
cd "$(dirname "$0")/.."
out="${TMPDIR:-/tmp}/jetbrains-host-tests"
rm -rf "$out" && mkdir -p "$out/classes" "$out/lib"
# JUnit 4 from JUNIT_CLASSPATH, the distribution's junit4 package, or Maven Central.
if [ -n "${JUNIT_CLASSPATH:-}" ]; then
  cp="$JUNIT_CLASSPATH"
elif [ -f /usr/share/java/junit4.jar ]; then
  cp=$(printf '%s:' /usr/share/java/junit4.jar /usr/share/java/hamcrest*.jar)
else
  fetch() {
    curl -fsSL --retry 3 -o "$out/lib/$2" "https://repo1.maven.org/maven2/$1"
  }
  fetch junit/junit/4.13.2/junit-4.13.2.jar junit.jar
  fetch org/hamcrest/hamcrest-core/1.3/hamcrest-core-1.3.jar hamcrest.jar
  cp="$out/lib/junit.jar:$out/lib/hamcrest.jar"
fi
# Classes that do not import the IDE platform, and the tests that use only them.
mapfile -t sources < <(grep -L 'com\.intellij\.' src/main/java/de/kleinicke/*/*.java)
mapfile -t platform < <(grep -l 'com\.intellij\.' src/main/java/de/kleinicke/*/*.java | xargs -r -n1 basename | sed 's/\.java$//')
ide="com\.intellij\.|com\.google\.gson"
for name in "${platform[@]}"; do ide="$ide|\\b$name\\b"; done
mapfile -t testSources < <(grep -L -E "$ide" src/test/java/de/kleinicke/*/*.java)
javac -encoding UTF-8 --release 21 -d "$out/classes" -cp "$cp" "${sources[@]}" "${testSources[@]}"
cp -R src/main/resources/. "$out/classes/"
mapfile -t tests < <(printf '%s\n' "${testSources[@]}" | grep 'Test\.java$' | sed 's#^src/test/java/##; s#\.java$##; s#/#.#g')
echo "Running ${tests[*]}"
java -Dfile.encoding=UTF-8 -Dsun.jnu.encoding=UTF-8 -cp "$out/classes:$cp" org.junit.runner.JUnitCore "${tests[@]}"
