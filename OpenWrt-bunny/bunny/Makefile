include $(TOPDIR)/rules.mk

PKG_NAME:=bunny
PKG_VERSION:=1.12.20
PKG_RELEASE:=1

# sing-box-reF1nd source (qaz69s fork)
PKG_SOURCE_PROTO:=git
PKG_SOURCE_URL:=https://github.com/qaz69s/sing-box-reF1nd.git
PKG_SOURCE_VERSION:=44a53d96bc5f04c2c1a4d7763eba992fdf8d19fd
PKG_MIRROR_HASH:=skip

PKG_LICENSE:=GPL-3.0+
PKG_MAINTAINER:=Joseph Mory <morytyann@gmail.com>

PKG_BUILD_DEPENDS:=golang/host
PKG_BUILD_PARALLEL:=1
PKG_BUILD_FLAGS:=no-mips16

GO_PKG:=github.com/sagernet/sing-box
GO_PKG_BUILD_PKG:=$(GO_PKG)/cmd/sing-box
GO_PKG_LDFLAGS_X:=$(GO_PKG)/constant.Version=v1.12.20-reF1nd

include $(INCLUDE_DIR)/package.mk
include $(TOPDIR)/feeds/packages/lang/golang/golang-package.mk

# Build tags matching sing-box-tiny variant
GO_PKG_TAGS:=with_gvisor,with_quic,with_utls,with_clash_api

define Package/bunny
  SECTION:=net
  CATEGORY:=Network
  TITLE:=The universal proxy platform (reF1nd)
  URL:=https://github.com/qaz69s/sing-box-reF1nd
  DEPENDS:=+ca-bundle +curl firewall4 +ip-full +kmod-inet-diag +kmod-nft-socket +kmod-nft-tproxy +kmod-tun
endef

define Package/bunny/description
  The universal proxy platform (reF1nd fork v1.12.20).
  Includes bundled sing-box with bunny LuCI management.
endef

define Package/bunny/conffiles
/etc/config/bunny
endef

define Package/bunny/install
	$(INSTALL_DIR) $(1)/usr/bin
	$(INSTALL_BIN) $(GO_PKG_BUILD_BIN_DIR)/sing-box $(1)/usr/bin/sing-box

	$(INSTALL_DIR) $(1)/etc/bunny
	$(INSTALL_DIR) $(1)/etc/bunny/ucode
	$(INSTALL_DIR) $(1)/etc/bunny/scripts
	$(INSTALL_DIR) $(1)/etc/bunny/firewall
	$(INSTALL_DIR) $(1)/etc/bunny/profiles
	$(INSTALL_DIR) $(1)/etc/bunny/subscriptions
	$(INSTALL_DIR) $(1)/etc/bunny/run

	$(INSTALL_BIN) $(CURDIR)/files/ucode/include.uc $(1)/etc/bunny/ucode/include.uc
	$(INSTALL_BIN) $(CURDIR)/files/ucode/hijack.ut $(1)/etc/bunny/ucode/hijack.ut

	$(INSTALL_BIN) $(CURDIR)/files/scripts/include.sh $(1)/etc/bunny/scripts/include.sh
	$(INSTALL_BIN) $(CURDIR)/files/scripts/firewall_include.sh $(1)/etc/bunny/scripts/firewall_include.sh
	$(INSTALL_BIN) $(CURDIR)/files/scripts/debug.sh $(1)/etc/bunny/scripts/debug.sh

	$(INSTALL_BIN) $(CURDIR)/files/firewall/geoip_cn.nft $(1)/etc/bunny/firewall/geoip_cn.nft
	$(INSTALL_BIN) $(CURDIR)/files/firewall/geoip6_cn.nft $(1)/etc/bunny/firewall/geoip6_cn.nft

	$(INSTALL_DIR) $(1)/etc/config
	$(INSTALL_CONF) $(CURDIR)/files/bunny.conf $(1)/etc/config/bunny

	$(INSTALL_DIR) $(1)/etc/init.d
	$(INSTALL_BIN) $(CURDIR)/files/bunny.init $(1)/etc/init.d/bunny

	$(INSTALL_DIR) $(1)/etc/uci-defaults
	$(INSTALL_BIN) $(CURDIR)/files/uci-defaults/firewall.sh $(1)/etc/uci-defaults/99_firewall_bunny
	$(INSTALL_BIN) $(CURDIR)/files/uci-defaults/migrate.sh $(1)/etc/uci-defaults/99_migrate_bunny

	$(INSTALL_DIR) $(1)/lib/upgrade/keep.d
	$(INSTALL_DATA) $(CURDIR)/files/bunny.upgrade $(1)/lib/upgrade/keep.d/bunny
endef

$(eval $(call BuildPackage,bunny))
