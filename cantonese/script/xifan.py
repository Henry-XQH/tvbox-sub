# 稀饭动漫 Next 采集脚本（2026-12-11 适配）
# 站点为 Next.js 全栈：列表/详情走 SSR 页面，播放走签发函数
# 限制：游客有频率限制；当前仅接入首条线路 xfxf1；搜索接口暂未接入

import re
import json
import requests
from urllib.parse import quote
from base.spider import Spider

BASE = "https://next.xifanacg.com"
API = "https://api.xifanacg.com"
HEADERS = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
                  "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36",
    "Referer": BASE + "/",
}

ROUTES = {
    "recent":   "/recent",
    "finished": "/browse?type=2",
    "schedule": "/schedule",
    "rank":     "/rankings",
}


class Spider(Spider):

    def getName(self):
        return "稀饭动漫"

    def init(self, extend=""):
        self.s = requests.Session()
        self.s.headers.update(HEADERS)

    def destroy(self):
        if hasattr(self, "session"):
            self.s.close()

    def _get(self, path, rsc=False):
        headers = {}
        if rsc:
            headers["RSC"] = "1"
        r = self.s.get(BASE + path, headers=headers, timeout=15)
        r.encoding = "utf-8"
        return r.text

    def _parse_cards(self, html):
        cards = []
        seen = set()
        # JSON-LD: {"@type":"TVSeries","@id":".../anime/3441","name":"...","image":"..."}
        for m in re.finditer(r'\{"@type":"TVSeries"[\s\S]*?\}', html):
            s = m.group(0)
            id_m = re.search(r'/anime/(\d+)', s)
            name_m = re.search(r'"name":"([^"]+)"', s)
            if not id_m or not name_m:
                continue
            vid = id_m.group(1)
            if vid in seen:
                continue
            seen.add(vid)
            img_m = re.search(r'"image":"([^"]+)"', s)
            cards.append({
                "vod_id":      vid,
                "vod_name":    name_m.group(1).replace('&amp;', '&'),
                "vod_pic":     img_m.group(1) if img_m else "",
                "vod_remarks": "",
            })
        return cards

    def homeContent(self, filter):
        classes = [
            {"type_id": "recent",   "type_name": "连载新番"},
            {"type_id": "finished", "type_name": "完结旧番"},
            {"type_id": "schedule", "type_name": "周表"},
            {"type_id": "rank",     "type_name": "高分合集"},
        ]
        return {"class": classes, "filters": {}}

    def homeVideoContent(self):
        try:
            return {"list": self._parse_cards(self._get("/recent", rsc=True))}
        except Exception:
            return {"list": []}

    def categoryContent(self, tid, pg, filter, extend):
        try:
            route = ROUTES.get(tid, "/recent")
            html = self._get(route, rsc=True)
            cards = self._parse_cards(html)
            return {
                "list": cards,
                "page": int(pg) if pg else 1,
                "pagecount": 1,
                "limit": 40,
                "total": len(cards),
            }
        except Exception:
            return {"list": []}

    def detailContent(self, ids):
        vid = ids[0] if isinstance(ids, list) else ids
        try:
            html = self._get("/anime/" + str(vid))

            title = ""
            t = re.search(r'<title>([^<]+)', html)
            if t:
                title = t.group(1).split(' · ')[0].strip().replace('&amp;', '&')
                title = re.sub(r'\s*\(\d{4}\)\s*$', '', title).strip()

            cover = ""
            c = re.search(r'https://img2\.moedot\.net/[^"\'\s\\]+\.jpg', html)
            if c:
                cover = c.group(0)

            # 分集：宽松匹配 /play/{epId}?source=xfxf1
            episodes = []
            seen_ep = set()
            for m in re.finditer(r'/anime/\d+/play/(\d+)\?source=xfxf1', html):
                ep = m.group(1)
                if ep in seen_ep:
                    continue
                seen_ep.add(ep)
                ep_name = "第" + ep.zfill(2) + "集"
                episodes.append(ep_name + "$" + ep + "|xfxf1")

            vod = {
                "vod_id":        vid,
                "vod_name":      title,
                "vod_pic":       cover,
                "vod_play_from": "稀饭主线",
                "vod_play_url":  "#".join(episodes),
            }
            return {"list": [vod]}
        except Exception:
            return {"list": []}

    def searchContent(self, keyword, quick=False, pg=1):
        # 搜索走 Supabase RPC，暂未接入
        return {"list": [], "page": int(pg) if pg else 1}

    def playerContent(self, flag, id, vipFlags):
        try:
            parts = str(id).split('|')
            ep = parts[0]
            source = parts[1] if len(parts) > 1 else "xfxf1"
            body = {"action": "fallback", "episode_id": int(ep), "source_id": source}
            r = self.s.post(
                API + "/functions/v1/issue-web-playback",
                json=body,
                headers={"Origin": BASE, "Referer": BASE + "/"},
                timeout=15,
            )
            data = r.json()
            if data.get("ok") and data.get("url"):
                return {"parse": 0, "url": data["url"], "header": HEADERS}
            return {"parse": 0, "url": id, "header": HEADERS}
        except Exception:
            return {"parse": 0, "url": id, "header": HEADERS}
