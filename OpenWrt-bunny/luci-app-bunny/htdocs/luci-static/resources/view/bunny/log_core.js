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
            bunny.getCoreLog()
        ]);
    },
    render: function (data) {
        const coreLog = data[1];

        let m, s, o;

        m = new form.Map('bunny');

        s = m.section(form.NamedSection, 'placeholder', 'placeholder', _('Core Log'));

        o = s.option(form.Button, 'clear_core_log');
        o.inputstyle = 'negative';
        o.inputtitle = _('Clear Log');
        o.onclick = function (_, section_id) {
            m.lookupOption('_core_log', section_id)[0].getUIElement(section_id).setValue('');
            return bunny.clearCoreLog();
        };

        o = s.option(form.TextValue, '_core_log');
        o.rows = 25;
        o.wrap = false;
        o.load = function (section_id) {
            return coreLog;
        };
        o.write = function (section_id, formvalue) {
            return true;
        };
        poll.add(L.bind(function () {
            const option = this;
            return L.resolveDefault(bunny.getCoreLog()).then(function (log) {
                option.getUIElement('placeholder').setValue(log);
            });
        }, o));

        o = s.option(form.Button, 'scroll_core_log_to_bottom');
        o.inputtitle = _('Scroll To Bottom');
        o.onclick = function (_, section_id) {
            const element = m.lookupOption('_core_log', section_id)[0].getUIElement(section_id).node.firstChild;
            element.scrollTop = element.scrollHeight;
        };

        return m.render();
    },
    handleSaveApply: null,
    handleSave: null,
    handleReset: null
});
