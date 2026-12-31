#!/bin/sh
# Makes site/assets/spider/spider3d.js and copies the Draco decoder. Needs Node.
# Only when tools/spider3d.src.js or the version of three.js changes.
set -e
cd "$(dirname "$0")"
npm install --no-save --no-package-lock three@0.188.0 esbuild
npx esbuild spider3d.src.js --bundle --minify --format=esm --legal-comments=eof --outfile=../site/assets/spider/spider3d.js
mkdir -p ../site/assets/vendor/draco
cp node_modules/three/examples/jsm/libs/draco/gltf/draco_wasm_wrapper.js node_modules/three/examples/jsm/libs/draco/gltf/draco_decoder.wasm ../site/assets/vendor/draco/
rm -rf node_modules
