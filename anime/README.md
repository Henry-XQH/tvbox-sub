# 动漫专区

本目录用于**单独存放动漫订阅**，与主订阅（V9 / 电视端 / LibreTV / SS）解耦，方便独立维护和测试。

## 订阅地址

**国内加速（推荐，实时生效）**
```
https://edgeone.gh-proxy.com/https://raw.githubusercontent.com/Henry-XQH/tvbox-sub/main/anime/anime.json
```

**jsDelivr（最快约 60ms，但缓存 12 小时才更新）**
```
https://fastly.jsdelivr.net/gh/Henry-XQH/tvbox-sub@main/anime/anime.json
```

**GitHub 原生**
```
https://raw.githubusercontent.com/Henry-XQH/tvbox-sub/main/anime/anime.json
```

## 目录结构

```
anime/
├── README.md          # 本说明
├── anime.json         # 动漫专属订阅（TVBox 格式，23 条点播 + 1 套直播）
└── 1080p_sources.md   # 1080P 高画质源记录与实测
```

## 内容构成（v5，2026-12-18）

**1080P·采集（14 条）**
虎牙 / 光速·动漫gsm3u8 / 光速 / 豪华·含动漫 / 红牛 / 红牛·含动漫 / 虎牙·动漫港剧 / 火狐 / 金鹰点播 / 金鹰影视 / TV金鹰资源 / 墨斗 / 魔都 / 360·秒播

**动漫脚本（9 条）**
粤漫 / 西瓜卡通 / 动漫巴士 / 西瓜卡通(已修复) / 樱花动漫(已修复) / 豆花影视2 / 八戒影视 / 八戒影视(8j) / 影视大全

## 收录原则

- 只收动漫取向的站点：动漫采集站、动漫专用脚本源
- 采集源判定：**只要在任一部片里标注 1080P 即收录**
- 同站多显示名（后端接口一致）只收 1 条
- 含 1 套直播（`live/all_channels.m3u`：港台 11 + 央视 17 + 卫视 12，共 40 个频道），走 edgeone 镜像
- 脚本源优先自托管修复版；自托管脚本一律走 edgeone 镜像，避免国内直连 raw 失败
- 与 `cantonese/`（粤语动漫 2.0）同级，是两个独立订阅

## 版本

- v1（14 条）→ v2（18 条）→ v3（19 条）→ v4（23 条，补 4 个 V9 脚本）→ v5（自托管脚本改走 edgeone）
