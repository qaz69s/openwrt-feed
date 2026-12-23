#!/bin/sh

. "$IPKG_INSTROOT/etc/bunny/scripts/include.sh"

# since v1.0.2

section_placeholder=$(uci -q get bunny.placeholder); [ -z "$section_placeholder" ] && uci set bunny.placeholder="placeholder"

# since v1.1.0

proxy_bypass_china_mainland_ip=$(uci -q get bunny.proxy.bypass_china_mainland_ip)
proxy_bypass_china_mainland_ip6=$(uci -q get bunny.proxy.bypass_china_mainland_ip6)
[ -z "$proxy_bypass_china_mainland_ip6" ] && uci set bunny.proxy.bypass_china_mainland_ip6=$proxy_bypass_china_mainland_ip

routing_tproxy_fw_mask=$(uci -q get bunny.routing.tproxy_fw_mask); [ -z "$routing_tproxy_fw_mask" ] && uci set bunny.routing.tproxy_fw_mask=0xFF
routing_tun_fw_mask=$(uci -q get bunny.routing.tun_fw_mask); [ -z "$routing_tun_fw_mask" ] && uci set bunny.routing.tun_fw_mask=0xFF

procd=$(uci -q get bunny.procd); [ -z "$procd" ] && {
	uci set bunny.procd=procd
	uci set bunny.procd.fast_reload=$(uci -q get bunny.config.fast_reload)
	uci del bunny.config.fast_reload
}

# commit
uci commit bunny

# enable autostart and start service
/etc/init.d/bunny enable
/etc/init.d/bunny start

# exit with 0
exit 0
