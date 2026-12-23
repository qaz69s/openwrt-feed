# This is free software, licensed under the GNU AFFERO GENERAL PUBLIC LICENSE v3.

include $(TOPDIR)/rules.mk

PKG_NAME:=luci-app-joey
PKG_VERSION:=0.2.0
PKG_RELEASE:=6

LUCI_TITLE:=LuCI app for Joey
LUCI_DEPENDS:=+luci-base +joey +uclient-fetch
LUCI_PKGARCH:=all

PKG_LICENSE:=AGPL-3.0

include $(TOPDIR)/feeds/luci/luci.mk

define Package/$(PKG_NAME)/install
	$(call Package/$(PKG_NAME)/install/Default,$(1))

	$(INSTALL_DIR) $(1)/usr/libexec/rpcd
	$(INSTALL_BIN) ./root/usr/libexec/rpcd/luci.joey $(1)/usr/libexec/rpcd/luci.joey

	$(INSTALL_DIR) $(1)/usr/share/rpcd/acl.d
	$(INSTALL_DATA) ./root/usr/share/rpcd/acl.d/luci-app-joey.json $(1)/usr/share/rpcd/acl.d/luci-app-joey.json

	$(INSTALL_DIR) $(1)/usr/share/luci/menu.d
	$(INSTALL_DATA) ./root/usr/share/luci/menu.d/luci-app-joey.json $(1)/usr/share/luci/menu.d/luci-app-joey.json

	$(INSTALL_DIR) $(1)/usr/share/joey
	$(INSTALL_BIN) ./root/usr/share/joey/download_dashboard.sh $(1)/usr/share/joey/download_dashboard.sh

	$(INSTALL_DIR) $(1)/etc/uci-defaults
	$(INSTALL_BIN) ./root/etc/uci-defaults/90_joey $(1)/etc/uci-defaults/90_joey
endef

# call BuildPackage - OpenWrt buildroot signature
