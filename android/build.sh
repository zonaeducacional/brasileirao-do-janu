#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."
sdk="${ANDROID_HOME:-$HOME/Android/Sdk}"
tools="$sdk/build-tools/35.0.0"
platform="$sdk/platforms/android-36/android.jar"
mkdir -p build/classes build/dex dist

"$tools/aapt2" compile --dir android/res -o build/compiled-resources.zip
"$tools/aapt2" link -I "$platform" --manifest android/AndroidManifest.xml \
    -A web -o build/resources.apk build/compiled-resources.zip
javac --release 8 -classpath "$platform" -d build/classes android/GameActivity.java
"$tools/d8" --min-api 23 --lib "$platform" --output build/dex \
    build/classes/br/sergio/brasileiraodebanco/GameActivity.class
cp build/resources.apk build/unsigned.apk
(cd build/dex && zip -q ../unsigned.apk classes.dex)
"$tools/zipalign" -f 4 build/unsigned.apk build/aligned.apk

key="build/preview.keystore"
if [[ ! -f "$key" ]]; then
    keytool -genkeypair -keystore "$key" -alias preview -storepass android -keypass android \
        -dname "CN=Brasileirao de Banco Preview" -keyalg RSA -validity 3650
fi
"$tools/apksigner" sign --ks "$key" --ks-pass pass:android --ks-key-alias preview \
    --out dist/brasileirao-ddo-janu.apk build/aligned.apk
"$tools/apksigner" verify dist/brasileirao-ddo-janu.apk
(cd web && zip -q -FS ../dist/brasileirao-ddo-janu-computador.zip index.html style.css league.js game.js ba-vi.gif audio/*.mp3)
python3 scripts/standalone.py
