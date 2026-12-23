include $(TOPDIR)/rules.mk

PKG_NAME:=kun
PKG_VERSION:=1.0.0
PKG_RELEASE:=1
PKG_LICENSE:=GPL-3.0-or-later

PKG_SOURCE_PROTO:=git
PKG_SOURCE_URL:=https://github.com/MetaCubeX/mihomo.git
PKG_SOURCE_VERSION:=v1.19.21
# Note: PKG_MIRROR_HASH should be set with actual hash for security
# PKG_MIRROR_HASH:=skip is a security risk and should only be used during development
# Run: find . -name '.git' -type d -delete && tar czf - . | sha256sum
# Then update PKG_MIRROR_HASH with the real hash

PKG_BUILD_DEPENDS:=golang/host
PKG_BUILD_PARALLEL:=1

# Define log rotation constants
LOG_MAX_SIZE:=2097152  # 2MB in bytes

GO_PKG:=github.com/metacubex/mihomo
GO_PKG_LDFLAGS_X:=$(GO_PKG)/constant.Version=v1.19.21
GO_PKG_TAGS:=with_gvisor

include $(INCLUDE_DIR)/package.mk
include $(TOPDIR)/feeds/packages/lang/golang/golang-package.mk

define Package/kun
  SECTION:=net
  CATEGORY:=Network
  TITLE:=Mihomo TUN Mode Proxy (Kun Core)
  DEPENDS:=$(GO_ARCH_DEPENDS) +ca-certificates
  URL:=https://github.com/MetaCubeX/mihomo
endef

define Package/kun/description
  Mihomo proxy core with TUN mode support.
endef

define Build/Prepare
	$(Build/Prepare/Default)
	$(RM) -r $(PKG_BUILD_DIR)/rules/logic_test
endef

define Package/kun/install
	$(call GoPackage/Package/Install/Bin,$(PKG_INSTALL_DIR))

	$(INSTALL_DIR) $(1)/opt/kun/bin
	$(INSTALL_BIN) $(PKG_INSTALL_DIR)/usr/bin/mihomo $(1)/opt/kun/bin/kun

	$(INSTALL_DIR) $(1)/etc/init.d
	$(INSTALL_BIN) ./files/etc/init.d/kun $(1)/etc/init.d/

	$(INSTALL_DIR) $(1)/opt/kun
	$(INSTALL_DATA) ./files/opt/kun/config.yaml $(1)/opt/kun/

	$(INSTALL_DIR) $(1)/etc/config
	$(INSTALL_CONF) ./files/etc/config/kun $(1)/etc/config/kun
endef

define Package/kun/conffiles
/opt/kun/config.yaml
/etc/config/kun
endef

$(eval $(call GoBinPackage,kun))
$(eval $(call BuildPackage,kun))
