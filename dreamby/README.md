# DreamBy 小程序媒体库

适配 DreamBy（Apple TV / iOS 的 Emby 聚合播放器）的「自定义媒体库」，规范与 mini-library 一致：
`WidgetMetadata` + `getManifest` / `getHome` / `getHomeSection` / `getCategory` / `getDetail` /
`getResourceVersions` / `resolvePlayback` / `search`。

## dreamby_v9.js

- 数据源：`fast/fast1_v9.json` 里 `type=1` 的 MacCMS 采集接口，去重后 14 个直连站点
- 首页：8 个「站点 · 最新」横排 + 顶部 hero；分类：14 个站点，可翻页
- 详情/线路：`vod_play_url` 的 `$$$` 分线、`#` 分集，一条线一个线路版本
- 播放：直接返回 m3u8 直链（带 UA）

## 不适用

V9 里 `type=3` 的 Python/JS 爬虫源（71 条）无法在 iOS 沙盒里运行，本适配器不覆盖。
