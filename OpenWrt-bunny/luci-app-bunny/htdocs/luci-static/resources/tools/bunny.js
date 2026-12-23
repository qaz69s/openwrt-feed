'use strict';
'require baseclass';
'require uci';
'require fs';
'require rpc';
'require request';

const callRCList = rpc.declare({
    object: 'rc',
    method: 'list',
    params: ['name'],
    expect: { '': {} }
});

const callRCInit = rpc.declare({
    object: 'rc',
    method: 'init',
    params: ['name', 'action'],
    expect: { '': {} }
});

const callBunnyGetPaths = rpc.declare({
    object: 'luci.bunny',
    method: 'get_paths',
    expect: { '': {} }
});

const callBunnyVersion = rpc.declare({
    object: 'luci.bunny',
    method: 'version',
    expect: { '': {} }
});

const callBunnyProfile = rpc.declare({
    object: 'luci.bunny',
    method: 'profile',
    params: ['defaults'],
    expect: { '': {} }
});

const callBunnyUpdateSubscription = rpc.declare({
    object: 'luci.bunny',
    method: 'update_subscription',
    params: ['section_id'],
    expect: { '': {} }
});

const callBunnyAPI = rpc.declare({
    object: 'luci.bunny',
    method: 'api',
    params: ['method', 'path', 'query', 'body'],
    expect: { '': {} }
});

const callBunnyGetIdentifiers = rpc.declare({
    object: 'luci.bunny',
    method: 'get_identifiers',
    expect: { '': {} }
});

const callBunnyDebug = rpc.declare({
    object: 'luci.bunny',
    method: 'debug',
    expect: { '': {} }
});

return baseclass.extend({
    getPaths: async function () {
        return callBunnyGetPaths();
    },

    status: async function () {
        return (await callRCList('bunny'))?.bunny?.running;
    },

    reload: function () {
        return callRCInit('bunny', 'reload');
    },

    restart: function () {
        return callRCInit('bunny', 'restart');
    },

    version: function () {
        return callBunnyVersion();
    },

    profile: function (defaults) {
        return callBunnyProfile(defaults);
    },

    updateSubscription: function (section_id) {
        return callBunnyUpdateSubscription(section_id);
    },

    updateDashboard: function () {
        return callBunnyAPI('POST', '/upgrade/ui');
    },

    openDashboard: async function () {
        const profile = await callBunnyProfile({ 'experimental': { 'clash_api': { 'external_controller': null, 'secret': null } } });
        const apiListen = profile?.['experimental']?.['clash_api']?.['external_controller'];
        const apiSecret = profile?.['experimental']?.['clash_api']?.['secret'] ?? '';
        if (!apiListen) {
            return Promise.reject('Clash API has not been configured');
        }
        const apiPort = apiListen.substring(apiListen.lastIndexOf(':') + 1);
        const params = {
            host: window.location.hostname,
            hostname: window.location.hostname,
            port: apiPort,
            secret: apiSecret
        };
        const query = new URLSearchParams(params).toString();
        const url = `http://${window.location.hostname}:${apiPort}/ui/?${query}`;
        setTimeout(function () { window.open(url, '_blank') }, 0);
        return Promise.resolve();
    },

    getIdentifiers: function () {
        return callBunnyGetIdentifiers();
    },

    listProfiles: async function () {
        const paths = await this.getPaths();
        return L.resolveDefault(fs.list(paths.profiles_dir), []);
    },

    getAppLog: async function () {
        const paths = await this.getPaths();
        return L.resolveDefault(fs.read_direct(paths.app_log_path));
    },

    getCoreLog: async function () {
        const paths = await this.getPaths();
        return L.resolveDefault(fs.read_direct(paths.core_log_path));
    },

    clearAppLog: async function () {
        const paths = await this.getPaths();
        return fs.write(paths.app_log_path);
    },

    clearCoreLog: async function () {
        const paths = await this.getPaths();
        return fs.write(paths.core_log_path);
    },

    debug: function () {
        return callBunnyDebug();
    },
})
