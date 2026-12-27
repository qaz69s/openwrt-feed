# luci-app-joey

LuCI app for joey (dae eBPF transparent proxy, built by the `joey` package in this feed).

- 启动 / 停止 / 开机自启、编辑 `/etc/joey/config.dae`、看日志
- 「面板」按钮：启用 dae 原生 API，并在新网页打开 zashboard（`joey-zashboard` 包自带，dae 在 `/ui/` 同源托管），自动以 dae 后端登录

依赖：`joey`、`joey-zashboard`。在 OpenWrt 25.12 上开发测试。
