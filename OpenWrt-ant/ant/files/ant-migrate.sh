#!/bin/sh
# 从早期「客户端版 ant」的 UCI 迁移到「服务端版 ant」。
#
# 背景：ant 最初误发过一版 AnyTLS 客户端，配置节叫 config ant 'main'，
# 字段是 listen(addr:port) / server / ca / insecure / min_idle …；
# 现在服务端版的节叫 config ant 'server'，字段是 listen(仅地址) + port。
# /etc/config/ant 是 conffile，升级时不会被覆盖，所以必须显式迁移，
# 否则 LuCI 的 NamedSection 找不到 'server' 节 → 页面只剩标题、没有选项。
#
# 幂等：已有 'server' 节就直接退出。

[ -n "${IPKG_INSTROOT}" ] && exit 0

# 已有服务端节 → 只需清掉旧客户端遗留节，然后退出
if [ -n "$(uci -q get ant.server)" ]; then
	if [ -n "$(uci -q get ant.main)" ]; then
		uci -q delete ant.main
		uci -q commit ant
		logger -t ant "已清理旧客户端配置节 ant.main"
	fi
	exit 0
fi

old_enabled="$(uci -q get ant.main.enabled)"
old_password="$(uci -q get ant.main.password)"
old_sni="$(uci -q get ant.main.sni)"
old_listen="$(uci -q get ant.main.listen)"

addr="0.0.0.0"
port="8443"

case "$old_listen" in
	*:*)
		a="${old_listen%:*}"
		p="${old_listen##*:}"
		case "$a" in
			# 旧客户端默认是 127.0.0.1:1080，对服务端没有意义
			""|127.0.0.1|::1|localhost) a="0.0.0.0"; p="8443" ;;
		esac
		case "$a" in *:*|*"["*) a="0.0.0.0" ;; esac
		case "$p" in ''|*[!0-9]*) p="8443" ;; esac
		addr="$a"
		port="$p"
		;;
esac

uci -q delete ant.main

uci -q set ant.server='ant'
uci -q set ant.server.enabled="${old_enabled:-0}"
uci -q set ant.server.listen="$addr"
uci -q set ant.server.port="$port"
uci -q set ant.server.manage_firewall='1'
uci -q set ant.server.log_level='info'
[ -n "$old_password" ] && uci -q set ant.server.password="$old_password"
[ -n "$old_sni" ]      && uci -q set ant.server.sni="$old_sni"

uci -q commit ant

logger -t ant "已把配置迁移为服务端格式（listen=${addr} port=${port}）"
exit 0
