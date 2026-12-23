#
# Copyright (C) 2026 qaz69s
#
# This is free software, licensed under the MIT License.
#

include $(TOPDIR)/rules.mk

PKG_NAME:=panda-rust
PKG_VERSION:=0.1.0
PKG_RELEASE:=1

# Map OpenWrt ARCH to GitHub release asset name
# x86_64 -> panda-rust (legacy name), others use arch suffix
PANDA_ASSET:=$(ARCH)
ifneq ($(filter aarch64%,$(ARCH)),)
  PANDA_ASSET:=panda-rust-aarch64
else ifneq ($(filter arm%,$(ARCH)),)
  PANDA_ASSET:=panda-rust-armv7
else ifneq ($(filter i386 i586 i686%,$(ARCH)),)
  PANDA_ASSET:=panda-rust-i686
else
  PANDA_ASSET:=panda-rust
endif

PKG_SOURCE:=$(PANDA_ASSET)
PKG_SOURCE_URL:=https://github.com/qaz69s/panda-rust/releases/download/v$(PKG_VERSION)/
PKG_HASH:=skip

PKG_BUILD_DIR:=$(BUILD_DIR)/$(PKG_NAME)-$(PKG_VERSION)

include $(INCLUDE_DIR)/package.mk

define Package/panda-rust
  SECTION:=net
  CATEGORY:=Network
  TITLE:=Panda Rust DDNS
  URL:=https://github.com/qaz69s/panda-rust
  DEPENDS:=@(x86_64||aarch64||arm||i386)
endef

define Package/panda-rust/description
  Lightweight dynamic DNS update daemon written in Rust.
  Supports Cloudflare, DNSPod, Aliyun, No-IP, DuckDNS, Baidu,
  and custom update URLs. Static binary, ~4MB on disk, ~4MB RSS.
endef

# ---------- No build needed (precompiled binary) ----------

define Build/Prepare
	mkdir -p $(PKG_BUILD_DIR)
	cp $(DL_DIR)/$(PKG_SOURCE) $(PKG_BUILD_DIR)/panda-rust
	chmod 0755 $(PKG_BUILD_DIR)/panda-rust
endef

define Build/Configure
endef

define Build/Compile
endef

# ---------- Install ----------

define Package/panda-rust/install
	$(INSTALL_DIR) $(1)/usr/bin
	$(INSTALL_BIN) $(PKG_BUILD_DIR)/panda-rust $(1)/usr/bin/
	$(INSTALL_DIR) $(1)/etc/init.d
	$(INSTALL_BIN) ./files/etc/init.d/panda-rust $(1)/etc/init.d/
	$(INSTALL_DIR) $(1)/etc/config
	$(INSTALL_CONF) ./files/etc/config/panda-rust $(1)/etc/config/
endef

$(eval $(call BuildPackage,panda-rust))
