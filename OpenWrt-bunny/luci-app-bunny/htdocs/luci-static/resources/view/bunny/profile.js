'use strict';
'require form';
'require view';
'require uci';
'require fs';
'require poll';
'require tools.bunny as bunny';

return view.extend({
    load: function () {
        return Promise.all([
            uci.load('bunny'),
            bunny.getPaths(),
            bunny.getAppLog(),
            bunny.getCoreLog()
        ]);
    },
    render: function (data) {
        const paths   = data[1];
        const appLog  = data[2];
        const coreLog = data[3];

        let m, s, o;

        m = new form.Map('bunny');

        /* ══════════════════════════════════════════
           Profile section — tabbed
        ══════════════════════════════════════════ */
        s = m.section(form.NamedSection, 'config', 'config', _('Profile'));
        s.tab('profile_files', _('Profile'));
        s.tab('subscription',  _('Subscription'));
        s.tab('app_log',       _('App Log'));
        s.tab('core_log',      _('Core Log'));
        s.tab('debug_log',     _('Debug Log'));

        /* ── Profile Files tab ── */
        o = s.taboption('profile_files', form.FileUpload, '_upload_profile', _('Upload Profile'));
        o.browser = true;
        o.enable_download = true;
        o.root_directory = paths.profiles_dir;
        o.write = function () { return true; };

        /* ── Subscription tab ── */
        // We embed a GridSection inside the tab via a DummyValue that renders it
        // LuCI doesn't support GridSection inside tabs directly, so we use a
        // NamedSection trick: add the grid to the map and render after.
        // Simpler approach: just add subscription options directly on the named section tab.

        o = s.taboption('subscription', form.SectionValue, '_subscription_grid', form.GridSection, 'subscription', _('Subscription'));
        const ss = o.subsection;
        ss.addremove = true;
        ss.anonymous = true;
        ss.sortable  = true;
        ss.modaltitle = _('Edit Subscription');

        let so;
        so = ss.option(form.Value, 'name', _('Subscription Name'));
        so.rmempty = false;

        so = ss.option(form.Value, 'used', _('Used'));
        so.modalonly = false;
        so.optional  = true;
        so.readonly  = true;

        so = ss.option(form.Value, 'total', _('Total'));
        so.modalonly = false;
        so.optional  = true;
        so.readonly  = true;

        so = ss.option(form.Value, 'expire', _('Expire At'));
        so.modalonly = false;
        so.optional  = true;
        so.readonly  = true;

        so = ss.option(form.Value, 'update', _('Update At'));
        so.modalonly = false;
        so.optional  = true;
        so.readonly  = true;

        so = ss.option(form.Button, 'update_subscription');
        so.editable    = true;
        so.inputstyle  = 'positive';
        so.inputtitle  = _('Update');
        so.modalonly   = false;
        so.onclick = function (_, section_id) {
            return bunny.updateSubscription(section_id);
        };

        so = ss.option(form.Value, 'info_url', _('Subscription Info Url'));
        so.modalonly = true;

        so = ss.option(form.Value, 'url', _('Subscription Url'));
        so.modalonly = true;
        so.rmempty   = false;

        so = ss.option(form.Value, 'user_agent', _('User Agent'));
        so.default   = 'sing-box';
        so.modalonly = true;
        so.rmempty   = false;
        so.value('sing-box');

        so = ss.option(form.ListValue, 'prefer', _('Prefer'));
        so.default   = 'remote';
        so.modalonly = true;
        so.value('remote', _('Remote'));
        so.value('local',  _('Local'));

        /* ── App Log tab ── */
        o = s.taboption('app_log', form.Button, 'clear_app_log');
        o.inputstyle = 'negative';
        o.inputtitle = _('Clear Log');
        o.onclick = function (_, section_id) {
            m.lookupOption('_app_log', section_id)[0].getUIElement(section_id).setValue('');
            return bunny.clearAppLog();
        };

        o = s.taboption('app_log', form.TextValue, '_app_log');
        o.rows = 25;
        o.wrap = false;
        o.load = function () { return appLog; };
        o.write = function () { return true; };
        poll.add(L.bind(function () {
            const opt = this;
            return L.resolveDefault(bunny.getAppLog()).then(function (log) {
                const ui = opt.getUIElement('config');
                if (ui) ui.setValue(log);
            });
        }, o));

        o = s.taboption('app_log', form.Button, 'scroll_app_log');
        o.inputtitle = _('Scroll To Bottom');
        o.onclick = function (_, section_id) {
            const el = m.lookupOption('_app_log', section_id)[0].getUIElement(section_id).node.firstChild;
            el.scrollTop = el.scrollHeight;
        };

        /* ── Core Log tab ── */
        o = s.taboption('core_log', form.Button, 'clear_core_log');
        o.inputstyle = 'negative';
        o.inputtitle = _('Clear Log');
        o.onclick = function (_, section_id) {
            m.lookupOption('_core_log', section_id)[0].getUIElement(section_id).setValue('');
            return bunny.clearCoreLog();
        };

        o = s.taboption('core_log', form.TextValue, '_core_log');
        o.rows = 25;
        o.wrap = false;
        o.load = function () { return coreLog; };
        o.write = function () { return true; };
        poll.add(L.bind(function () {
            const opt = this;
            return L.resolveDefault(bunny.getCoreLog()).then(function (log) {
                const ui = opt.getUIElement('config');
                if (ui) ui.setValue(log);
            });
        }, o));

        o = s.taboption('core_log', form.Button, 'scroll_core_log');
        o.inputtitle = _('Scroll To Bottom');
        o.onclick = function (_, section_id) {
            const el = m.lookupOption('_core_log', section_id)[0].getUIElement(section_id).node.firstChild;
            el.scrollTop = el.scrollHeight;
        };

        /* ── Debug Log tab ── */
        o = s.taboption('debug_log', form.Button, '_generate_debug_log');
        o.inputstyle = 'negative';
        o.inputtitle = _('Generate & Download');
        o.onclick = function () {
            return bunny.debug().then(function () {
                fs.read_direct(paths.debug_log_path, 'blob').then(function (blob) {
                    const url  = window.URL.createObjectURL(blob, { type: 'text/markdown' });
                    const link = document.createElement('a');
                    link.href     = url;
                    link.download = 'debug.log';
                    document.body.appendChild(link);
                    link.click();
                    document.body.removeChild(link);
                    window.URL.revokeObjectURL(url);
                });
            });
        };

        return m.render();
    }
});
