# desktop/ — TVBox.Desktop 专用配置

TVBox.Desktop（Electron 版）的内核与手机/电视端不同，它只支持三类站点：

| 内部 type | 含义 | 本目录是否有 |
|---|---|---|
| 3 | 苹果CMS 采集接口（`type:"cms"`） | ✅ 全部收录 |
| 4 | 通用 JSON API | — |
| 1 | 网页规则站（必须带 rules） | — |
| 0 / 2 | jar/spider 聚合、其他 | ❌ 桌面不支持 |

## 为什么不能直接用 V9

V9 共 105 条：33 条 `type=1`（手机端按 CMS 处理）+ 72 条 `type=3`（Python 脚本 / jar 爬虫）。
桌面内核把数字 1 一律当"网页规则站"，没有 rules 就无法搜索和取详情；对 jar/spider 和 Python 更是一概不支持。所以 V9 在桌面端几乎全部不可用。

## 本文件

`tvbox_desktop.json` — 从 V9 的 33 条 `type=1` 中实测筛选出 **27 个真实可用的苹果CMS 接口**，统一标为 `type: 3`，另附 V9 的直播源。

订阅地址：

```
https://raw.githubusercontent.com/Henry-XQH/tvbox-sub/main/desktop/tvbox_desktop.json
```

生成日期：2026-12-18
