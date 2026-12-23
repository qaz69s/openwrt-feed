include $(TOPDIR)/rules.mk

PKG_VERSION:=0.1.0

LUCI_TITLE:=LuCI support for Panda Rust DDNS
LUCI_DEPENDS:=+luci-base +panda-rust

PKG_LICENSE:=MIT
PKG_MAINTAINER:=Pi <qaz69s@github>

include $(TOPDIR)/feeds/luci/luci.mk

define Package/luci-app-panda-rust/install
	$(call Package/luci-app-panda-rust/install,$(1))
	$(INSTALL_DIR) $(1)/usr/libexec/rpcd
	$(INSTALL_BIN) $(CURDIR)/root/usr/libexec/rpcd/luci.panda-rust \
		$(1)/usr/libexec/rpcd/luci.panda-rust
endef

# call BuildPackage - OpenWrt buildroot signature
