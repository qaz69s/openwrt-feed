'use strict';
'require view';
'require fs';
'require poll';
'require ui';

var APP_LOG  = '/var/log/kun/app.log';
var CORE_LOG = '/var/log/kun/core.log';
var LOG_MAX_SIZE = 2097152; // 2MB
var POLL_INTERVAL = 2000; // Poll every 2 seconds

function readLog(path, emptyText) {
	return L.resolveDefault(fs.read_direct(path), emptyText).then(function(content) {
		if (!content) return emptyText;
		
		// If still large (shouldn't happen with auto-truncate), show last 500KB
		if (content.length > 512000) {
			var truncated = content.slice(-512000);
			return '📌 日志已自动截断，显示最后部分内容...\n\n' + truncated;
		}
		return content;
	}).catch(function(err) {
		console.warn('Failed to read log: ' + path, err);
		return emptyText;
	});
}

return view.extend({
	load: function() {
		return Promise.all([
			readLog(APP_LOG, '暂无应用日志，请先启动服务。'),
			readLog(CORE_LOG, '暂无核心日志，请先启动服务。')
		]);
	},

	render: function(data) {
		var appLog  = data[0] || '暂无应用日志，请先启动服务。';
		var coreLog = data[1] || '暂无核心日志，请先启动服务。';

		// 两个 textarea
		var appEl = E('textarea', {
			'id': 'kun-log-app',
			'readonly': true,
			'style': 'width:100%;height:450px;font-family:monospace;font-size:12px;' +
			         'padding:10px;box-sizing:border-box;resize:vertical;white-space:pre-wrap;word-break:break-all;' +
			         'border:1px solid #ccc;background:transparent;'
		});
		appEl.value = appLog;

		var coreEl = E('textarea', {
			'id': 'kun-log-core',
			'readonly': true,
			'style': 'width:100%;height:450px;font-family:monospace;font-size:12px;' +
			         'padding:10px;box-sizing:border-box;resize:vertical;white-space:pre-wrap;word-break:break-all;' +
			         'border:1px solid #ccc;background:transparent;'
		});
		coreEl.value = coreLog;
		coreEl.style.display = 'none';

		// 初始滚到底部
		setTimeout(function() {
			appEl.scrollTop  = appEl.scrollHeight;
			coreEl.scrollTop = coreEl.scrollHeight;
		}, 100);

		// 当前激活
		var current = 'app';

		// Tab 按钮
		var tabApp = E('button', {
			'id': 'kun-tab-app',
			'class': 'btn cbi-button-action',
			'style': 'margin-right:4px;',
			'click': function() {
				current = 'app';
				appEl.style.display  = 'block';
				coreEl.style.display = 'none';
				document.getElementById('kun-tab-app').classList.add('cbi-button-action');
				document.getElementById('kun-tab-core').classList.remove('cbi-button-action');
			}
		}, '应用日志');

		var tabCore = E('button', {
			'id': 'kun-tab-core',
			'class': 'btn',
			'click': function() {
				current = 'core';
				coreEl.style.display = 'block';
				appEl.style.display  = 'none';
				document.getElementById('kun-tab-core').classList.add('cbi-button-action');
				document.getElementById('kun-tab-app').classList.remove('cbi-button-action');
			}
		}, '核心日志');

		// Poll 实时更新
		poll.add(function() {
			return Promise.all([
				readLog(APP_LOG, ''),
				readLog(CORE_LOG, '')
			]).then(function(logs) {
				var newApp  = logs[0];
				var newCore = logs[1];

				if (appEl.value !== newApp) {
					var atBottom = appEl.scrollTop + appEl.clientHeight >= appEl.scrollHeight - 10;
					appEl.value = newApp;
					if (atBottom) appEl.scrollTop = appEl.scrollHeight;
				}
				if (coreEl.value !== newCore) {
					var atBottom2 = coreEl.scrollTop + coreEl.clientHeight >= coreEl.scrollHeight - 10;
					coreEl.value = newCore;
					if (atBottom2) coreEl.scrollTop = coreEl.scrollHeight;
				}
			});
		}, POLL_INTERVAL / 1000);

		// 操作按钮
		var btnScroll = E('button', {
			'class': 'btn',
			'click': function() {
				var el = current === 'app' ? appEl : coreEl;
				el.scrollTop = el.scrollHeight;
			}
		}, '滚动到底部');

		var btnClear = E('button', {
			'class': 'btn cbi-button-negative',
			'click': function() {
				var isCore = current === 'core';
				var path = isCore ? CORE_LOG : APP_LOG;
				var el   = isCore ? coreEl   : appEl;
				var name = isCore ? '核心'   : '应用';
				
				return fs.write(path, '').then(function() {
					el.value = '';
					ui.addNotification(null, E('p', name + '日志已清空。'), 'success');
				}).catch(function(e) {
					ui.addNotification(null, E('p', '操作失败: ' + (e.message || e)), 'error');
				});
			}
		}, '清空日志');

		return E('div', {}, [
			E('div', { 'class': 'cbi-section' }, [
				E('div', { 'style': 'display:flex;gap:6px;margin-bottom:12px;' }, [
					tabApp, tabCore
				]),
				appEl,
				coreEl,
				E('div', { 'style': 'display:flex;flex-wrap:wrap;gap:8px;justify-content:flex-end;padding:8px 0;margin-top:8px;' }, [
					btnScroll, btnClear
				])
			])
		]);
	},

	handleSaveApply: null,
	handleSave: null,
	handleReset: null
});
