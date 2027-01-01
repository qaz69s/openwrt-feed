# SPDX-License-Identifier: MIT
#
# zashboard (qaz69s fork, dae native API support), prebuilt FONT=none dist.
# Source: dist-no-fonts.zip from the qaz69s/zashboard GitHub release
# (Actions -> Manual Release), the same file dae's online upgrade installs.

include $(TOPDIR)/rules.mk

PKG_NAME:=joey-zashboard
PKG_VERSION:=3.30.6
PKG_RELEASE:=1

PKG_SOURCE:=zashboard-dist-no-fonts-$(PKG_VERSION).zip
PKG_SOURCE_URL:=https://github.com/qaz69s/zashboard/releases/download/v$(PKG_VERSION)/dist-no-fonts.zip?
PKG_HASH:=d4c15ed53e793c38ab63ca014f4544a4adc796f40003f2dbbd75c0f72ec37e76

PKG_LICENSE:=MIT
PKG_MAINTAINER:=qaz69s

include $(INCLUDE_DIR)/package.mk

define Package/joey-zashboard
  SECTION:=net
  CATEGORY:=Network
  SUBMENU:=Web Servers/Proxies
  TITLE:=zashboard web panel for Joey (dae native API)
  URL:=https://github.com/qaz69s/zashboard
  PKGARCH:=all
endef

define Package/joey-zashboard/description
  Static zashboard build (no bundled fonts) served by dae's native API
  under /ui/. Installed to /usr/share/joey/zashboard.
endef

# zip 里是单个顶层目录 dist/，解压后挪成 www/，安装时只拷 www/
define Build/Prepare
	mkdir -p $(PKG_BUILD_DIR)
	unzip -q -o $(DL_DIR)/$(PKG_SOURCE) -d $(PKG_BUILD_DIR)/unpack
	rm -rf $(PKG_BUILD_DIR)/www
	mv $(PKG_BUILD_DIR)/unpack/dist $(PKG_BUILD_DIR)/www
	rm -rf $(PKG_BUILD_DIR)/unpack
	test -f $(PKG_BUILD_DIR)/www/index.html
endef

define Build/Compile
endef

define Package/joey-zashboard/install
	$(INSTALL_DIR) $(1)/usr/share/joey/zashboard
	$(CP) $(PKG_BUILD_DIR)/www/. $(1)/usr/share/joey/zashboard/
endef

$(eval $(call BuildPackage,joey-zashboard))
