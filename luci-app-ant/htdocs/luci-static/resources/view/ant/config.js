// SPDX-License-Identifier: Apache-2.0
// Ant — 配置页（AnyTLS 服务端）

'use strict';
'require form';
'require poll';
'require rpc';
'require ui';
'require uci';
'require view';

const callGetStatus = rpc.declare({
	object: 'luci.ant',
	method: 'getStatus',
	expect: {}
});

/* 复制到剪贴板（带降级） */
function copyText(text, btn) {
	var done = function() {
		var orig = btn.textContent;
		btn.textContent = '已复制 ✓';
		setTimeout(function() { btn.textContent = orig; }, 1500);
	};
	if (navigator.clipboard) {
		navigator.clipboard.writeText(text).then(done);
	} else {
		var t = document.createElement('textarea');
		t.value = text;
		document.body.appendChild(t);
		t.select();
		document.execCommand('copy');
		document.body.removeChild(t);
		done();
	}
}

/* 一行分享链接：标签 + 只读框 + 复制按钮。
   secret=true 时默认用星号遮住内容（URI 里带密码），点「显示」才明文。 */
function shareRow(label, value, secret) {
	var MASK = '********************************';
	var fieldStyle = 'flex:1;min-width:0;font-family:var(--bs-font-monospace,monospace);font-size:.75em';

	var field = E('input', {
		'type': 'text',
		'readonly': '',
		'value': secret ? MASK : value,
		'style': fieldStyle,
		'spellcheck': 'false',
		'click': function(ev) { ev.currentTarget.select(); }
	});

	var btns = [];

	if (secret) {
		var shown = false;
		btns.push(E('button', {
			'class': 'btn cbi-button',
			'style': 'margin-left:.375rem;white-space:nowrap',
			'title': '显示 / 隐藏',
			'click': function(ev) {
				ev.preventDefault();
				shown = !shown;
				field.value = shown ? value : MASK;
				ev.currentTarget.textContent = shown ? '隐藏' : '显示';
			}
		}, '显示'));
	}

	btns.push(E('button', {
		'class': 'btn cbi-button',
		'style': 'margin-left:.375rem;white-space:nowrap',
		'title': '复制',
		'click': function(ev) { ev.preventDefault(); copyText(value, ev.currentTarget); }
	}, '复制'));

	return E('div', { 'style': 'margin:.35em 0' }, [
		E('div', { 'style': 'font-size:.8em;opacity:.7;margin-bottom:.15em' }, label),
		E('div', { 'style': 'display:flex;align-items:center' }, [field].concat(btns))
	]);
}

return view.extend({
	render: function() {
		var m, s, o;

		m = new form.Map('ant', 'Ant', '基于anytls-zig的AnyTLS 服务端。');

		// ── 状态栏（kiwi/sheep 风格）──────────────────────────
		s = m.section(form.TypedSection);
		s.anonymous = true;
		s.render = function() {
			function renderStatusHTML(st) {
				var spanTemp = '<em><span style="color:%s"><strong>%s</strong></span></em>';
				var html = st.running
					? String.format(spanTemp, 'var(--bs-success, green)', 'Ant 运行中')
					: String.format(spanTemp, 'var(--bs-danger, red)', 'Ant 未运行');
				var extra = [];
				if (st.running) {
					if (st.version) extra.push('v' + st.version);
					if (st.uptime)  extra.push('已运行 ' + st.uptime);
				}
				if (extra.length)
					html += ' <span style="opacity:.7">（' + extra.join('，') + '）</span>';
				return html;
			}
			function checkStatus() {
				return L.resolveDefault(callGetStatus(), {}).then(function(st) {
					var el = document.getElementById('ant-cfg-status');
					if (el) el.innerHTML = renderStatusHTML(st);
				});
			}
			poll.add(checkStatus, 5);
			checkStatus();
			return E('div', { 'class': 'cbi-section' }, [
				E('p', { id: 'ant-cfg-status' }, '收集状态中…')
			]);
		};

		// ── 基础设置 ────────────────────────────────────────
		s = m.section(form.NamedSection, 'server', 'ant', '基础设置');
		s.anonymous = false;
		s.addremove = false;

		o = s.option(form.Flag, 'enabled', '启用服务',
			'开启后 Ant 将随系统自动启动。');
		o.default = '0';
		o.rmempty = false;

		o = s.option(form.Value, 'listen', '监听地址',
			':: 同时监听 IPv4 与 IPv6（双栈，推荐）；0.0.0.0 仅 IPv4；也可填具体地址。');
		o.datatype = 'or(ip4addr,ip6addr)';
		o.default = '::';
		o.rmempty = false;

		o = s.option(form.Value, 'port', '监听端口');
		o.datatype = 'range(1,65535)';
		o.default = '8443';
		o.rmempty = false;

		o = s.option(form.Value, 'password', '密码');
		o.password = true;
		o.rmempty = false;
		o.renderWidget = function(section_id, option_index, cfgvalue) {
			var origNode = form.Value.prototype.renderWidget.call(this, section_id, option_index, cfgvalue);

			var genBtn = E('button', {
				'class': 'btn cbi-button',
				'style': 'margin-left:.375rem;white-space:nowrap',
				'title': '生成 32 字节随机密码（Base64）',
				'click': function(ev) {
					ev.preventDefault();
					var raw = new Uint8Array(32);
					crypto.getRandomValues(raw);
					var b64 = btoa(String.fromCharCode.apply(null, raw));
					var input = origNode.querySelector('input[type="password"], input[type="text"]');
					if (input) {
						input.value = b64;
						input.dispatchEvent(new Event('input', { bubbles: true }));
						input.dispatchEvent(new Event('change', { bubbles: true }));
					}
				}
			}, '随机生成');

			return E('div', { 'style': 'display:flex;align-items:center' }, [origNode, genBtn]);
		};

		o = s.option(form.Flag, 'manage_firewall', '自动开放防火墙',
			'自动开放对应的端口。');
		o.default = '1';
		o.rmempty = false;

		// ── 分享信息 ────────────────────────────────────────
		s = m.section(form.NamedSection, 'server', 'ant', '分享信息',
			'仅用于生成分享链接，不影响服务端运行（客户端据此填写 SNI）。');
		s.anonymous = false;
		s.addremove = false;

		o = s.option(form.Value, 'sni', 'SNI',
			'客户端连接时使用的 SNI，留空则不出现在分享链接里。');
		o.datatype = 'hostname';
		o.placeholder = 'example.com';
		o.optional = true;

		o = s.option(form.Value, 'public_host', '公网地址',
			'生成分享链接用的地址 / 域名。留空则尝试使用 WAN IPv4，仍取不到时用监听地址。');
		o.placeholder = 'node.example.com';
		o.optional = true;

		// ── 证书与高级 ──────────────────────────────────────
		s = m.section(form.NamedSection, 'server', 'ant', '证书与高级');
		s.anonymous = false;
		s.addremove = false;

		o = s.option(form.Value, 'cert', '证书文件',
			'PEM 证书路径（支持 RSA / ECDSA P-256/P-384 / Ed25519）。留空则启动时自动生成自签名 ECDSA 证书。');
		o.placeholder = '/etc/ant/cert.pem';
		o.optional = true;

		o = s.option(form.Value, 'key', '私钥文件',
			'与证书配对的 PEM 私钥；与证书必须同时填写或同时留空。');
		o.placeholder = '/etc/ant/key.pem';
		o.optional = true;

		o = s.option(form.Value, 'padding_scheme', 'Padding Scheme 文件',
			'可选：自定义 padding scheme 文件（与 anytls-go 格式一致），留空用内置默认方案。');
		o.placeholder = '/etc/ant/padding.txt';
		o.optional = true;

		o = s.option(form.ListValue, 'log_level', '日志级别',
			'通过 LOG_LEVEL 环境变量传给进程。');
		o.value('error', 'error');
		o.value('warn',  'warn');
		o.value('info',  'info');
		o.value('debug', 'debug');
		o.default = 'info';

		// ── 多个分享链接 ────────────────────────────────────
		s = m.section(form.TypedSection);
		s.anonymous = true;
		s.render = function() {
			var body = E('div', {});
			var root = E('div', { 'class': 'cbi-section' }, [
				E('h3', {}, '分享链接'),
				E('div', { 'class': 'cbi-section-node' }, [body])
			]);

			function build() {
				body.innerHTML = '';

				var pw    = uci.get('ant', 'server', 'password')  || '';
				var port  = uci.get('ant', 'server', 'port')      || '8443';
				var lisn  = uci.get('ant', 'server', 'listen')    || '::';
				var sni   = uci.get('ant', 'server', 'sni')       || '';
				var pub_  = uci.get('ant', 'server', 'public_host') || '';

				if (!pw) {
					body.appendChild(E('p', { 'style': 'opacity:.6;font-style:italic' },
						'填写密码后这里会生成分享链接。'));
					return;
				}

				return L.resolveDefault(callGetStatus(), {}).then(function(st) {
					var host = pub_ || (st && st.wan_ip) || lisn;
					if (host === '0.0.0.0' || host === '::')
						host = 'YOUR_SERVER_IP';
					else if (host.indexOf(':') !== -1 && host.charAt(0) !== '[')
						host = '[' + host + ']';	/* IPv6 字面量在 URI 里要加方括号 */

					var pwEnc = encodeURIComponent(pw);
					var base  = 'anytls://' + pwEnc + '@' + host + ':' + port;

					body.appendChild(shareRow('AnyTLS URI', base, true));
					if (sni) {
						body.appendChild(shareRow('AnyTLS URI（带 SNI）',
							base + '?sni=' + encodeURIComponent(sni), true));
					}

					if (!pub_ && !(st && st.wan_ip)) {
						body.appendChild(E('p', { 'style': 'opacity:.6;font-size:.8em;margin-top:.4em' },
							'提示：没取到 WAN IPv4，也没填「公网地址」，链接里是占位主机名。'));
					}
				});
			}

			build();
			return root;
		};

		/* 防御：配置里没有 'server' 节时（例如旧客户端版配置未被迁移），
		   补一节再渲染，否则 NamedSection 无数据可绑 → 页面只剩标题、没有选项。
		   必须等 uci.load() 完成后再判断：加载前 uci.get() 恒为 null，
		   此时 uci.add() 会造出一个空节把真实数据挡住（页面显示成默认值）。 */
		return uci.load('ant').then(function() {
			if (!uci.get('ant', 'server'))
				uci.add('ant', 'ant', 'server');

			return m.render();
		});
	}
});
