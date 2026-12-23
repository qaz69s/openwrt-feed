#
# This is free software, licensed under the GNU General Public License v2.
# See /LICENSE for more information.
#

include $(TOPDIR)/rules.mk

PKG_NAME:=zebra
PKG_VERSION:=1.16.2
PKG_RELEASE:=2

PKG_SOURCE:=ZeroTierOne-$(PKG_VERSION).tar.gz
PKG_SOURCE_URL:=https://codeload.github.com/zerotier/ZeroTierOne/tar.gz/$(PKG_VERSION)?
PKG_HASH:=2c607f573c6e38815433af289d364a689a203b18b51125f06c4472014d0657f0
PKG_BUILD_DIR:=$(BUILD_DIR)/ZeroTierOne-$(PKG_VERSION)

PKG_MAINTAINER:=Moritz Warning <moritzwarning@web.de>
PKG_LICENSE:=MPL-2.0
PKG_LICENSE_FILES:=LICENSE.txt

PKG_ASLR_PIE:=0
PKG_BUILD_PARALLEL:=1
PKG_BUILD_FLAGS:=gc-sections

include $(INCLUDE_DIR)/package.mk

define Package/zebra
  SECTION:=net
  CATEGORY:=Network
  DEPENDS:=+libpthread +libstdcpp +kmod-tun +ip +libminiupnpc +libnatpmp +libatomic
  TITLE:=Zebra - flat virtual Ethernet networks (based on ZeroTier One)
  URL:=https://www.zerotier.com
  SUBMENU:=VPN
endef

define Package/zebra/description
	Zebra creates a global provider-independent virtual private cloud network.
	Based on ZeroTier One, renamed to avoid clashing with the official zerotier package.
endef

define Package/zebra/config
	source "$(SOURCE)/Config.in"
endef

ifeq ($(CONFIG_ZEBRA_ENABLE_DEBUG),y)
MAKE_FLAGS += ZT_DEBUG=1
endif

MAKE_FLAGS += \
	ZT_EMBEDDED=1 \
	ZT_SSO_SUPPORTED=0 \
	ZT_NONFREE=0 \
	DEFS="" \
	OSTYPE="Linux" \

define Build/Compile
	$(call Build/Compile/Default,one)
ifeq ($(CONFIG_ZEBRA_ENABLE_SELFTEST),y)
	$(call Build/Compile/Default,selftest)
endif
endef

# Make binary smaller
TARGET_CFLAGS += -Wl,-z,noexecstack
TARGET_LDFLAGS += -Wl,--as-needed -Wl,-z,noexecstack

# Prevent `-isystem ext` from causing the wrong miniupnpc header to be used (OpenWrt packages issue - 18019)
TARGET_CFLAGS += -isystem $(STAGING_DIR)/usr/include

define Package/zebra/conffiles
/etc/config/zebra
/etc/zebra.conf
/etc/zebra
endef

define Package/zebra/install
	$(INSTALL_DIR) $(1)/usr/bin
	$(INSTALL_BIN) $(PKG_BUILD_DIR)/zerotier-one $(1)/usr/bin/zebra-one
	$(LN) zebra-one $(1)/usr/bin/zebra-cli
	$(LN) zebra-one $(1)/usr/bin/zebra-idtool

ifeq ($(CONFIG_ZEBRA_ENABLE_SELFTEST),y)
	$(INSTALL_BIN) $(PKG_BUILD_DIR)/zerotier-selftest $(1)/usr/bin/zebra-selftest
endif
	$(INSTALL_DIR) $(1)/etc/init.d
	$(INSTALL_BIN) ./files/etc/init.d/zebra $(1)/etc/init.d/zebra
	$(INSTALL_DIR) $(1)/usr/bin
	$(INSTALL_BIN) ./files/usr/bin/zebra-fw4 $(1)/usr/bin/zebra-fw4
	$(INSTALL_DIR) $(1)/etc/uci-defaults
	$(INSTALL_DATA) ./files/etc/uci-defaults/80-zebra-migrate $(1)/etc/uci-defaults/
	$(INSTALL_DATA) ./files/etc/uci-defaults/81-zebra-firewall $(1)/etc/uci-defaults/
	$(INSTALL_DIR) $(1)/etc/config
	$(INSTALL_CONF) ./files/etc/config/zebra $(1)/etc/config/zebra
	$(INSTALL_DIR) $(1)/etc/hotplug.d/net
	$(INSTALL_DATA) ./files/etc/hotplug.d/net/30-zebra $(1)/etc/hotplug.d/net/30-zebra
endef

$(eval $(call BuildPackage,zebra))
