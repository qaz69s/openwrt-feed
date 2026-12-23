include $(TOPDIR)/rules.mk

PKG_NAME:=sun
# sing-box 引擎版本（git tag）。hun/kun 同款源码编译模式：默认跟官方最新 release，
# 可命令行覆盖（需与 LDFLAGS 版本一致，失败时回退已知可用版本 v1.13.18）：
#   make package/sun/compile SINGBOX_VERSION=v1.13.18
SINGBOX_VERSION ?= v1.15.0-alpha.10
# 原始上游版本串（去 v）。注入二进制 constant.Version，`sun version` 显示这个。
SINGBOX_VER := $(shell echo '$(SINGBOX_VERSION)' | sed -E 's/^v//')
# apk(25.12) 版本号只接受 _alpha/_beta/_rc/_pre 等后缀；上游 tag 的 '-alpha.N'
# 会被 apk 判为非法版本串。规范：'1.15.0-alpha.10' -> apk 合法的 '1.15.0_alpha10'
PKG_VERSION := $(shell echo '$(SINGBOX_VER)' | sed -E 's/-([a-z]+)\.([0-9]+)/_\1\2/')
PKG_RELEASE:=1
PKG_LICENSE:=GPL-3.0-or-later
PKG_MAINTAINER:=OpenWrt-sun contributors

PKG_SOURCE_PROTO:=git
PKG_SOURCE_URL:=https://github.com/SagerNet/sing-box.git
PKG_SOURCE_VERSION:=$(SINGBOX_VERSION)
PKG_MIRROR_HASH:=skip

PKG_BUILD_DEPENDS:=golang/host
PKG_BUILD_PARALLEL:=1
PKG_BUILD_FLAGS:=no-mips16

GO_PKG:=github.com/sagernet/sing-box
GO_PKG_BUILD_PKG:=$(GO_PKG)/cmd/sing-box
# 官方 OpenWrt 打包（feeds/packages/net/sing-box）同款链接参数
GO_PKG_LDFLAGS:=-checklinkname=0
GO_PKG_LDFLAGS_X:=$(GO_PKG)/constant.Version=$(SINGBOX_VER)
GO_PKG_TAGS:=with_acme,with_clash_api,with_dhcp,with_gvisor,with_quic,with_tailscale,with_utls,with_wireguard,badlinkname,tfogo_checklinkname0

include $(INCLUDE_DIR)/package.mk
include $(TOPDIR)/feeds/packages/lang/golang/golang-package.mk

define Package/sun
  SECTION:=net
  CATEGORY:=Network
  SUBMENU:=Web Servers/Proxies
  TITLE:=Sun - sing-box universal proxy platform (source build)
  DEPENDS:=$(GO_ARCH_DEPENDS) +ca-bundle +kmod-inet-diag +kmod-tun
  URL:=https://github.com/SagerNet/sing-box
endef

define Package/sun/description
  sing-box (official upstream SagerNet/sing-box, Go) compiled from source via
  golang-package.mk (GO_ARCH_DEPENDS = per-arch cross compile), installed as
  /usr/bin/sun with a procd init script and UCI config. Runs TUN mode with
  auto_route (proxies the router's own traffic only) and the official API
  service at :9190/dashboard/ — the official sing-box dashboard
  (SagerNet/sing-box-dashboard, a gRPC-Web client) is downloaded on demand
  into /etc/sun/dashboard (not bundled).
  Install luci-app-sun for the web interface.
endef

define Package/sun/conffiles
/etc/sun/config.json
/etc/config/sun
endef

define Package/sun/install
	$(call GoPackage/Package/Install/Bin,$(PKG_INSTALL_DIR))

	$(INSTALL_DIR) $(1)/usr/bin
	$(INSTALL_BIN) $(PKG_INSTALL_DIR)/usr/bin/sing-box $(1)/usr/bin/sun

	$(INSTALL_DIR) $(1)/etc/sun
	$(INSTALL_CONF) ./files/config.json $(1)/etc/sun/config.json

	$(INSTALL_DIR) $(1)/etc/config
	$(INSTALL_CONF) ./files/sun.config $(1)/etc/config/sun

	$(INSTALL_DIR) $(1)/etc/init.d
	$(INSTALL_BIN) ./files/sun.init $(1)/etc/init.d/sun
endef

define Package/sun/prerm
#!/bin/sh
[ -z "$${IPKG_INSTROOT}" ] && {
	[ -x /etc/init.d/sun ] && {
		/etc/init.d/sun stop    2>/dev/null || true
		/etc/init.d/sun disable 2>/dev/null || true
	}
}
exit 0
endef

$(eval $(call GoBinPackage,sun))
$(eval $(call BuildPackage,sun))
