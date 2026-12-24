# Komari Agent — 预编译二进制（来自 luodaoyi/komari-zig-agent）
# 从 GitHub Releases 自动下载对应架构的静态 ELF 二进制

include $(TOPDIR)/rules.mk

PKG_NAME    := komari
PKG_VERSION := 1.7.0
PKG_RELEASE := 1

PKG_SOURCE_URL:=https://github.com/komari-monitor/komari-agent/releases/download/$(PKG_VERSION)/
PKG_HASH:=skip

# 架构映射：OpenWrt ARCH → release 文件名后缀
ifeq ($(ARCH),x86_64)
  PKG_SOURCE:=komari-agent-linux-amd64
else ifeq ($(ARCH),aarch64)
  PKG_SOURCE:=komari-agent-linux-arm64
else ifeq ($(ARCH),arm)
  PKG_SOURCE:=komari-agent-linux-arm
else ifeq ($(ARCH),i386)
  PKG_SOURCE:=komari-agent-linux-386
else ifeq ($(ARCH),mipsel)
  PKG_SOURCE:=komari-agent-linux-mipsel
else ifeq ($(ARCH),mips)
  PKG_SOURCE:=komari-agent-linux-mips
else ifeq ($(ARCH),mips64)
  PKG_SOURCE:=komari-agent-linux-mips64
else ifeq ($(ARCH),mips64el)
  PKG_SOURCE:=komari-agent-linux-mips64el
else ifeq ($(ARCH),riscv64)
  PKG_SOURCE:=komari-agent-linux-riscv64
else ifeq ($(ARCH),loongarch64)
  PKG_SOURCE:=komari-agent-linux-loong64
else
  PKG_SOURCE:=komari-agent-linux-$(ARCH)
endif

PKG_MAINTAINER := luodaoyi <https://github.com/komari-monitor/komari-agent>
PKG_LICENSE    := GPL-3.0-or-later

include $(INCLUDE_DIR)/package.mk

# 预编译二进制，无编译步骤
define Build/Prepare
	mkdir -p $(PKG_BUILD_DIR)
	cp $(DL_DIR)/$(PKG_SOURCE) $(PKG_BUILD_DIR)/komari-agent
endef

define Build/Compile
endef

define Package/komari
  SECTION   := net
  CATEGORY  := Network
  SUBMENU   := Web Servers/Proxies
  TITLE     := Komari Agent（服务器监控探针，zig 版）
  URL       := https://github.com/komari-monitor/komari-agent
endef

define Package/komari/description
  Komari 轻量化自托管服务器监控探针（luodaoyi/komari-zig-agent）。
  预编译 Zig 静态 ELF，不依赖运行时。
endef

define Package/komari/install
	$(INSTALL_DIR) $(1)/usr/bin
	$(INSTALL_BIN) $(PKG_BUILD_DIR)/komari-agent $(1)/usr/bin/komari-agent

	$(INSTALL_DIR) $(1)/etc/init.d
	$(INSTALL_BIN) ./files/komari.init $(1)/etc/init.d/komari

	$(INSTALL_DIR) $(1)/etc/config
	$(INSTALL_CONF) ./files/komari.uci $(1)/etc/config/komari
endef

define Package/komari/postinst
#!/bin/sh
[ -z "$${IPKG_INSTROOT}" ] && [ -x /etc/init.d/komari ] && \
	/etc/init.d/komari enable 2>/dev/null || true
exit 0
endef

define Package/komari/prerm
#!/bin/sh
[ -z "$${IPKG_INSTROOT}" ] && [ -x /etc/init.d/komari ] && {
	/etc/init.d/komari stop    2>/dev/null || true
	/etc/init.d/komari disable 2>/dev/null || true
}
exit 0
endef

$(eval $(call BuildPackage,komari))
