# 动漫专区

本目录用于**单独存放动漫订阅**，与主订阅（V9 / 电视端 / LibreTV / SS）解耦，方便独立维护和测试。

## 规划结构

```
anime/
├── README.md          # 本说明
├── anime.json         # 动漫专属订阅（TVBox 格式）
└── script/            # 动漫专用脚本源（修复版 py/js）
```

## 订阅地址（建成后）

```
https://raw.githubusercontent.com/Henry-XQH/tvbox-sub/main/anime/anime.json
```

## 收录原则

- 只收动漫取向的站点：动漫采集站、动漫专用脚本源
- 不含直播源
- 脚本源优先用自托管的修复版，避免上游失效
- 与 `cantonese/`（粤语动漫 2.0）同级，是两个独立订阅

## 状态

- 目录已建立：2026-12-18
- `anime.json` 待剥离生成
