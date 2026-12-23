'use strict';
'require view';
'require ui';
'require fs';
'require rpc';

var callRCInit = rpc.declare({
	object: 'rc',
	method: 'init',
	params: ['name', 'action'],
	expect: { '': {} }
});

var CONFIG_PATH = '/opt/kun/config.yaml';

return view.extend({
	load: function() {
		return L.resolveDefault(fs.read(CONFIG_PATH), '');
	},

	render: function(content) {
		var textarea = E('textarea', {
			'id': 'kun-config-editor',
			'style': 'width:100%;height:600px;font-family:monospace;font-size:13px;' +
			         'border:1px solid #ccc;padding:10px;' +
			         'box-sizing:border-box;resize:vertical;tab-size:2;white-space:pre-wrap;word-break:break-all;',
			'spellcheck': 'false',
			'wrap': 'soft'
		}, [ content || '' ]);

		var saveBtn = E('button', {
			'class': 'btn cbi-button-save',
			'click': L.bind(function(ev) {
				ev.target.disabled = true;
				var val = document.getElementById('kun-config-editor').value;
				return fs.write(CONFIG_PATH, val).then(function() {
					ui.addNotification(null, E('p', '配置已保存，正在重启服务...'), 'success');
					return callRCInit('kun', 'restart').catch(function(e) {
						console.warn('Service restart may need additional time to complete', e);
					});
				}).catch(function(e) {
					var errMsg = e && e.message ? e.message : String(e);
					ui.addNotification(null, E('p', '保存失败: ' + errMsg), 'error');
				}).finally(function() {
					ev.target.disabled = false;
				});
			}, this)
		}, '保存并应用');

		return E('div', {}, [
			E('div', { 'class': 'cbi-section' }, [
				E('div', { 'style': 'margin-bottom:8px;color:#888;font-size:12px;' },
					'编辑 Mihomo 配置文件（YAML），保存并应用后将自动重启服务。'),
				textarea
			]),
			E('div', { 'style': 'display:flex;flex-wrap:wrap;gap:8px;justify-content:flex-end;padding:10px 0;' }, [
				saveBtn,
				E('button', {
					'class': 'btn',
					'click': function() { location.reload(); }
				}, '放弃更改')
			])
		]);
	},

	handleSaveApply: null,
	handleSave: null,
	handleReset: null
});
