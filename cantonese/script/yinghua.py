# 制作人：yufeng
# 感谢：AI助手
# 2026-12-13 修复：站点 301 跳转移到新域名，改为 urllib 自动跟随跳转 + 启动自动探测可用域名

import re
import sys
import json as _json
from urllib.parse import urlparse, quote
from urllib.request import Request, urlopen
import ssl

sys.path.append('..')
from base.spider import Spider


class Spider(Spider):

    # 候选域名：站点常换域名，旧的会 301 到新的
    CANDIDATES = ["https://www.vtt6.com", "https://www.dmvvv.com"]
    BASE_URL = "https://www.vtt6.com"

    def getName(self):
        return "樱花动漫"

    def init(self, extend=""):
        self._ssl = ssl.create_default_context()
        self._ssl.check_hostname = False
        self._ssl.verify_mode = ssl.CERT_NONE
        try:
            self._pick_base()
        except Exception:
            pass

    def isVideoFormat(self, url):
        return ".m3u8" in url or ".mp4" in url

    def manualVideoCheck(self):
        return False

    def destroy(self):
        pass

    def getHeaders(self):
        return {
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
                          "AppleWebKit/537.36 (KHTML, like Gecko) "
                          "Chrome/120.0.0.0 Safari/537.36",
            "Referer": Spider.BASE_URL + "/",
            "Accept": "text/html,application/xhtml+xml,*/*;q=0.8",
        }

    # ---------- 网络 ----------
    def _fetch(self, url, timeout=15):
        """urllib 自动跟随 301/302，返回 (html, 最终URL)"""
        req = Request(url, headers=self.getHeaders())
        resp = urlopen(req, timeout=timeout, context=self._ssl)
        raw = resp.read()
        try:
            html = raw.decode('utf-8')
        except Exception:
            html = raw.decode('gbk', errors='ignore')
        return html, resp.geturl()

    def _get(self, url):
        if not url.startswith("http"):
            url = Spider.BASE_URL + url
        try:
            html, final = self._fetch(url)
            # 跟随跳转后自动学习新域名
            if final:
                base = "{0.scheme}://{0.netloc}".format(urlparse(final))
                if base:
                    self._final_base = base
            return html
        except Exception:
            return ""

    def _pick_base(self):
        for cand in self.CANDIDATES:
            try:
                html, final = self._fetch(cand + "/", timeout=12)
            except Exception:
                continue
            if not html:
                continue
            if '/detail/' in html or 'class="detail"' in html:
                base = "{0.scheme}://{0.netloc}".format(urlparse(final))
                Spider.BASE_URL = base or cand
                self._base_ok = True
                return
        return

    # ---------- 解析 ----------
    @staticmethod
    def _parse_id(ids):
        if isinstance(ids, list) and len(ids) > 0:
            vid = ids[0]
        elif isinstance(ids, str):
            vid = ids
        else:
            vid = str(ids)
        if isinstance(vid, str) and vid.strip().startswith('['):
            try:
                vid = _json.loads(vid)[0]
            except Exception:
                vid = vid.strip('[]"\' ')
        vid = str(vid).strip()
        if not vid.startswith("/"):
            vid = "/detail/" + vid.strip("/") + "/"
        return vid

    @staticmethod
    def _clean(s):
        return re.sub(r'\s+', ' ', (s or '')).strip()

    def _field(self, html, label):
        m = re.search(r'<span>' + re.escape(label) + r'：</span><em>([^<]*)</em>', html)
        if m and m.group(1).strip():
            return self._clean(m.group(1))
        m = re.search(r'<span>' + re.escape(label) + r'：</span>([^<]*)', html)
        return self._clean(m.group(1)) if m else ""

    def _cards(self, html):
        """从列表页/首页提取卡片（宽松：整段按 <li> 分块）"""
        out = []
        seen = set()
        for block in re.split(r'<li[ >]', html)[1:]:
            block = block.split('</li>')[0]
            href_m = re.search(r'href="(/detail/\d+/?)[^"]*"', block)
            if not href_m:
                continue
            href = href_m.group(1)
            if not href.endswith('/'):
                href += '/'
            if href in seen:
                continue
            seen.add(href)

            title = ""
            t = re.search(r'<div class="txt">\s*<a[^>]*>([^<]+)</a>', block)
            if t:
                title = self._clean(t.group(1))
            if not title:
                t = re.search(r'title="([^"]+)"', block)
                title = self._clean(t.group(1)) if t else ""
            if not title:
                t = re.search(r'<img[^>]+alt="([^"]*)"', block)
                title = self._clean(t.group(1)) if t else ""

            pic = ""
            p = re.search(r'data-original="([^"]+)"', block) or re.search(r'data-src="([^"]+)"', block)
            if p:
                pic = p.group(1).strip()
            if pic.startswith("//"):
                pic = "https:" + pic
            elif pic.startswith("/"):
                pic = Spider.BASE_URL + pic

            remarks = ""
            r = re.search(r'<p>(.*?)</p>', block, re.DOTALL)
            if r:
                remarks = self._clean(re.sub(r'<[^>]+>', '', r.group(1)))

            out.append({"vod_id": href, "vod_name": title, "vod_pic": pic, "vod_remarks": remarks})
        return out

    # ---------- 接口 ----------
    def homeContent(self, filter=False):
        classes = [
            {"type_id": "guoman", "type_name": "国产动漫"},
            {"type_id": "riman", "type_name": "日本动漫"},
            {"type_id": "oman", "type_name": "欧美动漫"},
            {"type_id": "dmfilm", "type_name": "动漫电影"},
        ]
        return {"class": classes, "filters": {}}

    def homeVideoContent(self):
        try:
            html = self._get("/")
            return {"list": self._cards(html)}
        except Exception:
            return {"list": []}

    def categoryContent(self, tid, pg=1, filter=False, extend=None):
        try:
            pg = int(pg) if pg else 1
            tid = str(tid or "").strip()
            if tid.startswith("/"):
                base = tid.rstrip("/")
            elif tid.isdigit():
                base = "/type/" + tid
            else:
                base = "/type/" + tid
            url = base + "/" if pg <= 1 else base + "/" + str(pg) + "/"
            html = self._get(url)
            videos = self._cards(html)
            m = re.findall(r'/type/' + re.escape(base.split("/")[-1]) + r'/(\d+)/', html)
            max_pg = max([int(x) for x in m]) if m else (pg + 1 if len(videos) >= 30 else pg)
            return {"list": videos, "page": pg, "pagecount": max_pg,
                    "limit": len(videos) or 36, "total": max_pg * (len(videos) or 36)}
        except Exception:
            return {"list": [], "page": 1, "pagecount": 1}

    def detailContent(self, ids):
        vod_id = self._parse_id(ids)
        try:
            html = self._get(vod_id)
            if not html:
                return {"list": []}

            title = ""
            t = re.search(r'<div class="detail">.*?<h2>([^<]+)</h2>', html, re.DOTALL)
            if t:
                title = self._clean(t.group(1))
            if not title:
                t = re.search(r'<title>([^<]+)', html)
                if t:
                    title = self._clean(t.group(1).split('-')[0])

            cover = ""
            c = re.search(r'<div class="cover">\s*<img[^>]+(?:data-original|src)="([^"]+)"', html)
            if c:
                cover = c.group(1).strip()
                if cover.startswith("//"):
                    cover = "https:" + cover
                elif cover.startswith("/"):
                    cover = Spider.BASE_URL + cover

            desc = ""
            d = re.search(r'class="blurb"[^>]*>(.*?)</li>', html, re.DOTALL)
            if d:
                desc = self._clean(re.sub(r'<[^>]+>', '', d.group(1)))

            vid_num = re.search(r'/detail/(\d+)', vod_id)
            num = vid_num.group(1) if vid_num else ""

            # 线路名（tabs 顺序即线路号）
            line_names = []
            tabs = re.search(r'<div class="tabs">([\s\S]*?)</div>', html)
            if tabs:
                line_names = [self._clean(x) for x in
                              re.findall(r'<a[^>]*><i[^>]*></i>([^<]+)</a>', tabs.group(1))]
                line_names = [x for x in line_names if x]
            if not line_names:
                line_names = ["高清", "ikun", "量子"]

            sources_from, sources_url = [], []
            for line in range(1, max(len(line_names), 3) + 1):
                eps, seen = [], set()
                for m in re.finditer(r'href="(/play/' + num + r'-' + str(line) + r'-(\d+)/?)"[^>]*>([^<]*)<', html):
                    ep = m.group(2)
                    if ep in seen:
                        continue
                    seen.add(ep)
                    name = self._clean(m.group(3)) or ("第" + ep.zfill(2) + "集")
                    url = m.group(1)
                    if not url.startswith("/"):
                        url = "/" + url
                    eps.append(name + "$" + Spider.BASE_URL + url)
                if eps:
                    eps.sort(key=lambda x: int(re.search(r'-(\d+)/?$', x).group(1)) if re.search(r'-(\d+)/?$', x) else 0)
                    label = line_names[line - 1] if line - 1 < len(line_names) else ("线路" + str(line))
                    sources_from.append(label)
                    sources_url.append("#".join(eps))

            vod = {
                "vod_id": vod_id,
                "vod_name": title,
                "vod_pic": cover,
                "vod_year": self._field(html, "年份"),
                "vod_area": self._field(html, "地区"),
                "vod_type": self._field(html, "类型"),
                "vod_actor": self._field(html, "主演"),
                "vod_remarks": self._field(html, "状态"),
                "vod_content": desc,
                "vod_play_from": "$$$".join(sources_from),
                "vod_play_url": "$$$".join(sources_url),
            }
            return {"list": [vod]}
        except Exception:
            return {"list": []}

    def searchContent(self, keyword, quick=False, pg=1):
        try:
            pg = int(pg) if pg else 1
            kw = quote(keyword)
            url = "/search/?wd=" + kw if pg <= 1 else "/search/?wd=" + kw + "&pageno=" + str(pg)
            html = self._get(url)
            videos = self._cards(html)
            m = re.search(r'找到\s*<em>(\d+)</em>', html)
            if m:
                max_pg = (int(m.group(1)) + 11) // 12
            else:
                pn = re.findall(r'pageno=(\d+)', html)
                max_pg = max([int(x) for x in pn]) if pn else (pg + 1 if len(videos) >= 12 else pg)
            return {"list": videos, "page": pg, "pagecount": max_pg,
                    "limit": len(videos) or 12, "total": max_pg * (len(videos) or 12)}
        except Exception:
            return {"list": [], "page": 1, "pagecount": 1}

    def playerContent(self, flag, id, vipFlags=None):
        header = {"User-Agent": self.getHeaders()["User-Agent"],
                  "Referer": Spider.BASE_URL + "/"}
        try:
            url = id if str(id).startswith("http") else Spider.BASE_URL + id
            html, _ = self._fetch(url)
            m = re.search(r"url:\s*'(https?://[^']+)'", html)
            if m and m.group(1):
                return {"parse": 0, "url": m.group(1), "header": header}
            m = re.search(r'url:\s*"(https?://[^"]+)"', html)
            if m and m.group(1):
                return {"parse": 0, "url": m.group(1), "header": header}
            m = re.search(r'(https?://[^\s\'"]+\.m3u8(?:\?[^\s\'">]*)?)', html)
            if m:
                return {"parse": 0, "url": m.group(1), "header": header}
            return {"parse": 0, "url": str(id), "header": header}
        except Exception:
            return {"parse": 0, "url": str(id), "header": header}