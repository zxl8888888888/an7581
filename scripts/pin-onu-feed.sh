#!/usr/bin/env bash
# R19: pin the ONU feed to the last R17b-known-good commit before its
# Rust-helper migration (which introduced an offline cargo crates issue).
set -euo pipefail
SRC="${1:?缺少源码树目录}"
ONU_COMMIT=c68cfdf5af5eb24ee3218918d1bed58282009e0a
cd "$SRC"
[ -d feeds/onu/.git ] || { echo "::error::缺少 feeds/onu 仓库"; exit 1; }
git -C feeds/onu fetch --depth 1 origin "$ONU_COMMIT"
git -C feeds/onu checkout --detach "$ONU_COMMIT"
./scripts/feeds update -i onu
echo "ONU feed pinned: $ONU_COMMIT"
