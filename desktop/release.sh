#!/bin/sh
# Builds a release version of the app and the file that tells installed copies about it.
# Usage: ./release.sh BUILD_NUMBER [electron-builder options]
set -eu
cd "$(dirname "$0")"
build=$1
shift
version=$(node -p "require('./package.json').version.split('.').slice(0, 2).join('.')").$build
out=${OUT:-dist}
npx electron-builder --mac dmg zip --arm64 --publish never \
  -c.extraMetadata.version="$version" -c.extraMetadata.releaseBuild=true \
  -c.directories.output="$out" -c.artifactName='WriteX-${version}-${arch}.${ext}' "$@"
zip=WriteX-$version-arm64.zip
sum=$(shasum -a 256 "$out/$zip" | cut -d ' ' -f 1)
# A full address keeps the file and its checksum from the same release.
base=${DOWNLOADS:-https://github.com/adi-panda/write-only-for-x/releases/download}/v$version
printf '{"version":"%s","files":{"arm64":{"url":"%s","sha256":"%s"}}}\n' "$version" "$base/$zip" "$sum" > "$out/latest.json"
echo "$version" > "$out/version.txt"
