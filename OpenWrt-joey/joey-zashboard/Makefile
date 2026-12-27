# SPDX-License-Identifier: MIT
#
# zashboard (qaz69s fork, dae native API support), prebuilt FONT=none dist.
# Source branch gh-pages-no-fonts holds only the built static files.

include $(TOPDIR)/rules.mk

PKG_NAME:=joey-zashboard
PKG_VERSION:=3.30.0
PKG_RELEASE:=2

PKG_SOURCE_PROTO:=git
PKG_SOURCE_URL:=https://github.com/qaz69s/zashboard.git
PKG_SOURCE_VERSION:=1971ea99c53dd45dd662675f5aa94563f6aec44e
PKG_MIRROR_HASH:=skip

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

# 构建目录里会生成 ipkg-all/.pkgdir 等，先把源码挪进 www/，安装时只拷 www/
define Build/Prepare
	$(call Build/Prepare/Default)
	cd $(PKG_BUILD_DIR) && mkdir -p www && \
		find . -mindepth 1 -maxdepth 1 ! -name www ! -name '.*' -exec mv {} www/ \;
endef

define Build/Compile
endef

define Package/joey-zashboard/install
	$(INSTALL_DIR) $(1)/usr/share/joey/zashboard
	$(CP) $(PKG_BUILD_DIR)/www/. $(1)/usr/share/joey/zashboard/
endef

$(eval $(call BuildPackage,joey-zashboard))
