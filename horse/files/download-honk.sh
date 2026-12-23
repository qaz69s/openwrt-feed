#!/bin/sh
# SPDX-License-Identifier: AGPL-3.0-only
#
# 下载 honk-core release（含 prerelease），解压到 PKG_BUILD_DIR
#
# Usage: download-honk.sh <HONK_TARGET> <DL_DIR> <PKG_BUILD_DIR>
#
# HONK_TARGET: aarch64-unknown-linux-musl 或 x86_64-unknown-linux-musl
#
# 上游资产命名坑（2026-10 起）：release tag 与资产文件名不再一致，不能拿 tag 拼 URL。
#   tag=debug.2026.10.4.native-api.3 -> 资产 honk-core-debug-<target>.tar.gz（只有渠道名 debug）
#   tag=score-stability-0088c7ce     -> 资产 honk-core-score-stability-0088c7ce-<target>.tar.gz
#   tag=v0.1.0-beta.3                -> 资产 honk-core-v0.1.0-beta.3-<target>-<variant>.tar.gz
# 因此改为查 API 取该 release 的真实资产名。
#
# v0.1.0 起每个 release 出多种构建 {allocator}-{API}-{arch}-{libc}：
#   jemalloc-*(旧 mimalloc-*)/stockalloc-*  分配器（stockalloc=系统分配器，内存峰值更低）
#   beta.6 起默认分配器换 jemalloc，资产前缀 jemalloc-*，匹配逻辑不变（只按 -stock- 排除）
#   fullapi / clashapi / nativeapi   API 组合（本包面板走 Clash API -> clash-api）
# 资产名里 stockalloc 带 "-stock-"，据此排除；默认取默认分配器版（beta.6 起为 jemalloc）。

set -e

HONK_TARGET="$1"
DL_DIR="$2"
PKG_BUILD_DIR="$3"

HONK_VARIANT="${HONK_VARIANT:-clash-api}"
HONK_REPO="${HONK_REPO:-daeuniverse/honk}"

[ -n "$HONK_TARGET" ] || {
	echo "download-honk: 缺少 HONK_TARGET 参数" >&2
	exit 1
}
[ -n "$DL_DIR" ] || {
	echo "download-honk: 缺少 DL_DIR 参数" >&2
	exit 1
}
[ -n "$PKG_BUILD_DIR" ] || {
	echo "download-honk: 缺少 PKG_BUILD_DIR 参数" >&2
	exit 1
}

# GitHub API 基础地址（可用 HONK_API 覆盖，便于本地缓存/镜像调试）
HONK_API="${HONK_API:-https://api.github.com/repos/${HONK_REPO}/releases}"

# 确保下载目录存在
mkdir -p "${DL_DIR}"

# 版本解析：
#   HONK_VERSION=<tag>  锁定具体版本（不查 API，可复现构建）
#   HONK_VERSION=latest 查询 GitHub 最新 release（含 prerelease）
LATEST_VERSION="${HONK_VERSION:-latest}"

if [ "$LATEST_VERSION" = "latest" ]; then
	LATEST_VERSION=$(curl -fsSL --retry 3 --connect-timeout 10 \
		"${HONK_API}" 2>/dev/null \
		| grep -m1 '"tag_name"' \
		| cut -d'"' -f4)

	[ -n "$LATEST_VERSION" ] || {
		echo "download-honk: 无法获取最新 release 版本" >&2
		exit 1
	}
fi

echo "download-honk: 版本 $LATEST_VERSION"

# 取该 release 的真实资产名（不能拿 tag 拼，见文件头说明）
REL_JSON=$(curl -fsSL --retry 3 --connect-timeout 10 \
	"${HONK_API}/tags/${LATEST_VERSION}") || {
	echo "download-honk: 查询 release ${LATEST_VERSION} 失败（${HONK_API}/tags/${LATEST_VERSION}）" >&2
	exit 1
}

NAMES=$(printf '%s\n' "${REL_JSON}" | sed -n 's/.*"name": *"\([^"]*\)".*/\1/p')

# 优先精确匹配 {target}-{variant}（v0.1.0 起的 allocator/API 变体命名），
# 并排除 -stock-（stockalloc 版，内存峰值低但非默认）
ASSET=$(printf '%s\n' "$NAMES" \
	| grep -F -- "-${HONK_TARGET}-${HONK_VARIANT}.tar.gz" \
	| grep -v -F -- '-stock-' \
	| head -1) || true

# 兼容 2026-10 之前没有变体后缀的 release（honk-core-<tag>-<target>.tar.gz）
if [ -z "$ASSET" ]; then
	ASSET=$(printf '%s\n' "$NAMES" \
		| grep -F -- "-${HONK_TARGET}.tar.gz" \
		| grep -v -F -- '-stock' \
		| head -1) || true

	[ -z "$ASSET" ] || echo "download-honk: 该 release 无 ${HONK_VARIANT} 变体，回退到无后缀资产"
fi

[ -n "$ASSET" ] || {
	echo "download-honk: release ${LATEST_VERSION} 中没有 ${HONK_TARGET}（变体 ${HONK_VARIANT}）资产" >&2
	echo "download-honk: 可用资产：" >&2
	printf '%s\n' "$NAMES" | grep -F -- "${HONK_TARGET}" >&2 || true
	exit 1
}

TARBALL="$ASSET"
DL_URL="https://github.com/${HONK_REPO}/releases/download/${LATEST_VERSION}/${TARBALL}"

# 下载（DL_DIR 缓存按真实资产名）
if [ ! -f "${DL_DIR}/${TARBALL}" ]; then
	echo "download-honk: 下载 ${DL_URL}"
	rm -f "${DL_DIR}/${TARBALL}.tmp"
	curl -fsSL --retry 3 --connect-timeout 10 \
		-o "${DL_DIR}/${TARBALL}.tmp" \
		"${DL_URL}" || {
		echo "download-honk: 下载失败 ${DL_URL}" >&2
		rm -f "${DL_DIR}/${TARBALL}.tmp"
		exit 1
	}
	mv "${DL_DIR}/${TARBALL}.tmp" "${DL_DIR}/${TARBALL}"
fi

# 解压（清空 PKG_BUILD_DIR，保证与 tag 一致；重复构建不会残留旧二进制）
rm -rf "${PKG_BUILD_DIR}"
mkdir -p "${PKG_BUILD_DIR}"
tar -xzf "${DL_DIR}/${TARBALL}" -C "${PKG_BUILD_DIR}" --strip-components=1 || {
	echo "download-honk: 解压失败 ${DL_DIR}/${TARBALL}" >&2
	exit 1
}

# 硬校验：失败必须停在 Prepare，而不是拖到 install 才报 "cannot stat honk-core"
[ -f "${PKG_BUILD_DIR}/honk-core" ] || {
	echo "download-honk: 解压后未找到 honk-core（${PKG_BUILD_DIR}）" >&2
	exit 1
}
chmod +x "${PKG_BUILD_DIR}/honk-core" 2>/dev/null || true

echo "download-honk: 完成 (tag=${LATEST_VERSION}, asset=${ASSET})"
