'use strict';
'require rpc';
'require fs';
'require baseclass';

var NAME = 'horse';
var CONF = '/etc/horse/config.dae';

/* ── 操作按钮 SVG ── */
var SVG_PLAY    = '<svg viewBox="0 0 16 16" width="13" height="13" fill="currentColor" style="vertical-align:middle"><path d="M3 2.5l10 5.5-10 5.5V2.5z"/></svg>';
var SVG_RESTART = '<svg viewBox="0 0 16 16" width="13" height="13" fill="currentColor" style="vertical-align:middle"><path d="M8 3a5 5 0 1 0 4.546 2.914.5.5 0 0 1 .908-.417A6 6 0 1 1 8 2v1z"/><path d="M8 4.466V.534a.25.25 0 0 1 .41-.192l2.36 1.966c.12.1.12.284 0 .384L8.41 4.658A.25.25 0 0 1 8 4.466z"/></svg>';
var SVG_STOP    = '<svg viewBox="0 0 16 16" width="11" height="11" fill="currentColor" style="vertical-align:middle"><rect x="2.5" y="2.5" width="11" height="11" rx="1"/></svg>';
var SVG_PANEL   = '<svg viewBox="0 0 16 16" width="13" height="13" fill="currentColor" style="vertical-align:middle"><rect x="2" y="2" width="5" height="5" rx="1"/><rect x="9" y="2" width="5" height="5" rx="1"/><rect x="2" y="9" width="5" height="5" rx="1"/><rect x="9" y="9" width="5" height="5" rx="1"/></svg>';
var SVG_SPINNER = '<svg class="jy-spin" viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.5" style="vertical-align:middle"><circle cx="8" cy="8" r="5.5" stroke-opacity=".18"/><path d="M8 2.5A5.5 5.5 0 0 1 13.5 8"/></svg>';

/* ── RPC ── */
var getInitStatus = rpc.declare({ object: 'luci.' + NAME, method: 'getInitStatus', params: ['name'] });
var setInitAction = rpc.declare({ object: 'luci.' + NAME, method: 'setInitAction', params: ['name', 'action'], expect: { result: false } });

/* ── 面板：按 config.dae 自动适配
 *   ① native_api（内嵌 doona / 外部 UI 目录）→ /ui/
 *   ② clash_api（external_ui = zashboard 等）→ /ui/?hostname=&port=&secret=
 *   两种都配置时优先 native_api（它是 honk 的一等控制面）。
 *   doona 不吃 ?hostname/port/secret，zashboard 必须吃（且接 native API 时还要 type=dae），
 *   所以按 ui 目录里 index.html 的指纹判断是哪一种。
 * ── */
var API_INC = '/etc/horse/config.d/api.dae';
var DEFAULT_DATA_DIR = '/var/lib/honk';

function extractBlock(text, key) {
	var idx = text.indexOf(key);
	if (idx === -1) return '';
	var open = text.indexOf('{', idx);
	if (open === -1) return '';
	var depth = 1, i = open + 1;
	while (i < text.length) {
		if (text[i] === '{') depth++;
		else if (text[i] === '}') depth--;
		if (depth === 0) return text.slice(open + 1, i);
		i++;
	}
	return text.slice(open + 1);
}

function parseNativeApi(cfg) {
	var out = { enabled: false, listen: '', secret: '', ui: '' };
	var body = extractBlock(String(cfg || ''), 'native_api');
	if (!body) return out;

	var em = body.match(/enabled\s*:\s*(true|false)/i);
	out.enabled = em ? em[1].toLowerCase() === 'true' : false;

	var lm = body.match(/listen\s*:\s*['"]?([^'",\s}]+)/);
	if (lm) out.listen = lm[1];

	var sm = body.match(/secret\s*:\s*['"]?([^'",\s}]*)/);
	if (sm) out.secret = sm[1];

	var um = body.match(/ui\s*:\s*['"]?([^'",\s}]+)/);
	if (um) out.ui = um[1];

	return out;
}

function parseClashApi(cfg) {
	var out = { controller: '', secret: '', ui: '' };
	var body = extractBlock(String(cfg || ''), 'clash_api');
	if (!body) return out;

	var cm = body.match(/external_controller\s*:\s*['"]?([^'",\s}]+)/);
	if (cm) out.controller = cm[1];

	var sm = body.match(/secret\s*:\s*['"]?([^'",\s}]*)/);
	if (sm) out.secret = sm[1];

	var um = body.match(/external_ui\s*:\s*['"]?([^'",\s}]+)/);
	if (um) out.ui = um[1];

	return out;
}

function parseDataDir(cfg) {
	var body = extractBlock(String(cfg || ''), 'global');
	var m = body ? body.match(/data_dir\s*:\s*['"]?([^'",\s}]+)/) : null;
	return m ? m[1] : DEFAULT_DATA_DIR;
}

/* '0.0.0.0:9527' / '[::]:9527' / '127.0.0.1:9090' / '192.168.1.2:9527' → { host, port }
 * 通配和 loopback 都换成浏览器当前主机名：面板是路由器自己发的，
 * 从 LAN 侧打开时用路由器地址才对（loopback 绑定只能本地访问，这里按老行为兜底）。 */
function listenParts(listen) {
	var idx = listen.lastIndexOf(':');
	var host = idx > 0 ? listen.slice(0, idx) : '0.0.0.0';
	var port = idx >= 0 ? listen.slice(idx + 1) : '9527';
	host = host.replace(/^\[(.*)\]$/, '$1');
	if (!host || host === '0.0.0.0' || host === '::' || host === 'localhost'
	    || host === '::1' || host.indexOf('127.') === 0)
		host = window.location.hostname;
	return { host: host, port: port };
}

/* honk 解析相对 ui/external_ui 的顺序：data_dir → /var/share/honk → cwd。
 * LuCI 里只探前两个，探不到就当 data_dir 下（honk 会在那里建目录/下载）。
 * 'embedded' / 'embedded-lite' 都是二进制内置面板（v0.1.0-beta.4 起多了 lite 版），
 * 一律由 honk 自己在 /ui/ 提供，不走文件系统，别当相对目录去探。 */
function isEmbeddedUi(ui) {
	return /^embedded(-lite)?$/i.test(String(ui || ''));
}

function resolveUiDir(ui, cfg) {
	if (!ui) return '';
	if (isEmbeddedUi(ui)) return 'embedded';
	if (ui.charAt(0) === '/') return ui;
	return parseDataDir(cfg).replace(/\/+$/, '') + '/' + ui;
}

/* doona 的 index.html 带 <meta name="doona-build">；其余（zashboard/metacubexd…）
 * 都是吃 ?hostname=&port=&secret= 的 Clash 系 SPA。
 * 读不到文件时把真实原因带回去（ACL 无权限 / 文件不存在 / 目录里是 dist/ 子目录都会报出来）。 */
function readUiIndex(dir) {
	return fs.read(dir + '/index.html').then(function (html) {
		return { kind: /doona-build/i.test(html) ? 'doona' : 'zashboard' };
	}).catch(function (err) {
		return { error: String((err && err.message) || err || '') };
	});
}

function buildPanelUrl(kind, addr, secret, apiType) {
	var hostPart = addr.host.indexOf(':') !== -1 ? '[' + addr.host + ']' : addr.host;
	if (kind === 'doona')
		return 'http://' + hostPart + ':' + addr.port + '/ui/';

	var query = new URLSearchParams({
		host: addr.host,
		hostname: addr.host,
		port: addr.port,
		secret: secret || '',
	});
	if (apiType === 'dae')
		query.set('type', 'dae');
	return 'http://' + hostPart + ':' + addr.port + '/ui/?' + query.toString();
}

function openUrl(url) {
	setTimeout(function () { window.open(url, '_blank'); }, 0);
}

function openPanel() {
	/* 配置可能在主文件里，也可能在 include 的 api.dae 里，两个都读。 */
	Promise.all([
		fs.read(CONF).catch(function () { return ''; }),
		fs.read(API_INC).catch(function () { return ''; }),
	]).then(function (texts) {
		var text = texts[0] + '\n' + texts[1];

		var nat = parseNativeApi(text);
		if (nat.enabled && nat.listen) {
			if (!nat.ui) {
				alert(_('native_api 已启用但 ui 为空：honk 没有托管面板。'));
				return;
			}

			var addr = listenParts(nat.listen);
			var dir = resolveUiDir(nat.ui, text);

			if (dir === 'embedded') {
				openUrl(buildPanelUrl('doona', addr, nat.secret, 'dae'));
				return;
			}

			readUiIndex(dir).then(function (r) {
				if (r.error) {
					alert(_('读不到 %s/index.html：%s').format(dir, r.error));
					return;
				}
				openUrl(buildPanelUrl(r.kind, addr, nat.secret, 'dae'));
			});
			return;
		}

		var api = parseClashApi(text);
		if (!api.controller) {
			alert(_('面板未配置：config.dae 中未找到 experimental.native_api 或 experimental.clash_api.external_controller'));
			return;
		}
		if (!api.ui) {
			alert(_('clash_api 已配置但 external_ui 为空：honk 没有托管面板。'));
			return;
		}

		var caddr = listenParts(api.controller);
		var cdir = resolveUiDir(api.ui, text);

		readUiIndex(cdir).then(function (r) {
			if (r.error) {
				alert(_('读不到 %s/index.html：%s').format(cdir, r.error));
				return;
			}
			openUrl(buildPanelUrl(r.kind, caddr, api.secret, 'clash'));
		});
	}).catch(function (err) {
		alert(_('读取配置失败：%s').format(err));
	});
}

return baseclass.extend({
	render: function () {

		/* ── 状态徽章 ── */
		var dot = E('span', { style: [
			'display:inline-block;width:7px;height:7px;border-radius:50%;',
			'background:#aaa;flex-shrink:0;transition:background .25s;',
		].join('') });
		var statusText  = E('span', { style: 'font-weight:600;font-size:12px;' }, [_('检测中…')]);
		var statusBadge = E('span', { style: [
			'display:inline-flex;align-items:center;gap:6px;',
			'padding:3px 10px;border-radius:20px;',
			'background:rgba(128,128,128,.12);transition:background .25s;',
		].join('') }, [dot, statusText]);

		/* ── 标题区 ── */
		var titleRow = E('div', { style: 'display:flex;align-items:center;gap:10px;margin-bottom:3px;' }, [
			E('span', { style: 'font-size:20px;font-weight:700;color:var(--jy-title);' }, ['Horse']),
			statusBadge,
		]);
		var subtitle = E('div', { style: 'font-size:12px;font-weight:500;color:var(--jy-muted);margin-bottom:20px;' }, [
			_('基于 Rust eBPF 的高性能透明代理解决方案（honk 引擎）。'),
		]);

		/* ── 指标格子 ── */
		var versionEl = E('div', { style: 'font-size:11px;font-weight:600;line-height:1.6;color:var(--jy-text);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;width:100%;display:block;' }, ['—']);
		var memEl     = E('div', { style: 'font-size:13px;font-weight:700;color:#5cb85c;overflow-wrap:break-word;' }, ['—']);
		var uptimeEl  = E('div', { style: 'font-size:13px;font-weight:700;color:#5cb85c;overflow-wrap:break-word;' }, ['—']);

		var SVG_MEM_ICON    = '<svg viewBox="0 0 16 16" width="12" height="12" style="vertical-align:middle;margin-right:4px;display:inline-block;background:transparent !important"><rect x="2" y="3" width="12" height="10" rx="0.8" fill="none" stroke="currentColor" stroke-width="1"/><rect x="3" y="4" width="2.2" height="8" fill="currentColor"/><rect x="5.6" y="4.5" width="2.2" height="7.5" fill="currentColor" opacity=".8"/><rect x="8.2" y="5" width="2.2" height="7" fill="currentColor" opacity=".6"/></svg>';
		var SVG_UPTIME_ICON = '<svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" style="vertical-align:middle;margin-right:4px;display:inline-block;background:transparent !important"><circle cx="8" cy="8" r="5"/><path d="M8 5v3l2 1.5" stroke-linejoin="round"/><circle cx="8" cy="3" r="0.5" fill="currentColor"/></svg>';
		var SVG_KERNEL_ICON = '<svg viewBox="0 0 16 16" width="12" height="12" fill="currentColor" style="vertical-align:middle;margin-right:4px;display:inline-block;background:transparent !important"><circle cx="8" cy="8" r="2.2"/><circle cx="8" cy="3" r="0.9"/><circle cx="12.5" cy="8" r="0.9"/><circle cx="8" cy="13" r="0.9"/><circle cx="3.5" cy="8" r="0.9"/><line x1="8.8" y1="5" x2="11.5" y2="6.8" stroke="currentColor" stroke-width="0.8" stroke-linecap="round"/><line x1="11.5" y1="9" x2="8.8" y2="11" stroke="currentColor" stroke-width="0.8" stroke-linecap="round"/><line x1="5" y1="11" x2="5" y2="9" stroke="currentColor" stroke-width="0.8" stroke-linecap="round"/><line x1="5" y1="5" x2="5" y2="7" stroke="currentColor" stroke-width="0.8" stroke-linecap="round"/></svg>';

		function mkMetric(label, valueEl, icon) {
			var labelWrap = E('div', { style: 'font-size:11px;font-weight:600;letter-spacing:.03em;color:var(--jy-muted);margin-bottom:6px;display:flex;align-items:center;' });
			if (icon) labelWrap.innerHTML = icon;
			labelWrap.appendChild(document.createTextNode(label));
			return E('div', { style: 'background:var(--jy-bg2);border:1px solid var(--jy-border);border-radius:5px;padding:12px 14px;min-width:0;' }, [
				labelWrap,
				valueEl,
			]);
		}
		var metrics = E('div', { class: 'jy-metrics', style: 'display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-bottom:14px;' }, [
			mkMetric(_('内存占用'), memEl, SVG_MEM_ICON),
			mkMetric(_('运行时间'), uptimeEl, SVG_UPTIME_ICON),
			mkMetric(_('引擎版本'), versionEl, SVG_KERNEL_ICON),
		]);

		/* ── 分割线 ── */
		var divider = E('hr', { style: 'border:none;border-top:1px solid var(--jy-border);margin:0 0 16px;' });

		/* ── 服务区块 ── */
		var toggleThumb = E('span', { style: [
			'position:absolute;top:2px;left:2px;',
			'width:16px;height:16px;border-radius:50%;',
			'background:#fff;',
			'transition:left .18s cubic-bezier(.4,0,.2,1);',
			'box-shadow:0 1px 3px rgba(0,0,0,.28);',
		].join('') });

		var toggleTrack = E('span', { style: [
			'position:relative;display:inline-block;flex-shrink:0;',
			'width:36px;height:20px;border-radius:10px;',
			'background:rgba(128,128,128,.25);',
			'transition:background .18s;cursor:pointer;',
		].join('') }, [toggleThumb]);

		var _toggleOn = false;
		function setToggle(checked) {
			_toggleOn = checked;
			toggleTrack.style.background = checked ? '#27ae60' : 'rgba(128,128,128,.25)';
			toggleThumb.style.left       = checked ? '18px' : '2px';
		}

		toggleTrack.addEventListener('click', function () {
			var next = !_toggleOn;
			setToggle(next);
			setInitAction(NAME, next ? 'enable' : 'disable');
		});

		var serviceSection = E('div', { style: 'margin-bottom:16px;' }, [
			E('div', { style: 'font-size:11px;font-weight:600;letter-spacing:.04em;color:var(--jy-muted);margin-bottom:8px;' }, [_('服务')]),
			E('div', { style: 'display:flex;align-items:center;gap:8px;' }, [
				toggleTrack,
				E('span', { style: 'font-size:13px;cursor:pointer;user-select:none;' }, [_('开机自启')]),
			]),
		]);

		/* ── 状态控制 ── */
		var BTN_DEFS = [
			{ key: 'start',   svg: SVG_PLAY,    label: _('启动'), color: '#27ae60', hover: 'rgba(39,174,96,.10)'  },
			{ key: 'restart', svg: SVG_RESTART,  label: _('重启'), color: '#2980b9', hover: 'rgba(41,128,185,.10)' },
			{ key: 'stop',    svg: SVG_STOP,     label: _('停止'), color: '#c0392b', hover: 'rgba(192,57,43,.10)'  },
			{ key: 'panel',   svg: SVG_PANEL,    label: _('面板'), color: '#8e44ad', hover: 'rgba(142,68,173,.10)' },
			];
		var buttons = {};
		var btnRow  = E('div', { class: 'jy-btnrow', style: 'display:flex;gap:8px;flex-wrap:wrap;' });

		BTN_DEFS.forEach(function (def) {
			var btn = E('button', {
				style: [
					'display:inline-flex;align-items:center;gap:6px;',
					'padding:7px 16px;border:1px solid ' + def.color + ';border-radius:5px;',
					'font-size:13px;font-family:inherit;font-weight:500;',
					'cursor:pointer;color:' + def.color + ';background:transparent;',
					'transition:background .15s,transform .1s,opacity .15s;opacity:.45;',
				].join(''),
				disabled: true,
			});
			btn._svg   = def.svg;
			btn._label = def.label;
			btn._color = def.color;
			btn._hover = def.hover;
			btn.innerHTML = def.svg + ' ' + def.label;
			btn.addEventListener('mouseenter', function () { if (!btn.disabled) btn.style.background = def.hover; });
			btn.addEventListener('mouseleave', function () { btn.style.background = 'transparent'; });
			btn.addEventListener('mousedown',  function () { if (!btn.disabled) btn.style.transform = 'scale(.97)'; });
			btn.addEventListener('mouseup',    function () { btn.style.transform = ''; });
			buttons[def.key] = btn;
			btnRow.appendChild(btn);
		});

		var ctrlSection = E('div', {}, [
			E('div', { style: 'font-size:11px;font-weight:600;letter-spacing:.04em;color:var(--jy-muted);margin-bottom:8px;' }, [_('状态控制')]),
			btnRow,
		]);

		var card = E('div', {}, [titleRow, subtitle, metrics, divider, serviceSection, ctrlSection]);

		/* ── Uptime ── */
		var uptimeTimer = null, uptimeAnchor = 0;
		function pad(n) { return n < 10 ? '0' + n : '' + n; }
		function fmtUptime() {
			var s   = Math.max(0, Math.floor((Date.now() - uptimeAnchor) / 1000));
			var y   = Math.floor(s / 31536000);
			var d   = Math.floor((s % 31536000) / 86400);
			var h   = Math.floor((s % 86400) / 3600);
			var m   = Math.floor((s % 3600) / 60);
			var sec = s % 60;
			var out = '';
			if (y) out += y + _('年') + ' ';
			if (d || y) out += d + _('天') + ' ';
			return out + pad(h) + ':' + pad(m) + ':' + pad(sec);
		}
		function startUptime(secs) {
			uptimeAnchor = Date.now() - (secs > 0 ? secs * 1000 : 0);
			uptimeEl.textContent = fmtUptime();
			if (uptimeTimer === null) uptimeTimer = setInterval(function () {
				if (!document.body.contains(card)) { clearInterval(uptimeTimer); uptimeTimer = null; return; }
				uptimeEl.textContent = fmtUptime();
			}, 1000);
		}
		function stopUptime() {
			clearInterval(uptimeTimer); uptimeTimer = null; uptimeEl.textContent = '—';
		}

		/* ── 状态管理 ── */
		var lastRunning     = null;
		var actionInFlight  = false;
		var fastPollTimer   = null;
		var statusPending   = false;
		var lastActionTime  = 0;
		var ACTION_COOLDOWN = 1500;

		function applyButtonStates(running, installed) {
			if (actionInFlight) return;
			var dis = { start: running, restart: !running, stop: !running };
			Object.keys(buttons).forEach(function (k) {
				var b   = buttons[k];
				var off = !installed || dis[k];
				b.disabled         = off;
				b.style.opacity    = off ? '.45' : '1';
				b.style.cursor     = off ? 'not-allowed' : 'pointer';
				b.style.background = 'transparent';
				b.innerHTML = b._svg + ' ' + b._label;
			});
		}
		function lockAllButtons() {
			Object.keys(buttons).forEach(function (k) {
				var b = buttons[k];
				b.disabled = true; b.style.opacity = '.45'; b.style.cursor = 'not-allowed';
			});
		}

		var BADGE = {
			running: { dot: '#62c462', bg: 'rgba(39,174,96,.16)',  text: _('运行中'),  color: '#62c462', anim: 'jy-blink 2s ease-in-out infinite' },
			stopped: { dot: '#e05c58', bg: 'rgba(192,57,43,.16)',  text: _('未运行'),  color: '#e87370', anim: 'none' },
			working: { dot: '#f0ad4e', bg: 'rgba(243,156,18,.14)', text: _('操作中…'), color: '#f0ad4e', anim: 'none' },
		};
		function setBadge(state) {
			var c = BADGE[state] || BADGE.stopped;
			dot.style.background         = c.dot;
			dot.style.animation          = c.anim;
			statusBadge.style.background = c.bg;
			statusText.textContent       = c.text;
			statusText.style.color       = c.color;
		}

		function applyStatus(data) {
			var st        = (data && data[NAME]) || {};
			var running   = !!st.running;
			var installed = !!st.version;

			var vText = st.version || _('未安装');
			versionEl.textContent = vText;
			versionEl.title = vText;

			setToggle(!!st.enabled);

			setBadge(running ? 'running' : 'stopped');
			if (running) {
				startUptime(typeof st.uptime === 'number' ? st.uptime : 0);
				memEl.textContent = (st.mem && String(st.mem) !== '0') ? st.mem + ' MB' : '—';
			} else {
				if (lastRunning !== false) { stopUptime(); memEl.textContent = '—'; }
			}
			lastRunning = running;
			applyButtonStates(running, installed);
		}

		function stopFastPoll() {
			if (fastPollTimer) { clearInterval(fastPollTimer); fastPollTimer = null; }
		}
		function waitForState(expectedRunning, timeoutMs) {
			stopFastPoll();
			var deadline = Date.now() + (timeoutMs || 10000);
			fastPollTimer = setInterval(function () {
				if (!document.body.contains(card)) { stopFastPoll(); return; }
				if (Date.now() > deadline) {
					stopFastPoll(); actionInFlight = false; lastActionTime = Date.now();
					L.resolveDefault(getInitStatus(NAME), {}).then(applyStatus);
					return;
				}
				L.resolveDefault(getInitStatus(NAME), {}).then(function (data) {
					var st = (data && data[NAME]) || {};
					if (!!st.running === expectedRunning) {
						stopFastPoll(); actionInFlight = false; lastActionTime = Date.now();
						// honk 启动后内存爬坡要 5-8s 才稳定（实测 t+1s≈9MB → t+8s≈57MB）。
						// 只延迟 1.5s 重拉一次拿到的仍是低值。改为追赶轮询：
						// 每 1.5s 拉一次并立即渲染，直到读数稳定（连续两次差 <1MB）
						// 或拉满 6 次（9s），用户看到的是内存从低值爬升到真实值。
						var settleTries = 0, lastMem = null, settleTimer = null;
						settleTimer = setInterval(function () {
							if (!document.body.contains(card)) { clearInterval(settleTimer); return; }
							settleTries++;
							L.resolveDefault(getInitStatus(NAME), {}).then(function (data) {
								var st2 = (data && data[NAME]) || {};
								applyStatus(data);
								if (settleTries >= 6) { clearInterval(settleTimer); return; }
								var m = parseFloat(st2.mem);
								if (lastMem !== null && m > 0 && Math.abs(m - lastMem) < 1) {
									clearInterval(settleTimer);
								}
								lastMem = m;
							});
						}, 1500);
					}
				});
			}, 400);
		}

		function bindAction(key, action) {
			buttons[key].addEventListener('click', function () {
				if (actionInFlight) return;
				if (Date.now() - lastActionTime < ACTION_COOLDOWN) return;
				actionInFlight = true;
				stopFastPoll();
				lockAllButtons();
				buttons[key].innerHTML = SVG_SPINNER + ' ' + buttons[key]._label + '…';
				setBadge('working');
				setInitAction(NAME, action)
					.then(function (ok) {
						if (!ok) console.warn('[horse] action "' + action + '" returned false');
						if (action === 'restart') {
							var phase2done = false;
							fastPollTimer = setInterval(function () {
								if (phase2done) return;
								L.resolveDefault(getInitStatus(NAME), {}).then(function (data) {
									var st = (data && data[NAME]) || {};
									if (!st.running || phase2done) {
										stopFastPoll();
										if (!phase2done) { phase2done = true; waitForState(true, 10000); }
									}
								});
							}, 400);
							setTimeout(function () {
								if (!phase2done) { phase2done = true; stopFastPoll(); waitForState(true, 10000); }
							}, 5000);
						} else {
							waitForState(action === 'start', 8000);
						}
					})
					.catch(function (err) {
						console.error('[horse] RPC error:', err);
						actionInFlight = false; lastActionTime = Date.now();
						L.resolveDefault(getInitStatus(NAME), {}).then(applyStatus);
					});
			});
		}
		bindAction('start',   'start');
		bindAction('restart', 'restart');
		bindAction('stop',    'stop');
		buttons['panel'].addEventListener('click', openPanel);

		function refresh() {
			if (statusPending || actionInFlight) return;
			statusPending = true;
			return L.resolveDefault(getInitStatus(NAME), {}).then(function (data) {
				statusPending = false; applyStatus(data);
			}, function () { statusPending = false; });
		}
		refresh();

		// 自管理轮询：不依赖 LuCI poll 模块，避免部分版本上 poll 失效
		// 导致内存等指标不自动更新（需手动刷新页面才准）。
		var autoTimer = setInterval(function () {
			if (!document.body.contains(card)) { clearInterval(autoTimer); return; }
			refresh();
		}, 3000);

		return card;
	},
});
