include $(TOPDIR)/rules.mk

PKG_NAME:=luci-app-kun
PKG_VERSION:=1.0.0
PKG_RELEASE:=1
PKG_LICENSE:=GPL-3.0-or-later

LUCI_TITLE:=Kun (Mihomo TUN Mode)
LUCI_DEPENDS:=+kun +rpcd +rpcd-mod-rpcsys +luci-base
LUCI_PKGARCH:=all

include $(TOPDIR)/feeds/luci/luci.mk

define Package/$(PKG_NAME)/description
  LuCI interface for Kun (Mihomo-based TUN mode proxy).
endef

define Build/Prepare
	true
endef

define Build/Compile
endef

define Package/$(PKG_NAME)/install
	# Web interface
	$(INSTALL_DIR) $(1)/www/luci-static/resources/view/kun
	$(INSTALL_DATA) ./htdocs/luci-static/resources/view/kun/settings.js $(1)/www/luci-static/resources/view/kun/
	$(INSTALL_DATA) ./htdocs/luci-static/resources/view/kun/config.js $(1)/www/luci-static/resources/view/kun/
	$(INSTALL_DATA) ./htdocs/luci-static/resources/view/kun/log.js $(1)/www/luci-static/resources/view/kun/

	# LuCI menu
	$(INSTALL_DIR) $(1)/usr/share/luci/menu.d
	$(INSTALL_DATA) ./root/usr/share/luci/menu.d/luci-app-kun.json $(1)/usr/share/luci/menu.d/

	# ACL permissions
	$(INSTALL_DIR) $(1)/usr/share/rpcd/acl.d
	$(INSTALL_DATA) ./root/usr/share/rpcd/acl.d/luci-app-kun.json $(1)/usr/share/rpcd/acl.d/

	# Translations
	$(INSTALL_DIR) $(1)/usr/share/luci/i18n
	po2lmo ./po/zh_Hans/kun.po $(1)/usr/share/luci/i18n/kun.zh_Hans.lmo || true
endef
# call BuildPackage - OpenWrt buildroot signature

