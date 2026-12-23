'use strict';
'require baseclass';
'require rpc';

var callCpuInfo = rpc.declare({
	object: 'cputemp',
	method: 'info'
});

/* index.js 每轮 poll 都会调 load()+render()，本卡片内容随之整张重建，
 * 所以这里只保留一个重试定时器，不缓存任何节点 */
var retryTimer = null;

function fmtMhz(mhz) {
	return (mhz >= 1000) ? '%.2f GHz'.format(mhz / 1000) : '%.0f MHz'.format(mhz);
}

/* 空载时利用率常在 0.1~0.5%，取整成 0% 会让人以为读不到数据；
 * 1% 以下保留一位小数，1% 以上取整 */
function fmtPct(p) {
	return (p < 1) ? '%.1f%%'.format(p) : '%d%%'.format(Math.round(p));
}

function valueRow(label, value, title) {
	return E('tr', { 'class': 'tr' }, [
		E('td', { 'class': 'td left', 'width': '33%' }, label),
		E('td', { 'class': 'td left', 'title': title || '' }, value)
	]);
}

/* 与 20_memory.js 里的 progressbar() 同构：浅灰底 + 主题蓝条，
 * 文字由 CSS 的 .cbi-progressbar::after { content: attr(title) } 居中显示在条上。
 * warn 为真时内层条改橙红——温度用得到，只靠内联 background 覆盖主题色，
 * 不动主题 CSS */
function progressbar(value, max, text, warn) {
	var vn = parseFloat(value) || 0,
	    mn = parseFloat(max) || 100,
	    pc = Math.floor((100 / mn) * vn);

	if (pc < 0) pc = 0;
	if (pc > 100) pc = 100;

	var bar = E('div', { 'style': 'width:%.2f%%'.format(pc) });

	if (warn)
		bar.style.background = '#e67e22';

	return E('div', {
		'class': 'cbi-progressbar',
		'title': text || ''
	}, bar);
}

/* 温度条满格取 100°C（各家 Tjmax 的公共下限），超过 75%（75°C）条体转橙红提示 */
var TEMP_FULL = 100, TEMP_WARN = 0.75;

/* 读不到温度就整行不渲染，不留"不可用"占位行 */
function tempRow(data) {
	var best = (data && data.best) ? data.best : null,
	    title, text;

	if (!best)
		return null;

	text = '%.1f °C / %d °C (%d%%)'.format(best.temp, TEMP_FULL,
		Math.floor(100 * best.temp / TEMP_FULL));

	title = '%s (%s)'.format(best.type, best.zone);

	return valueRow(_('CPU Temperature'),
		progressbar(best.temp, TEMP_FULL, text, (best.temp / TEMP_FULL) >= TEMP_WARN),
		title);
}

/* 网卡温度：后端按 netdev 反查 hwmon，没有传感器的网卡返回空数组，此处整行隐藏。
 * 量程优先用 /sys 报的 crit/max（i350 是 110°C），没有才退回 100°C；
 * 网卡常年 70~80°C 属正常，橙色阈值放到 85% 免得一直是告警色 */
var NIC_WARN = 0.85;

function nicRow(data) {
	var nets = (data && data.net) ? data.net : null,
	    hot, full, text, title, desc;

	if (!nets || nets.length == 0)
		return null;

	hot = nets[0];

	for (var i = 1; i < nets.length; i++)
		if (nets[i].temp > hot.temp)
			hot = nets[i];

	full = (hot.crit > 0) ? hot.crit : TEMP_FULL;

	text = '%.1f °C / %d °C (%d%%)'.format(hot.temp, Math.round(full),
		Math.floor(100 * hot.temp / full));

	/* title 列出所有网卡明细，多网卡时主行只显示最热的那一张 */
	title = nets.map(function(n) {
		desc = n.name || '';

		if (n.label)
			desc += (desc ? ' ' : '') + n.label;

		return '%s (%s) %.1f °C%s'.format(n.iface, desc, n.temp,
			n.crit > 0 ? ' / %d °C'.format(Math.round(n.crit)) : '');
	}).join(' · ');

	return valueRow(_('NIC Temperature'),
		progressbar(hot.temp, full, text, (hot.temp / full) >= NIC_WARN),
		title);
}

/* 第二行照 ESXi 的算法：总容量 = 逻辑核数 × 单核上限，已占用 = 利用率 × 总容量。
 * 不再拿"频率 / 上限"冒充负载 —— schedutil 空闲时全核钉在最低档，那样必然
 * 显示 39%，看着像 CPU 忙了四成，实际利用率接近 0 */
function usageRow(data) {
	var freq = (data && data.freq) ? data.freq : null,
	    usage = (data && data.usage != null) ? data.usage : null,
	    title = '', cap = 0, text;

	if (usage == null)
		return valueRow(_('CPU Usage'), _('not available'), '');

	if (freq && freq.cores && freq.cores.length > 0) {
		title = freq.cores.map(function(c) {
			return '%s %s'.format(c.cpu, fmtMhz(c.mhz));
		}).join(' · ');

		/* 没有 limit 的机器（ARM 老内核无 cpufreq）就没有总容量，只报百分比 */
		if (freq.limit && freq.limit.max > 0) {
			cap = freq.cores.length * freq.limit.max;

			title += '  (%s × %d = %s)'.format(fmtMhz(freq.limit.max),
				freq.cores.length, fmtMhz(cap));
		}
	}

	if (cap > 0)
		text = '%s / %s (%s)'.format(fmtMhz(Math.round(cap * usage / 100)),
			fmtMhz(cap), fmtPct(usage));
	else
		text = fmtPct(usage);

	return valueRow(_('CPU Usage'), progressbar(usage, 100, text, false), title);
}

/* 所有 include 卡片都是同一个父节点的相邻兄弟（view.js 把 render 结果的
 * cbi-section 数组一次性塞进 #view），System 排在 10_system.js，必然是第一个。
 * 所以只认结构：不从文案、不从 id 定位，25.12 模板里 div.includes 是个空占位 */
function firstSection(parent) {
	for (var n = parent.firstElementChild; n; n = n.nextElementSibling) {
		if (n.nodeType == 1 && n.classList && n.classList.contains('cbi-section'))
			return n;
	}

	return null;
}

function placeSection(holder) {
	var section = (holder && holder.closest) ? holder.closest('div.cbi-section') : null;

	if (!section || !section.parentNode)
		return false;

	var sys = firstSection(section.parentNode);

	if (!sys || sys === section)
		return false;

	/* 已经在 System 卡片后面就别动，避免每轮 poll 反复触发 DOM 操作 */
	if (sys.nextElementSibling === section)
		return true;

	section.parentNode.insertBefore(section, sys.nextElementSibling);
	return true;
}

/* 字节数 / 速率单位换算：1024 进制，字节级不带小数，往上保留两位 */
function fmtUnit(value, units) {
	var i = 0, v = value;

	while (v >= 1024 && i < units.length - 1) {
		v /= 1024;
		i++;
	}

	return (i == 0) ? '%d %s'.format(Math.round(v), units[i]) : '%.2f %s'.format(v, units[i]);
}

function fmtBytes(bytes) {
	return fmtUnit(bytes, [ 'B', 'KB', 'MB', 'GB', 'TB' ]);
}

/* 速率统一用 bit 单位（Mbit/s），和网口带宽（千兆/2.5G）同一个口径，
 * 避免 B/s 与 MB/s 混在一行里不好读。数值大时进位到 Gbps，
 * 小于 1 Mbps 退到 Kbps —— 家用宽带空载时几十 KB/s 的量级，
 * 显示成 "0.59 Mbps" 精度太粗，Kbps 才看得清。 */
function fmtMbps(mbps) {
	if (mbps >= 1000)
		return '%.2f Gbps'.format(mbps / 1000);

	if (mbps >= 100)
		return '%.0f Mbps'.format(mbps);

	if (mbps >= 10)
		return '%.1f Mbps'.format(mbps);

	if (mbps >= 1)
		return '%.2f Mbps'.format(mbps);

	return '%.0f Kbps'.format(mbps * 1000);
}

/* 有链路速率时按网口上限画进度条（满格 = 该口线速），读不到就退回纯文本 */
function rateRow(label, bps, speedMbps, title) {
	var cur = bps * 8 / 1000000,	/* B/s -> Mbit/s */
	    text;

	if (!(speedMbps > 0))
		return valueRow(label, fmtMbps(cur), title);

	text = '%s / %s (%d%%)'.format(fmtMbps(cur), fmtMbps(speedMbps),
		Math.floor(100 * cur / speedMbps));

	/* 接近线速时条体转橙（80% 以上），和温度行的告警色语义一致 */
	return valueRow(label, progressbar(cur, speedMbps, text, (cur / speedMbps) >= 0.8), title);
}

/* 上下行速率：后端读默认路由接口的 rx/tx_bytes 算差值，拿不到（首次采样、
 * 没有默认路由）就返回空数组，两行都不渲染 —— 和温度行同一条规则。
 * 进度条满格取该网口的链路速率（speed_mbps），title 显示接口名、线速
 * 与该接口自启动以来的累计流量（累计仍按字节） */
function ioRows(data) {
	var io = (data && data.net_io) ? data.net_io : null,
	    title;

	if (!io)
		return [];

	title = '%s · %s↓ %s ↑ %s'.format(io.iface,
		(io.speed_mbps > 0) ? fmtMbps(io.speed_mbps) + ' link · ' : '',
		fmtBytes(io.rx_total), fmtBytes(io.tx_total));

	return [
		rateRow(_('Download Speed'), io.rx_bps, io.speed_mbps, title),
		rateRow(_('Upload Speed'), io.tx_bps, io.speed_mbps, title)
	];
}

return baseclass.extend({
	title: _('CPU'),

	load: function() {
		return L.resolveDefault(callCpuInfo(), {});
	},

	render: function(data) {
		var rows = [ tempRow(data), nicRow(data), usageRow(data) ]
			.concat(ioRows(data))
			.filter(function(r) {
				return r != null;
			});

		var holder = E('table', { 'class': 'table' }, rows);

		/* 首次 render 时自己的卡片可能还没挂进文档，下一轮事件循环再定位一次 */
		if (!placeSection(holder)) {
			setTimeout(function() { placeSection(holder); }, 0);

			if (!retryTimer) {
				var tries = 0;

				retryTimer = setInterval(function() {
					if (placeSection(holder) || ++tries > 30) {
						clearInterval(retryTimer);
						retryTimer = null;
					}
				}, 200);
			}
		}

		return holder;
	}
});
