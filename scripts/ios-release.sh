#!/usr/bin/env bash
# iOS App Store build for com.paicart, signed with an App Store Connect API key
# (no Xcode account sign-in / 2FA needed).
#
#   scripts/ios-release.sh archive   # build + sign Paicart.xcarchive and an .ipa locally
#   scripts/ios-release.sh upload    # send the existing archive to App Store Connect
#
# Key details live in ios/.env.asc (gitignored):
#   ASC_KEY_ID=...  ASC_ISSUER_ID=...  ASC_KEY_PATH=~/.appstoreconnect/private_keys/AuthKey_<id>.p8
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
IOS="$ROOT/ios"
OUT="$IOS/build/release"
ARCHIVE="$OUT/Paicart.xcarchive"

# shellcheck disable=SC1091
source "$IOS/.env.asc"
ASC_KEY_PATH="${ASC_KEY_PATH/#\~/$HOME}"
[ -f "$ASC_KEY_PATH" ] || { echo "API key not found: $ASC_KEY_PATH" >&2; exit 1; }

AUTH=(
  -allowProvisioningUpdates
  -authenticationKeyPath "$ASC_KEY_PATH"
  -authenticationKeyID "$ASC_KEY_ID"
  -authenticationKeyIssuerID "$ASC_ISSUER_ID"
)

export_with() { # $1 = export | upload
  local opts="$OUT/ExportOptions-$1.plist"
  cp "$IOS/ExportOptions.plist" "$opts"
  /usr/libexec/PlistBuddy -c "Set :destination $1" "$opts"
  xcodebuild -exportArchive -archivePath "$ARCHIVE" -exportPath "$OUT/$1" \
    -exportOptionsPlist "$opts" "${AUTH[@]}"
}

case "${1:-}" in
  archive)
    rm -rf "$ARCHIVE" "$OUT/export"
    mkdir -p "$OUT"
    xcodebuild -workspace "$IOS/Paicart.xcworkspace" -scheme Paicart \
      -configuration Release -destination "generic/platform=iOS" \
      -archivePath "$ARCHIVE" "${AUTH[@]}" archive
    export_with export
    echo "Archive: $ARCHIVE"
    echo "IPA:     $(ls "$OUT"/export/*.ipa)"
    ;;
  upload)
    [ -d "$ARCHIVE" ] || { echo "No archive - run '$0 archive' first." >&2; exit 1; }
    export_with upload
    echo "Uploaded to App Store Connect."
    ;;
  *)
    echo "usage: $0 archive|upload" >&2; exit 2 ;;
esac
