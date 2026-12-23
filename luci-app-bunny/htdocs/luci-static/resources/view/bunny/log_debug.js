'use strict';
'require form';
'require view';
'require uci';
'require fs';
'require tools.bunny as bunny';

return view.extend({
    load: function () {
        return Promise.all([
            uci.load('bunny'),
            bunny.getPaths()
        ]);
    },
    render: function (data) {
        const paths = data[1];

        let m, s, o;

        m = new form.Map('bunny');

        s = m.section(form.NamedSection, 'placeholder', 'placeholder', _('Debug Log'));

        o = s.option(form.Button, '_generate_download_debug_log');
        o.inputstyle = 'negative';
        o.inputtitle = _('Generate & Download');
        o.onclick = function () {
            return bunny.debug().then(function () {
                fs.read_direct(paths.debug_log_path, 'blob').then(function (data) {
                    const url = window.URL.createObjectURL(data, { type: 'text/markdown' });
                    const link = document.createElement('a');
                    link.href = url;
                    link.download = 'debug.log';
                    document.body.appendChild(link);
                    link.click();
                    document.body.removeChild(link);
                    window.URL.revokeObjectURL(url);
                });
            });
        };

        return m.render();
    },
    handleSaveApply: null,
    handleSave: null,
    handleReset: null
});
