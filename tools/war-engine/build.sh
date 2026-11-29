#!/usr/bin/env bash
# rebuilds WAR TABLE's engine, data/war/tdengine.{js,wasm}, from source: bash tools/war-engine/build.sh
# needs git, cmake, ninja and an activated Emscripten SDK (emcc on the path)
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"; work="${WORK_DIR:-$here/work}"; mkdir -p "$work"; cd "$work"
if [ ! -d vanilla ]; then
  git clone https://github.com/TheAssemblyArmada/Vanilla-Conquer vanilla
  git -C vanilla checkout 9103a8e5aa9189ac222b74b5e439d0ae2c4fc39a
  git -C vanilla apply "$here/vanilla-conquer.patch"
  cp "$here/webbridge.cpp" vanilla/tiberiandawn/; cp "$here/wwkeyboard_null.cpp" vanilla/common/
fi
emcmake cmake -S vanilla -B build -G Ninja -DCMAKE_BUILD_TYPE=Release -DBUILD_VANILLARA=OFF -DBUILD_VANILLATD=OFF -DBUILD_REMASTERTD=ON -DNETWORKING=OFF
ninja -C build
cp build/tdengine.js build/tdengine.wasm "$here/../../data/war/"
