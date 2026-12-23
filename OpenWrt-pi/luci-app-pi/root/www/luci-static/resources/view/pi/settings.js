'use strict';
'require form';
'require poll';
'require rpc';
'require uci';
'require view';

// ── RPC declarations ─────────────────────────────────────────────

const callServiceList = rpc.declare({
	object: 'service',
	method: 'list',
	params: ['name'],
	expect: { '': {} }
});

const callInitAction = rpc.declare({
	object: 'luci',
	method: 'setInitAction',
	params: ['name', 'action'],
	expect: { result: false }
});

function getServiceStatus() {
	return L.resolveDefault(uci.load('pi'), {}).then(function () {
		return L.resolveDefault(callServiceList('pi'), {});
	}).then(function (res) {
		var enabled = uci.get('pi', 'global', 'enabled');
		var running = false;
		try { running = res['pi']['instances']['instance1']['running']; } catch (e) {}
		if (enabled !== '1') return 'disabled';
		return running ? 'running' : 'stopped';
	});
}

function renderStatus(state) {
	if (state === 'running')
		return '<em><span style="color:green"><strong>Pi 运行中</strong></span></em>';
	return '<em><span style="color:red"><strong>Pi 未运行</strong></span></em>';
}

// ── View ─────────────────────────────────────────────────────────

return view.extend({
	render: function () {
		var m, s, o;
		var self = this;

		m = new form.Map('pi', 'Pi 代理',
			'基于 Mihomo 的 OpenWrt 透明代理');

		// ── 服务状态 ──
		s = m.section(form.TypedSection);
		s.anonymous = true;
		s.render = function () {
			poll.add(function () {
				return L.resolveDefault(getServiceStatus()).then(function (res) {
					var el = document.getElementById('service_status');
					if (el) el.innerHTML = renderStatus(res);
				});
			});
			return E('div', { class: 'cbi-section', id: 'status_bar' }, [
				E('p', { id: 'service_status' }, '正在收集数据…')
			]);
		};

		// ── 基本设置 ──
		s = m.section(form.NamedSection, 'global', 'global', '基本设置');
		s.anonymous = true;

		o = s.option(form.Flag, 'enabled', '启用');
		o.rmempty = false;
		o.default = '0';

		o = s.option(form.Value, 'config_file', '配置文件');
		o.default   = '/etc/pi/config.yaml';
		o.rmempty   = false;
		o.placeholder = '/etc/pi/config.yaml';

		o = s.option(form.Button, '_panel', '面板');
		o.inputstyle = 'apply';
		o.onclick = function () {
			var host = window.location.hostname;
			window.open('http://' + host + ':9090/ui', '_blank');
		};

		// ── 绕过设置 ──
		s = m.section(form.NamedSection, 'global', 'global', '绕过设置');
		s.anonymous = true;

		o = s.option(form.Flag, 'bypass_china', '绕过国内 IP');
		o.default = '1';
		o.rmempty = false;

		return m.render();
	}
});
