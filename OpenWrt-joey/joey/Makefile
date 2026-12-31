# SPDX-License-Identifier: AGPL-3.0-only
#
# Copyright (C) 2025 luci-app-joey contributors

include $(TOPDIR)/rules.mk

PKG_NAME:=joey
PKG_VERSION:=2.1.3
PKG_RELEASE:=10

PKG_SOURCE_PROTO:=git
# qaz69s/dae tidal branch: upstream v2.1.3 + native tsubasa:// and tidal:// outbounds
PKG_SOURCE_URL:=https://github.com/qaz69s/dae.git
PKG_SOURCE_VERSION:=a3dfc44274f2adaa9879051bb6e80c468f0fb255
PKG_MIRROR_HASH:=skip

# tsubasa dependency is PolyForm-Noncommercial-1.0.0: noncommercial use only
PKG_LICENSE:=AGPL-3.0-only PolyForm-Noncommercial-1.0.0
PKG_LICENSE_FILE:=LICENSE
PKG_MAINTAINER:=luci-app-joey contributors

PKG_BUILD_DEPENDS:=golang/host bpf-headers
PKG_BUILD_PARALLEL:=1
PKG_BUILD_FLAGS:=no-mips16

GO_PKG:=github.com/daeuniverse/dae
GO_PKG_EXCLUDES:=control/kern/tests
GO_PKG_LDFLAGS_X:= \
	$(GO_PKG)/cmd.Version=$(PKG_VERSION)-tidal \
	$(GO_PKG)/common/consts.MaxMatchSetLen_=1024
GO_PKG_TAGS:=trace

include $(INCLUDE_DIR)/package.mk
include $(INCLUDE_DIR)/bpf.mk
include $(TOPDIR)/feeds/packages/lang/golang/golang-package.mk

# dae v2.1.3 needs go >= 1.27; SDK ships 1.26, let go fetch the newer toolchain
GO_PKG_BUILD_VARS += GOTOOLCHAIN=go1.27.5

define Package/joey
  SECTION:=net
  CATEGORY:=Network
  SUBMENU:=Web Servers/Proxies
  TITLE:=Joey - dae eBPF transparent proxy
  URL:=https://github.com/daeuniverse/dae
  # Requires KERNEL_DEBUG_INFO_BTF and KERNEL_BPF_EVENTS
  DEPENDS:=$(GO_ARCH_DEPENDS) $(BPF_DEPENDS) \
    +ca-bundle +curl +jsonfilter +kmod-sched-core +kmod-sched-bpf \
    +kmod-veth +v2ray-geoip +v2ray-geosite
endef

define Package/joey/description
  Builds the dae eBPF transparent proxy binary and installs it as
  /usr/bin/dae together with a procd init script and UCI configuration.
  Install luci-app-joey for the web interface.
endef

define Package/joey/conffiles
/etc/joey/config.dae
/etc/config/joey
endef

joey_CFLAGS:= \
	-O2 -Wall -Werror \
	-DMAX_MATCH_SET_LEN=1024 \
	-I$(BPF_HEADERS_DIR)/tools/lib \
	-I$(BPF_HEADERS_DIR)/arch/$(BPF_KARCH)/include/asm/mach-generic

define Build/Compile
	( \
		export \
		$(GO_GENERAL_BUILD_CONFIG_VARS) \
		$(GO_PKG_BUILD_CONFIG_VARS) \
		$(GO_PKG_BUILD_VARS) \
		BPF_CLANG="$(CLANG)" \
		BPF_STRIP_FLAG="-strip=$(LLVM_STRIP)" \
		BPF_CFLAGS="$(joey_CFLAGS)" \
		BPF_TARGET="bpfel,bpfeb" \
		BPF_TRACE_TARGET="$(GO_ARCH)" ; \
		go generate $(PKG_BUILD_DIR)/control/control.go ; \
		go generate $(PKG_BUILD_DIR)/trace/trace.go ; \
		$(call GoPackage/Build/Compile) ; \
	)
endef

define Package/joey/install
	$(INSTALL_DIR) $(1)/usr/bin
	$(INSTALL_BIN) $(GO_PKG_BUILD_BIN_DIR)/dae $(1)/usr/bin/dae

	$(INSTALL_DIR) $(1)/etc/joey
	$(INSTALL_CONF) $(PKG_BUILD_DIR)/example.dae $(1)/etc/joey/
	$(INSTALL_CONF) $(CURDIR)/files/joey.dae $(1)/etc/joey/config.dae

	$(INSTALL_DIR) $(1)/etc/config
	$(INSTALL_CONF) $(CURDIR)/files/joey.config $(1)/etc/config/joey

	$(INSTALL_DIR) $(1)/etc/init.d
	$(INSTALL_BIN) $(CURDIR)/files/joey.init $(1)/etc/init.d/joey

	$(INSTALL_DIR) $(1)/usr/share/joey
	$(INSTALL_BIN) $(CURDIR)/files/joey.selection $(1)/usr/share/joey/selection.sh
	$(INSTALL_DATA) $(CURDIR)/files/joey.api $(1)/usr/share/joey/api.sh

	$(INSTALL_DIR) $(1)/usr/share/dae
	$(LN) ../v2ray/geoip.dat $(1)/usr/share/dae/geoip.dat
	$(LN) ../v2ray/geosite.dat $(1)/usr/share/dae/geosite.dat
endef

$(eval $(call GoBinPackage,joey))
$(eval $(call BuildPackage,joey))
