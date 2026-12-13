# 4K日本动漫（hstream.moe）归档

2026-12-13 从 V9 / 电视端下架归档。

- 站点：https://hstream.moe
- 现象：TLS 握手被重置（SNI 阻断）；境外代理访问返回 521（Cloudflare 回源失败）
- 两个脚本：4k日本动漫.py（完整版，13.5KB）、4k日本动漫1.py（精简版，7.9KB）
- 恢复方式：站点恢复后，在订阅中加回 type=3 条目，api 指向本目录对应 .py
