'use strict';
'require view';
'require form';
'require rpc';
'require poll';
'require uci';
'require ui';

var callRCList = rpc.declare({
	object: 'rc',
	method: 'list',
	params: ['name'],
	expect: { '': {} }
});

var callRCInit = rpc.declare({
	object: 'rc',
	method: 'init',
	params: ['name', 'action'],
	expect: { '': {} }
});

var POLL_INTERVAL = 3; // Poll every 3 seconds
var isActionInProgress = false; // Prevent concurrent actions

// 呼吸灯动画样式全局注入，兼容所有浏览器
(function() {
    if (!window.__kun_breathing_style__) {
        var style = document.createElement('style');
        style.id = 'kun-breathing-style';
        style.textContent = `
.kun-status-dot { display:inline-block;width:6px;height:6px;border-radius:50%;margin-right:3px;vertical-align:middle;box-shadow:0 0 0 0 rgba(0,0,0,0.1);background:#4caf50;font-size:0; }
.kun-status-dot-breathing-green { animation: kun-breathing-green 1.2s cubic-bezier(.4,0,.2,1) infinite !important; background:#4caf50 !important; }
.kun-status-dot-breathing-red { animation: kun-breathing-red 1.2s cubic-bezier(.4,0,.2,1) infinite !important; background:#f44336 !important; }
.kun-status-dot-breathing-yellow { animation: kun-breathing-yellow 1.2s cubic-bezier(.4,0,.2,1) infinite !important; background:#ffc107 !important; }
@keyframes kun-breathing-green {
  0% { box-shadow: 0 0 0 0 rgba(76,175,80,0.7), 0 0 3px 1px rgba(76,175,80,0.3); transform: scale(1); }
  50% { box-shadow: 0 0 6px 3px rgba(76,175,80,0.2), 0 0 9px 3px rgba(76,175,80,0.1); transform: scale(1.2); }
  100% { box-shadow: 0 0 0 0 rgba(76,175,80,0.7), 0 0 3px 1px rgba(76,175,80,0.3); transform: scale(1); }
}
@keyframes kun-breathing-red {
  0% { box-shadow: 0 0 0 0 rgba(244,67,54,0.7), 0 0 3px 1px rgba(244,67,54,0.3); transform: scale(1); }
  50% { box-shadow: 0 0 6px 3px rgba(244,67,54,0.2), 0 0 9px 3px rgba(244,67,54,0.1); transform: scale(1.2); }
  100% { box-shadow: 0 0 0 0 rgba(244,67,54,0.7), 0 0 3px 1px rgba(244,67,54,0.3); transform: scale(1); }
}
@keyframes kun-breathing-yellow {
  0% { box-shadow: 0 0 0 0 rgba(255,193,7,0.7), 0 0 3px 1px rgba(255,193,7,0.3); transform: scale(1); }
  50% { box-shadow: 0 0 6px 3px rgba(255,193,7,0.2), 0 0 9px 3px rgba(255,193,7,0.1); transform: scale(1.2); }
  100% { box-shadow: 0 0 0 0 rgba(255,193,7,0.7), 0 0 3px 1px rgba(255,193,7,0.3); transform: scale(1); }
}
.cbi-section > h3,
.cbi-section > h2,
.cbi-section .cbi-section-title {
  font-size: 14px !important;
  font-weight: 600 !important;
  margin-top: 0 !important;
  margin-bottom: 0.75em !important;
}
.kun-section-title {
  font-size: 14px !important;
  font-weight: 600 !important;
  margin-top: 0 !important;
  margin-bottom: 0.75em !important;
}
.kun-control-subtitle {
  font-size: 12px !important;
  margin-bottom: 12px !important;
}`
        document.head.appendChild(style);
        window.__kun_breathing_style__ = true;
    }
})();

function updateStatus(running, breathingColor) {
	var dot  = document.getElementById('kun-status-dot');
	var text = document.getElementById('kun-status-text');
	if (dot) {
		// Clear inline background set during action transitions
		dot.style.background = '';
		dot.className = 'kun-status-dot';
		if (breathingColor === 'green') {
			dot.className += ' kun-status-dot-breathing-green';
		} else if (breathingColor === 'red') {
			dot.className += ' kun-status-dot-breathing-red';
		} else if (breathingColor === 'yellow') {
			dot.className += ' kun-status-dot-breathing-yellow';
		}
	}
	if (text) text.textContent = running ? '运行中' : '已停止';
	
	// Update button states based on running status
	var startBtn = document.getElementById('kun-btn-start');
	var stopBtn = document.getElementById('kun-btn-stop');
	var restartBtn = document.getElementById('kun-btn-restart');
	if (startBtn) startBtn.disabled = running;
	if (stopBtn) stopBtn.disabled = !running;
	if (restartBtn) restartBtn.disabled = !running;
}

function setButtonsDisabled(disabled) {
	['kun-btn-start','kun-btn-stop','kun-btn-restart'].forEach(function(id) {
		var el = document.getElementById(id);
		if (el) el.disabled = disabled;
	});
}

return view.extend({
	load: function() {
		return Promise.all([
			uci.load('kun'),
			callRCList('kun')
		]);
	},

		render: function(data) {
		var runningStatus = data[1] && data[1].kun && data[1].kun.running;  // ES5 compatible

		var statusDot = E('span', {
			'id': 'kun-status-dot',
			'class': 'kun-status-dot' + (runningStatus ? ' kun-status-dot-breathing-green' : ' kun-status-dot-breathing-red'),
			'style': 'margin-right:3px;vertical-align:middle;line-height:1;'
		});
		var statusText = E('span', { 'id': 'kun-status-text', 'style': 'font-size:12px;font-weight:normal;vertical-align:middle;line-height:1;' },
			runningStatus ? '运行中' : '已停止');

		function doAction(action, waitMs) {
			// Prevent concurrent actions
			if (isActionInProgress) return Promise.resolve();
			isActionInProgress = true;
			setButtonsDisabled(true);
			
			// 立即显示过渡状态
			var text = document.getElementById('kun-status-text');
			var dot = document.getElementById('kun-status-dot');
			if (text) text.textContent = action === 'start' ? '启动中…' :
			                             action === 'stop'  ? '停止中…' : '重启中…';
			// Show breathing effect during action
			if (dot) {
				dot.style.background = action === 'start' ? '#4caf50' :
				                       action === 'stop'  ? '#f44336' : '#ffc107';
				dot.className = 'kun-status-dot ' + (
					action === 'start' ? 'kun-status-dot-breathing-green' :
					action === 'stop'  ? 'kun-status-dot-breathing-red' : 'kun-status-dot-breathing-yellow'
				);
			}
			poll.stop();  // Stop polling during action
			return callRCInit('kun', action).then(function() {
				return new Promise(function(resolve) { setTimeout(resolve, waitMs); });
			}).then(function() {
				return callRCList('kun');
			}).then(function(res) {
				var isRunning = res && res.kun && res.kun.running;
				updateStatus(isRunning, isRunning ? 'green' : 'red');
				// updateStatus already sets button states based on running status
				poll.start();  // Resume polling
			}).catch(function(e) {
				poll.start();  // Resume polling even on error
				ui.addNotification(null, E('p', '操作失败：' + (e.message || e)), 'error');
				// 失败时重新查询真实状态
				return callRCList('kun').then(function(res) {
					var isRunning = res && res.kun && res.kun.running;
					updateStatus(isRunning, isRunning ? 'green' : 'red');
					// updateStatus already sets button states based on running status
				}).catch(function(queryErr) {
					// Fallback if recovery query also fails
					console.error('Failed to recover status:', queryErr);
					setButtonsDisabled(false);
				});
			}).finally(function() {
				isActionInProgress = false;
			});
		}

		// Poll status
		poll.add(function() {
			return callRCList('kun').then(function(res) {
				var isRunning = res && res.kun && res.kun.running;
				updateStatus(isRunning, isRunning ? 'green' : 'red');
			});
		}, POLL_INTERVAL);

		// Create title with status indicator
		var titleWithStatus = E('span', { 'style': 'display:flex;align-items:center;gap:16px;' }, [
			E('span', { 'style': 'line-height:1;' }, 'Kun'),
			E('span', { 'style': 'display:flex;align-items:center;margin-left:8px;' }, [
				statusDot,
				statusText
			])
		]);

		var m = new form.Map('kun', titleWithStatus, '基于 Mihomo 的 TUN 模式透明代理');

		var s = m.section(form.NamedSection, 'settings', 'settings', '服务');
		s.anonymous = false;
		s.addremove = false;

		var o;
		o = s.option(form.Flag, 'enabled', '开机自启');
		o.rmempty = false;

		return m.render().then(function(mapEl) {
			// Set initial status and button states
			updateStatus(runningStatus, runningStatus ? 'green' : 'red');

			// 强制覆盖 section 标题字号（Luci 用 h3 渲染 section 标题）
			var sectionTitles = mapEl.querySelectorAll('h3');
			for (var i = 0; i < sectionTitles.length; i++) {
				sectionTitles[i].style.fontSize = '14px';
				sectionTitles[i].style.fontWeight = '600';
				sectionTitles[i].style.marginTop = '0';
				sectionTitles[i].style.marginBottom = '0.75em';
			}

			var statusBar = E('div', { 'class': 'cbi-section', 'style': 'margin-top:20px;margin-bottom:20px;' }, [
				E('div', { 'style': 'display:flex;flex-direction:row;align-items:center;justify-content:flex-start;margin-bottom:12px;' }, [
					E('span', { 'style': 'font-size:14px;font-weight:600;margin-right:24px;' }, '状态控制')
				]),
				E('div', { 'style': 'display:flex;align-items:center;justify-content:flex-end;flex-wrap:wrap;gap:8px;' }, [
					E('div', { 'style': 'display:flex;gap:6px;flex-wrap:wrap;' }, [
						E('button', {
							'id': 'kun-btn-start',
							'class': 'btn cbi-button-action',
							'click': function() { return doAction('start', 1200); }
						}, '启动'),
						E('button', {
							'id': 'kun-btn-stop',
							'class': 'btn cbi-button-negative',
							'click': function() { return doAction('stop', 1000); }
						}, '停止'),
						E('button', {
							'id': 'kun-btn-restart',
							'class': 'btn',
							'style': 'color:#ffc107;border-color:#ffc107;',
							'click': function() { return doAction('restart', 1500); }
						}, '重启'),
						E('button', {
							'class': 'btn',
							'style': 'color:#4caf50;border-color:#4caf50;',
							'click': function() {
								window.open('http://' + window.location.hostname + ':9090/ui', '_blank');
							}
						}, '面板')
					])
				])
			]);

			return E('div', {}, [ mapEl, statusBar ]);
		});
	}
});
