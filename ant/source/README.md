# source/

`anytls-zig-0.1.0.tar.gz` —— 本包内 `prebuilt/<arch>/Ant` 的编译输入（源码快照）。

- 源码仓库：<https://github.com/qaz69s/anytls-zig>（私有，作者 qaz69s）——自研 Zig 0.17 实现，
  与 [anytls-go](https://github.com/anytls/anytls-go) 线上协议互通，内置 `vendor/tls.zig`。
- 本快照与该仓库 `master` **逐文件一致**（已用 diff -r 比对，无差异），
  所以只 clone 本仓库也能完整复现二进制，不依赖外部网络。
- 要改用最新源码，直接从源码仓库 clone 覆盖即可：

```sh
git clone https://github.com/qaz69s/anytls-zig
```

- 重新产出 `prebuilt/`：`ZIG=/path/to/zig ./scripts/build-prebuilt.sh`（需 Zig 0.17.1）。
