#!/usr/bin/env bash
# Compiles and runs the plugin's JUnit tests for the IDE-independent host
# classes (the loopback viewer server, session storage and format table) with a
# plain JDK, so CI can check them without downloading an IDE SDK. The Gradle
# `test` task, which also runs the tests that need IDE classes, remains the
# full check on a machine with a local IDE.
set -euo pipefail
cd "$(dirname "$0")/.."
out=$(mktemp -d "${TMPDIR:-/tmp}/jetbrains-host-tests.XXXXXXXX")
trap 'rm -rf "$out"' EXIT
mkdir -p "$out/classes" "$out/lib"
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
# Use globs and arrays available in the Bash that ships with macOS.
sources=()
ide='com\.intellij\.|com\.google\.gson'
for file in src/main/java/de/kleinicke/*/*.java; do
  if grep -q 'com\.intellij\.' "$file"; then
    name="${file##*/}"
    ide="$ide|(^|[^[:alnum:]_])${name%.java}([^[:alnum:]_]|$)"
  else
    sources+=("$file")
  fi
done
tests=()
for file in src/test/java/de/kleinicke/*/*.java; do
  if grep -Eq "$ide" "$file"; then continue; fi
  sources+=("$file")
  if [[ "$file" == *Test.java ]]; then
    name="${file#src/test/java/}"
    name="${name%.java}"
    tests+=("${name//\//.}")
  fi
done
javac -encoding UTF-8 --release 21 -d "$out/classes" -cp "$cp" "${sources[@]}"
cp -R src/main/resources/. "$out/classes/"
echo "Running ${tests[*]}"
java -Dfile.encoding=UTF-8 -Dsun.jnu.encoding=UTF-8 -cp "$out/classes:$cp" org.junit.runner.JUnitCore "${tests[@]}"
