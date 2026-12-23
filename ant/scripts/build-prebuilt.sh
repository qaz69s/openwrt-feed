#!/bin/sh
# 重新生成 prebuilt/<arch>/Ant。
#
# 源码：source/anytls-zig-0.1.0.tar.gz（= 源码仓库 https://github.com/qaz69s/anytls-zig
#       的 master，逐文件一致；也可直接 git clone 覆盖 source/ 内容）。
#
# 需要 zig 0.17.1（build.zig.zon 的 minimum_zig_version = 0.17.0）：
#   curl -fsSLO https://ziglang.org/download/0.17.1/zig-x86_64-linux-0.17.1.tar.xz
#   tar xJf zig-x86_64-linux-0.17.1.tar.xz
#   ZIG=$PWD/zig-x86_64-linux-0.17.1/zig ./scripts/build-prebuilt.sh
#
# 构建参数与上游 README 一致：ReleaseSafe + strip，静态、无 libc 依赖。
# x86_64 用 baseline（无 AES-NI 也能量），需要更快可用 -Dcpu=x86_64_v3 另出一份。
set -eu

ZIG=${ZIG:-zig}
HERE=$(cd "$(dirname "$0")/.." && pwd)
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT

tar xzf "$HERE/source/anytls-zig-0.1.0.tar.gz" -C "$TMP"
cd "$TMP/anytls-zig"

"$ZIG" build -Doptimize=ReleaseSafe -Dstrip=true -Dtarget=x86_64-linux  -p "$TMP/out-x86_64"
"$ZIG" build -Doptimize=ReleaseSafe -Dstrip=true -Dtarget=aarch64-linux -p "$TMP/out-aarch64"

cp "$TMP/out-x86_64/bin/anytls-server" "$HERE/prebuilt/x86_64/Ant"
cp "$TMP/out-aarch64/bin/anytls-server" "$HERE/prebuilt/aarch64/Ant"
chmod 0755 "$HERE/prebuilt/x86_64/Ant" "$HERE/prebuilt/aarch64/Ant"

echo "dones:"
file "$HERE/prebuilt/x86_64/Ant" "$HERE/prebuilt/aarch64/Ant"
sha256sum "$HERE/prebuilt/x86_64/Ant" "$HERE/prebuilt/aarch64/Ant"
