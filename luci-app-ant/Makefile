# SPDX-License-Identifier: MIT
#
# LuCI app for Ant (AnyTLS 服务端 / anytls-zig)
# 遵循 OpenWrt 25.12 规范

include $(TOPDIR)/rules.mk

PKG_NAME       := luci-app-ant
PKG_VERSION    := 1.0.0
PKG_RELEASE    := 8

LUCI_TITLE     := LuCI app for Ant
LUCI_DEPENDS   := +luci-base +ant
LUCI_PKGARCH   := all

PKG_LICENSE    := MIT
PKG_MAINTAINER := Pi <pi@example.com>

include $(TOPDIR)/feeds/luci/luci.mk
# call BuildPackage - OpenWrt buildroot signature
