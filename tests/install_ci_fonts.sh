#!/usr/bin/env bash
# Use Ubuntu's signed archive directly, not the runner's regional mirror list.
# APT retains signature, package-hash and TLS verification. No global sources change.
set -euo pipefail
work=$(mktemp -d)
trap 'sudo rm -rf -- "$work"' EXIT
chmod 755 "$work"
mkdir -p browser-evidence
font_version='fonts-noto-cjk=1:20230817+repack1-3'
configure_archive() {
  local label=$1 endpoint=$2
  archive_label=$label
  archives="$work/archives-$label"
  mkdir -p "$work/lists-$label/partial" "$archives/partial"
  cat > "$work/ubuntu.sources" <<SOURCES
Types: deb
URIs: $endpoint
Suites: noble
Components: main
Architectures: amd64
Signed-By: /usr/share/keyrings/ubuntu-archive-keyring.gpg
SOURCES
  apt_options=(
    -o "Dir::Etc::sourcelist=$work/ubuntu.sources"
    -o 'Dir::Etc::sourceparts=-'
    -o "Dir::State::lists=$work/lists-$label"
    -o "Dir::Cache::archives=$archives"
    -o 'Acquire::Languages=none'
    -o 'Acquire::Retries=1'
    -o 'Acquire::https::Timeout=30'
    -o 'APT::Update::Error-Mode=any'
  )
  cp "$work/ubuntu.sources" "browser-evidence/font-source-$label.sources"
  cp "$work/ubuntu.sources" browser-evidence/font-source.sources
}
update_indexes() {
  sudo timeout --signal=TERM --kill-after=10s 90s apt-get "${apt_options[@]}" update
}
download_font() {
  sudo timeout --signal=TERM --kill-after=10s 150s apt-get "${apt_options[@]}" --download-only --reinstall --no-install-recommends -y install "$font_version"
}
use_snapshot() {
  # Use separate indexes and a fresh archive directory, never the partial
  # download from the primary archive. APT still validates signed metadata and the deb.
  configure_archive snapshot https://snapshot.ubuntu.com/ubuntu/20261205T000000Z
  update_indexes
}
configure_archive primary https://archive.ubuntu.com/ubuntu
if update_indexes; then
  :
else
  update_rc=$?
  printf 'primary update exit: %s\n' "$update_rc" > browser-evidence/font-update-status.txt
  if [[ "$update_rc" -ne 124 ]]; then
    exit "$update_rc"
  fi
  use_snapshot
fi
if download_font; then
  :
else
  download_rc=$?
  printf '%s download exit: %s\n' "$archive_label" "$download_rc" > browser-evidence/font-download-status.txt
  # A timeout before the package arrived is recoverable once. Keep other
  # errors fatal, including signature, package-hash and TLS validation failures.
  if [[ "$archive_label" != primary || "$download_rc" -ne 124 ]]; then
    exit "$download_rc"
  fi
  use_snapshot
  download_font
fi
sha256sum "$archives"/fonts-noto-cjk_*.deb | sed "s|$archives/||" > browser-evidence/font-package.sha256
sudo apt-get "${apt_options[@]}" --no-download --no-install-recommends -y install "$font_version"
fc-cache -f
dpkg-query -W fonts-noto-cjk | tee browser-evidence/font-package.txt
