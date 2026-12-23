#
# LuCI app: CPU temperature / usage on the status overview
#
include $(TOPDIR)/rules.mk

PKG_VERSION:=1.0.0
PKG_RELEASE:=8
# i18n 包的版本取 PKG_PO_VERSION，不给就会打成 0
PKG_PO_VERSION:=1.0.2

LUCI_TITLE:=LuCI app for CPU temperature and usage
LUCI_DESCRIPTION:=Shows CPU temperature and usage as progress bars on the status overview page.
LUCI_DEPENDS:=+luci-base
LUCI_PKGARCH:=all

PKG_LICENSE:=Apache-2.0
PKG_MAINTAINER:=qaz69s

include $(TOPDIR)/feeds/luci/luci.mk

# call BuildPackage - OpenWrt buildroot signature
