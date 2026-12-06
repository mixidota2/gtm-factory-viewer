#!/usr/bin/env bash
# Use Ubuntu's signed archive directly, not the runner's regional mirror list.
# APT retains signature, package-hash and TLS verification. No global sources change.
set -euo pipefail
work=$(mktemp -d)
trap 'sudo rm -rf -- "$work"' EXIT
chmod 755 "$work"
mkdir -p "$work/archives/partial" browser-evidence
configure_archive() {
  local label=$1 endpoint=$2
  mkdir -p "$work/lists-$label/partial"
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
    -o "Dir::Cache::archives=$work/archives"
    -o 'Acquire::Languages=none'
    -o 'Acquire::Retries=1'
    -o 'Acquire::https::Timeout=30'
    -o 'APT::Update::Error-Mode=any'
  )
  cp "$work/ubuntu.sources" "browser-evidence/font-source-$label.sources"
  cp "$work/ubuntu.sources" browser-evidence/font-source.sources
}
configure_archive primary https://archive.ubuntu.com/ubuntu
if sudo timeout --signal=TERM --kill-after=10s 90s apt-get "${apt_options[@]}" update; then
  :
else
  update_rc=$?
  printf 'primary update exit: %s\n' "$update_rc" > browser-evidence/font-update-status.txt
  # Retry only a timeout, using Canonical's signed snapshot, not by relaxing APT checks.
  # Keep every other failure fatal, including signature or TLS validation failures.
  if [[ "$update_rc" -ne 124 ]]; then
    exit "$update_rc"
  fi
  configure_archive snapshot https://snapshot.ubuntu.com/ubuntu/20261205T000000Z
  sudo timeout --signal=TERM --kill-after=10s 90s apt-get "${apt_options[@]}" update
fi
sudo timeout --signal=TERM --kill-after=10s 240s apt-get "${apt_options[@]}" --download-only --reinstall --no-install-recommends -y install 'fonts-noto-cjk=1:20230817+repack1-3'
sha256sum "$work"/archives/fonts-noto-cjk_*.deb | sed "s|$work/archives/||" > browser-evidence/font-package.sha256
sudo apt-get "${apt_options[@]}" --no-download --no-install-recommends -y install 'fonts-noto-cjk=1:20230817+repack1-3'
fc-cache -f
dpkg-query -W fonts-noto-cjk | tee browser-evidence/font-package.txt
