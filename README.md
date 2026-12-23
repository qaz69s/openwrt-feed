# qaz69s OpenWrt feed

OpenWrt 25.12 (apk) 插件汇总源，GitHub Actions 用官方 SDK 编译，发布到 Cloudflare R2。

## 包含的插件（每个 OpenWrt-xxx 目录：二进制包 + luci-app）
ant, bunny, cputemp(luci only), dae, deer, dove, duck, horse, hun, joey, kiwi, komari, kun,
monkey, panda, panda-rust, panda-zig, pi, sheep, sun, tiger, turkey, zebra（原 zerotier，已改名避免与官方冲突）（均含 luci-app-*）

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
