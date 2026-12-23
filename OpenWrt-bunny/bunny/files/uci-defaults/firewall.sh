#!/bin/sh

. "$IPKG_INSTROOT/etc/bunny/scripts/include.sh"

uci -q batch <<-EOF > /dev/null
	del firewall.bunny
	set firewall.bunny=include
	set firewall.bunny.type=script
	set firewall.bunny.path=$FIREWALL_INCLUDE_SH
	set firewall.bunny.fw4_compatible=1
	commit firewall
EOF
