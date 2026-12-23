# SPDX-License-Identifier: AGPL-3.0-only
#
# Copyright (C) 2025 OpenWrt-horse contributors

include $(TOPDIR)/rules.mk
include $(INCLUDE_DIR)/package.mk

PKG_NAME    := horse
# honk 引擎版本：默认每次构建都查询 GitHub 获取最新 release（含 prerelease）。
# 可通过命令行覆盖为固定 tag（可复现构建）：
#   make package/horse/compile HONK_VERSION=v0.1.0-beta.3
# 上游 2026-10 已从 Glassyiris/honk（fork）迁回 daeuniverse/honk，正式 release
# 从 debug.* 渠道名恢复成 vX.Y.Z-beta.N 版本号。
HONK_REPO          ?= daeuniverse/honk
HONK_FALLBACK_TAG  ?= v0.1.0-beta.6
HONK_FALLBACK_DATE ?= 20261108

# v0.1.0 起每个 release 按 {allocator}-{API}-{arch}-{libc} 出多种构建：
#   jemalloc/stockalloc  内存分配器（stockalloc=系统分配器，峰值更低，小内存设备可用它）
#                         beta.6 起默认分配器由 mimalloc 换成 jemalloc，资产前缀 jemalloc-*
#   full                 Clash API + native API + 内嵌 doona UI（默认，LuCI 面板按钮走这个）
#   clash-api            仅 Clash API（体积小，无 native API）
#   native-api           仅 native API，无 UI（面板需自己在 native_api.ui 指目录）
# 默认 full：LuCI 的「面板」按钮打开的就是内嵌 doona（native_api ui: 'embedded'）。
# 要换：HONK_VARIANT=clash-api 或 native-api
HONK_VARIANT ?= full

HONK_VERSION ?= latest
ifeq ($(HONK_VERSION),latest)
HONK_VERSION      := $(shell v=$$(curl -fsSL --retry 2 --connect-timeout 5 https://api.github.com/repos/$(HONK_REPO)/releases 2>/dev/null | grep -m1 '"tag_name"' | cut -d'"' -f4); [ -n "$$v" ] && echo "$$v" || echo $(HONK_FALLBACK_TAG))
HONK_VERSION_DATE := $(shell d=$$(curl -fsSL --retry 2 --connect-timeout 5 https://api.github.com/repos/$(HONK_REPO)/releases 2>/dev/null | grep -m1 '"published_at"' | cut -d'"' -f4 | cut -c1-10 | tr -d '-'); [ -n "$$d" ] && echo "$$d" || echo $(HONK_FALLBACK_DATE))
endif
# apk 版本号：统一用该 release 的发布日期（YYYYMMDD）。
# 为什么不用 tag 的数字主干：历史上 tag 是 debug/score-stability-* 时，
# 包版本已按日期发过（如 20261020），设备 apk 库里记的是 20261020。
# 若现在改成 0.1.0_beta3，数值上 0 < 20261020 → apk 判定为降级，
# apk add --upgrade 直接不动（症状：包传上去了但设备还是旧二进制）。
# 日期式版本单调递增，天然避免这个水位线问题；上游真实 tag 记在
# HONK_VERSION 里，包描述和 LuCI 状态页（读二进制 --version）都能看到。
# 同一天发多个 release 时用 PKG_RELEASE 区分。
HONK_VER_NUM := $(shell echo '$(HONK_VERSION)' | sed -e 's/^v//')
PKG_VERSION  := $(or $(HONK_VERSION_DATE),$(shell date -u +%Y%m%d))
PKG_RELEASE  := 1

PKG_LICENSE    := GPL-3.0-only
PKG_MAINTAINER := OpenWrt-horse contributors

# ── 架构映射：OpenWrt ARCH → honk release target triple (musl) ─────────
# 注意：不在解析期用 $(error)（ARCH 可能为空），不支持架构在 Build/Prepare 报错
# HONK_BIN_VERSION 动态从 GitHub API 获取（见 Build/Prepare）

ifeq ($(ARCH),aarch64)
  HONK_TARGET := aarch64-unknown-linux-musl
else ifeq ($(ARCH),x86_64)
  HONK_TARGET := x86_64-unknown-linux-musl
else
  HONK_TARGET :=
endif

define Package/horse
  SECTION  := net
  CATEGORY := Network
  SUBMENU  := Web Servers/Proxies
  TITLE    := Horse - honk eBPF transparent proxy (Rust)
  URL      := https://github.com/daeuniverse/honk
  DEPENDS  := +ca-bundle +libbpf +nsenter +kmod-nfnetlink-queue +kmod-veth +v2ray-geoip +v2ray-geosite
endef

define Package/horse/description
  Prebuilt honk-core (eBPF transparent proxy engine in Rust) installed
  as /usr/bin/honk-core together with a procd init script and UCI config.
  Engine: honk $(HONK_VERSION) build $(HONK_VARIANT).
  Install luci-app-horse for the web interface.
endef

define Package/horse/conffiles
/etc/horse/config.dae
/etc/config/horse
endef

define Build/Prepare
	[ -n "$(HONK_TARGET)" ] || { \
		echo "Horse: 不支持的架构 $(ARCH)，支持：aarch64 x86_64" >&2; \
		exit 1; \
	}
	HONK_VERSION="$(HONK_VERSION)" HONK_VARIANT="$(HONK_VARIANT)" HONK_REPO="$(HONK_REPO)" \
		$(CURDIR)/files/download-honk.sh "$(HONK_TARGET)" "$(DL_DIR)" "$(PKG_BUILD_DIR)"
endef

define Build/Compile
endef

define Package/horse/install
	$(INSTALL_DIR) $(1)/usr/bin
	$(INSTALL_BIN) $(PKG_BUILD_DIR)/honk-core $(1)/usr/bin/honk-core

	$(INSTALL_DIR) $(1)/etc/horse
	$(INSTALL_CONF) $(CURDIR)/files/horse.dae $(1)/etc/horse/config.dae

	$(INSTALL_DIR) $(1)/etc/config
	$(INSTALL_CONF) $(CURDIR)/files/horse.config $(1)/etc/config/horse

	$(INSTALL_DIR) $(1)/etc/init.d
	$(INSTALL_BIN) $(CURDIR)/files/horse.init $(1)/etc/init.d/horse

	$(INSTALL_DIR) $(1)/usr/share/horse
	$(LN) ../v2ray/geoip.dat $(1)/usr/share/horse/geoip.dat
	$(LN) ../v2ray/geosite.dat $(1)/usr/share/horse/geosite.dat
endef

define Package/horse/prerm
#!/bin/sh
[ -z "$${IPKG_INSTROOT}" ] && {
	[ -x /etc/init.d/horse ] && {
		/etc/init.d/horse stop    2>/dev/null || true
		/etc/init.d/horse disable 2>/dev/null || true
	}
}
exit 0
endef

$(eval $(call BuildPackage,horse))
