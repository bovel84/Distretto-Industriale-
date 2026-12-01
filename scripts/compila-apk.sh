#!/usr/bin/env bash
set -euo pipefail
umask 077

root=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
cd "$root"
sdk=${ANDROID_SDK_ROOT:-${ANDROID_HOME:-}}
if [[ -z "$sdk" ]]; then
    echo 'Imposta ANDROID_SDK_ROOT sul percorso dell’SDK Android.' >&2
    exit 1
fi
build_tools="$sdk/build-tools/${DISTRETTO_BUILD_TOOLS:-36.0.0}"
android_jar="$sdk/platforms/${DISTRETTO_ANDROID_PLATFORM:-android-36}/android.jar"
profilo=edizione
if [[ ${DISTRETTO_ANTEPRIMA:-0} == 1 ]]; then profilo=anteprima; fi
key_dir=${DISTRETTO_KEY_DIR:-"${XDG_DATA_HOME:-$HOME/.local/share}/distretto-industriale/chiavi-$profilo"}
key_file="$key_dir/distretto-edizione.p12"
password_file="$key_dir/password.txt"
versione=$(sed -n 's/.*android:versionName="\([^"]*\)".*/\1/p' app/AndroidManifest.xml)
test -n "$versione"
nome_apk="Distretto-Industriale-$versione.apk"
if [[ $profilo == anteprima ]]; then nome_apk="Distretto-Industriale-$versione-anteprima.apk"; fi
apk="$root/out/$nome_apk"

mkdir -p "$key_dir" "$root/out" "$root/build"
chmod 700 "$key_dir"
if [[ ! -e "$key_file" && ! -e "$password_file" ]]; then
    if [[ $profilo == edizione ]]; then
        echo "Per aggiornare l'edizione installata, imposta DISTRETTO_KEY_DIR sulla chiave originale. Per un APK affiancabile usa DISTRETTO_ANTEPRIMA=1." >&2
        exit 1
    fi
    openssl rand -hex 24 > "$password_file"
    keytool -genkeypair -keystore "$key_file" -storepass:file "$password_file" -alias distretto         -keyalg RSA -keysize 3072 -validity 10000 -dname 'CN=Distretto Industriale Edizione' -noprompt
fi
test -s "$key_file"
test -s "$password_file"

tmp=$(mktemp -d "$root/build/compilazione.XXXXXX")
trap 'rm -rf "$tmp"' EXIT
mkdir -p "$tmp/classes" "$tmp/dex"
"$build_tools/aapt2" compile --dir app/res -o "$tmp/resources.zip"
manifest=app/AndroidManifest.xml
if [[ $profilo == anteprima ]]; then
    manifest="$tmp/AndroidManifest.xml"
    sed -e 's/package="it.distrettoindustriale.edizione"/package="it.distrettoindustriale.anteprima"/' \
        -e 's/android:label="Distretto Industriale"/android:label="Distretto Industriale Anteprima"/' app/AndroidManifest.xml > "$manifest"
fi
"$build_tools/aapt2" link -I "$android_jar" --manifest "$manifest" -A app/assets -o "$tmp/base.apk" "$tmp/resources.zip"
source=app/java/it/distrettoindustriale/edizione/MainActivity.java
if [[ -n "${DISTRETTO_ECJ:-}" ]]; then
    java -jar "$DISTRETTO_ECJ" -source 1.8 -target 1.8 -proc:none -nowarn -classpath "$android_jar" -d "$tmp/classes" "$source"
else
    javac --release 8 -cp "$android_jar" -d "$tmp/classes" "$source"
fi
(cd "$tmp/classes" && zip -qr "$tmp/classes.jar" .)
"$build_tools/d8" --lib "$android_jar" --min-api 26 --output "$tmp/dex" "$tmp/classes.jar"
zip -q -j "$tmp/base.apk" "$tmp/dex/classes.dex"
"$build_tools/zipalign" -f 4 "$tmp/base.apk" "$tmp/aligned.apk"
"$build_tools/apksigner" sign --ks "$key_file" --ks-pass "file:$password_file" --v4-signing-enabled false     --out "$tmp/$nome_apk" "$tmp/aligned.apk"
"$build_tools/apksigner" verify --verbose "$tmp/$nome_apk"
"$build_tools/zipalign" -c 4 "$tmp/$nome_apk"
mv "$tmp/$nome_apk" "$apk"
chmod 644 "$apk"
printf '%s\n' "$apk"
