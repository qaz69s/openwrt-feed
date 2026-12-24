# qaz69s OpenWrt feed

OpenWrt 25.12 (apk) 插件汇总源，GitHub Actions 用官方 SDK 编译，发布到 Cloudflare R2。

## 包含的插件（每个 OpenWrt-xxx 目录：二进制包 + luci-app）
ant, cputemp(luci only), horse, hun, joey, komari,
panda-zig, psnat, sheep, tiger, turkey, zebra（原 zerotier）

psnat 含内核模块 kmod-psnat，只匹配 CI 所用 SDK 的官方内核（当前 25.12.7 x86/64 与 aarch64_cortex-a53 对应 target），只发布到该版本目录。官方内核未开 CONFIG_NF_CONNTRACK_LABELS，UDP Full Cone 的 EIF 不可用（EIM/ECMP/MAP-E 正常）。

## 仓库 Secrets / Variables
- `PRIVATE_KEY`：apk 源签名私钥（`openssl ecparam -name prime256v1 -genkey -noout -out private-key.pem`）
- `R2_ACCOUNT_ID` `R2_ACCESS_KEY_ID` `R2_SECRET_ACCESS_KEY` `R2_BUCKET`
- Variable `R2_ENABLED=true` 开启上传

## 路由器端
```sh
# 公钥：openssl ec -in private-key.pem -pubout > qaz69s.pem
cp qaz69s.pem /etc/apk/keys/
echo "https://<你的R2域名>/25.12.0/x86_64（arm64 为 25.12.0/aarch64_cortex-a53）/packages.adb" >> /etc/apk/repositories.d/customfeeds.list
apk update && apk add luci-app-xxx
```
