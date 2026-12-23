# SPDX-License-Identifier: MIT
#
# Ant — AnyTLS 服务端
# 上游源码：source/anytls-zig-0.1.0.tar.gz（Zig 0.17.1 重写版，vendor/tls.zig 内置）
# 二进制：prebuilt/<arch>/Ant，上游源码编译产物（ReleaseSafe + strip，静态、无 libc 依赖）
# 本包在 OpenWrt 构建树里**不编译**二进制，直接安装预编译产物。

include $(TOPDIR)/rules.mk
include $(INCLUDE_DIR)/package.mk

PKG_NAME    := ant
# 上游源码版本是 0.1.0；包版本取 0.2.0 是为了覆盖早前误发的客户端包（ant-0.1.10），
# apk 只会升级不会降级，版本必须单调递增。
PKG_VERSION := 0.2.0
PKG_RELEASE := 5

PKG_LICENSE    := MIT
PKG_MAINTAINER := Pi <pi@example.com>

# 预编译二进制已经是 strip 过的静态 ELF；用 `:` 顶掉构建树的二次 strip（rstrip.sh），
# 让装进包的 /usr/bin/Ant 与 prebuilt/<arch>/Ant 逐字节一致。
RSTRIP := :

# ── 架构映射：OpenWrt ARCH → prebuilt/ 子目录 ────────────────────────
# 注意：此处不使用 $(error)，避免包扫描阶段（ARCH 为空）导致包无法加载。
# 不支持的架构在 Build/Prepare 的 Shell 脚本中报错。
ifeq ($(ARCH),x86_64)
  ANT_ARCH := x86_64
else ifeq ($(ARCH),aarch64)
  ANT_ARCH := aarch64
else
  ANT_ARCH :=
endif

define Package/ant
  SECTION   := net
  CATEGORY  := Network
  SUBMENU   := Web Servers/Proxies
  TITLE     := Ant (AnyTLS 服务端)
  URL       := https://github.com/qaz69s/anytls-zig
  DEPENDS   :=
endef

define Package/ant/description
  AnyTLS（协议 v2）服务端：Zig 0.17.1 实现，与 anytls-go 线上协议互通，
  TLS 1.3，单文件静态二进制（无 libc 依赖）。未指定证书时启动自动生成
  ECDSA P-256 自签名证书。
endef

define Package/ant/conffiles
/etc/config/ant
endef

define Build/Prepare
	mkdir -p $(PKG_BUILD_DIR)
	# 构建期架构检查（$(error) 在解析期会阻止包被发现，故在此处检查）
	[ -n "$(ANT_ARCH)" ] || { \
		echo "Ant: 不支持的架构 $(ARCH)，仓库内预编译二进制仅有 x86_64 / aarch64" >&2; \
		exit 1; \
	}
	[ -x "$(CURDIR)/prebuilt/$(ANT_ARCH)/Ant" ] || { \
		echo "Ant: 缺少预编译二进制 prebuilt/$(ANT_ARCH)/Ant" >&2; \
		exit 1; \
	}
	cp -f "$(CURDIR)/prebuilt/$(ANT_ARCH)/Ant" "$(PKG_BUILD_DIR)/Ant"
	chmod 0755 "$(PKG_BUILD_DIR)/Ant"
endef

define Build/Compile
endef

define Package/ant/install
	$(INSTALL_DIR) $(1)/usr/bin
	$(INSTALL_BIN) $(PKG_BUILD_DIR)/Ant $(1)/usr/bin/Ant

	$(INSTALL_DIR) $(1)/etc/init.d
	$(INSTALL_BIN) $(CURDIR)/files/ant.init $(1)/etc/init.d/ant

	$(INSTALL_DIR) $(1)/etc/config
	$(INSTALL_CONF) $(CURDIR)/files/ant.config $(1)/etc/config/ant

	$(INSTALL_DIR) $(1)/etc/uci-defaults
	$(INSTALL_BIN) $(CURDIR)/files/ant-migrate.sh $(1)/etc/uci-defaults/99-ant-migrate

	$(INSTALL_DIR) $(1)/usr/share/ant
	echo "$(PKG_VERSION)-r$(PKG_RELEASE)" > $(1)/usr/share/ant/version
endef

define Package/ant/postinst
#!/bin/sh
[ -z "$${IPKG_INSTROOT}" ] && {
	# 旧「客户端版」配置（config ant 'main'）迁移成服务端节，否则 LuCI 页面无法渲染
	if [ -x /etc/uci-defaults/99-ant-migrate ]; then
		/etc/uci-defaults/99-ant-migrate
		rm -f /etc/uci-defaults/99-ant-migrate
	fi
	[ -x /etc/init.d/ant ] && /etc/init.d/ant enable 2>/dev/null || true
}
exit 0
endef

define Package/ant/prerm
#!/bin/sh
[ -z "$${IPKG_INSTROOT}" ] && {
	[ -x /etc/init.d/ant ] && {
		/etc/init.d/ant stop    2>/dev/null || true
		/etc/init.d/ant disable 2>/dev/null || true
	}
}
exit 0
endef

$(eval $(call BuildPackage,ant))
