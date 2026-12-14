/* DreamBy 小程序媒体库适配器 — V9 采集站版
 * 规范对齐 mini-library：WidgetMetadata + getManifest / getHome / getHomeSection /
 * getCategory / getDetail / getResourceVersions / resolvePlayback / search
 * 数据源：Henry-XQH/tvbox-sub / fast/fast1_v9.json 中 type=1 的 MacCMS 采集接口
 */

WidgetMetadata = {
  id: 'v9-cms-library',
  name: 'V9采集版',
  title: 'V9采集版',
  version: '1.0.0',
  requiredVersion: '0.0.1',
  description: '把 tvbox-sub 的 V9 采集站做成 DreamBy 媒体库',
  author: 'Doubao'
};

var UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';

var SITES = [
  { key: 'dzzy',    name: '大众', api: 'https://cdn.dzzyapi.com/api.php/provide/vod/' },
  { key: 'huya',    name: '虎牙', api: 'https://www.huyaapi.com/api.php/provide/vod/' },
  { key: 'ffzy',    name: '非凡', api: 'http://ffzy.tv/api.php/provide/vod/' },
  { key: 'wujin',   name: '无尽', api: 'https://api.wujinapi.me/api.php/provide/vod/' },
  { key: 'jinying', name: '金鹰', api: 'https://jinyingzy.com/api.php/provide/vod' },
  { key: 'zy360',   name: '360',  api: 'https://360zy.com/api.php/provide/vod/' },
  { key: 'maoyan',  name: '猫眼', api: 'https://maoyanzy.com/api.php/provide/vod/' },
  { key: 'niuniu',  name: '牛牛', api: 'https://api.niuniuzy.me/api.php/provide/vod/' },
  { key: 'hongniu', name: '红牛', api: 'https://www.hongniuzy3.com/api.php/provide/vod/' },
  { key: 'modu',    name: '墨斗', api: 'https://www.mdzyapi.com/api.php/provide/vod/' },
  { key: 'youzhi',  name: '优质', api: 'https://api.yyzy-tv.vip/inc/api_mac10_all.php' },
  { key: 'huohu',   name: '火狐', api: 'https://hhzyapi.com/api.php/provide/vod/' },
  { key: 'modou',   name: '魔都', api: 'https://caiji.moduapi.cc/api.php/provide/vod/' },
  { key: 'taopian', name: '淘片', api: 'https://taopianapi.com/cjapi/mc/vod/json.html' }
];

var HOME_KEYS = ['dzzy', 'huya', 'ffzy', 'wujin', 'maoyan', 'niuniu', 'hongniu', 'modu'];
var SEARCH_KEYS = ['dzzy', 'huya', 'ffzy', 'wujin', 'maoyan', 'niuniu', 'hongniu', 'modu', 'huohu', 'zy360'];
var ID_PREFIX = 'v9:';

/* ---------------- 工具 ---------------- */

function str(v) { return v === null || v === undefined ? '' : String(v); }

function obj(v) {
  if (typeof v === 'string') {
    try { return JSON.parse(v) || {}; } catch (e) { return {}; }
  }
  return v && typeof v === 'object' ? v : {};
}

function siteByKey(key) {
  for (var i = 0; i < SITES.length; i++) if (SITES[i].key === key) return SITES[i];
  return null;
}

function pickSites(keys) {
  var out = [];
  for (var i = 0; i < keys.length; i++) {
    var s = siteByKey(keys[i]);
    if (s) out.push(s);
  }
  return out;
}

function apiUrl(site, params) {
  return site.api + (site.api.indexOf('?') >= 0 ? '&' : '?') + params;
}

async function httpText(url) {
  var headers = { 'User-Agent': UA, 'Accept': 'application/json, text/plain, */*' };
  if (typeof Widget !== 'undefined' && Widget.http && typeof Widget.http.get === 'function') {
    var r = await Widget.http.get(url, { headers: headers, timeout: 8 });
    var d = r && r.data !== undefined ? r.data : r;
    if (d && typeof d === 'object') return JSON.stringify(d);
    return str(d);
  }
  var resp = await fetch(url, { headers: headers });
  return await resp.text();
}

/* ---- 缓存：优先用宿主 $cache / Widget.cache，其次进程内 ---- */

var MEM = {};

function cacheApi() {
  if (typeof $cache !== 'undefined' && $cache) return $cache;
  if (typeof Widget !== 'undefined' && Widget.cache) return Widget.cache;
  return null;
}

function cacheGet(key) {
  var api = cacheApi();
  var hit = MEM[key];
  if (!hit && api && api.get) {
    try { var got = api.get(key); if (got) hit = typeof got === 'string' ? JSON.parse(got) : got; } catch (e) {}
  }
  if (!hit || !(hit.expires > Date.now())) return null;
  return hit.value;
}

function cacheSet(key, value, seconds) {
  var entry = { expires: Date.now() + seconds * 1000, value: value };
  MEM[key] = entry;
  var api = cacheApi();
  try { if (api && api.set) api.set(key, entry); } catch (e) {}
}

async function cached(key, seconds, loader) {
  var hit = cacheGet(key);
  if (hit) return hit;
  var value = await loader();
  cacheSet(key, value, seconds);
  return value;
}

/* 到点就放弃，避免某个慢站拖住整屏 */
function deadline(promise, ms) {
  return new Promise(function (resolve) {
    var done = false;
    var timer = setTimeout(function () { if (!done) { done = true; resolve(null); } }, ms);
    Promise.resolve(promise).then(function (v) {
      if (done) return;
      done = true;
      clearTimeout(timer);
      resolve(v);
    }).catch(function () {
      if (done) return;
      done = true;
      clearTimeout(timer);
      resolve(null);
    });
  });
}

async function apiGet(site, params) {
  var text = '';
  try { text = await httpText(apiUrl(site, params)); } catch (e) { text = ''; }
  if (!text) return null;
  try { return JSON.parse(text); } catch (e) { return null; }
}

function itemId(site, vodId) { return ID_PREFIX + site.key + ':' + str(vodId); }

function parseItemId(id) {
  var s = str(id);
  if (s.indexOf(ID_PREFIX) === 0) s = s.slice(ID_PREFIX.length);
  var i = s.indexOf(':');
  if (i < 0) return { site: s, vodId: '' };
  return { site: s.slice(0, i), vodId: s.slice(i + 1) };
}

function guessType(v) {
  var marks = str(v.vod_remarks) + ' ' + str(v.vod_name);
  return /第.+[集季期话話]|全\d+集|更新至|连载|停更/.test(marks) ? 'series' : 'movie';
}

function toItem(site, v) {
  var pic = str(v.vod_pic);
  var rm = str(v.vod_remarks || v.vod_remark);
  var id = itemId(site, v.vod_id);
  return {
    id: id,
    title: str(v.vod_name),
    subtitle: rm || site.name,
    type: guessType(v),
    poster: pic,
    backdrop: pic,
    overview: str(v.vod_content).replace(/<[^>]+>/g, '').slice(0, 200),
    year: Number(v.vod_year) || undefined,
    remarks: rm,
    badges: [site.name],
    providerIds: { v9: id, source: WidgetMetadata.id },
    action: { type: 'detail', id: id, itemId: id }
  };
}

function listPage(id, title, items, page, more) {
  return {
    pageType: 'category',
    id: id,
    title: title,
    style: 'media.posterGrid',
    itemAspectRatio: '2:3',
    items: items,
    page: page,
    hasMore: !!more
  };
}

function categoryAction(pageId, title) {
  return { type: 'category', id: pageId, pageId: pageId, title: title, itemAspectRatio: '2:3' };
}

/* ---------------- Manifest ---------------- */

function getManifest() {
  var m = {};
  for (var k in WidgetMetadata) if (Object.prototype.hasOwnProperty.call(WidgetMetadata, k)) m[k] = WidgetMetadata[k];
  m.capabilities = {
    home: true,
    category: true,
    detail: true,
    search: true,
    resourceVersions: true,
    playback: true,
    playbackHistory: false,
    resourceMatching: false
  };
  m.aggregation = { search: true, playbackHistory: false, resourceMatching: false };
  m.parameters = [];
  return m;
}

/* ---------------- 首页 ---------------- */

async function getHome() {
  return cached('v9:home', 300, loadHome);
}

async function loadHome() {
  var sites = pickSites(HOME_KEYS);
  var sections = [];
  var hero = [];
  var jobs = sites.map(function (site) {
    return deadline(apiGet(site, 'ac=detail&pg=1').then(function (j) {
      if (!j || !j.list || !j.list.length) return null;
      var items = [];
      for (var i = 0; i < j.list.length && i < 12; i++) {
        var it = toItem(site, j.list[i]);
        if (it.title) items.push(it);
      }
      if (!items.length) return null;
      return { site: site, items: items };
    }).catch(function () { return null; }), 7000);
  });
  var done = await Promise.all(jobs);
  for (var i2 = 0; i2 < done.length; i2++) {
    var d = done[i2];
    if (!d) continue;
    var pageId = 'cat:' + d.site.key;
    sections.push({
      id: 'home-' + d.site.key,
      title: d.site.name + ' · 最新',
      style: 'discover.posterCompact',
      itemAspectRatio: '2:3',
      items: d.items,
      more: categoryAction(pageId, d.site.name),
      moreAction: categoryAction(pageId, d.site.name)
    });
    if (hero.length < 6) {
      var extra = [];
      for (var h = 0; h < d.items.length && h < 2; h++) {
        var copy = {};
        for (var kk in d.items[h]) if (Object.prototype.hasOwnProperty.call(d.items[h], kk)) copy[kk] = d.items[h][kk];
        copy.aspectRatio = '16:9';
        extra.push(copy);
      }
      hero = hero.concat(extra);
      if (hero.length > 6) hero = hero.slice(0, 6);
    }
  }

  var channels = SITES.map(function (s) {
    var found = null;
    for (var i3 = 0; i3 < sections.length; i3++) if (sections[i3].id === 'home-' + s.key) found = sections[i3];
    return {
      id: 'cat:' + s.key,
      title: s.name,
      type: 'category',
      previewItems: found ? found.items.slice(0, 3) : [],
      action: categoryAction('cat:' + s.key, s.name)
    };
  });
  sections.unshift({
    id: 'v9-channels',
    title: '站点',
    style: 'discover.annualPosterStack',
    items: channels
  });

  var result = {
    pageType: 'home',
    id: 'v9-home',
    title: 'V9 采集',
    heroAspectRatio: '16:9',
    sections: sections
  };
  if (hero.length) result.hero = hero;
  return result;
}

async function getHomeSection(ctx) {
  var args = obj(ctx);
  var id = str(args.sectionId || args.id);
  try {
    var home = await getHome();
    for (var i = 0; i < home.sections.length; i++) {
      if (home.sections[i].id === id) {
        var s = home.sections[i];
        s.lazy = false;
        return s;
      }
    }
  } catch (e) {}
  return { id: id, title: args.title || 'V9 采集', style: 'discover.posterCompact', items: [], lazy: false };
}

/* ---------------- 分类 ---------------- */

async function getCategory(ctx) {
  var args = obj(ctx);
  var page = Number(args.page) > 0 ? Number(args.page) : 1;
  var pageId = str(args.pageId || args.id || 'cat:dzzy');
  return cached('v9:c:' + pageId + ':' + page, 180, function () { return loadCategory(pageId, page); });
}

async function loadCategory(pageId, page) {
  var bare = pageId.indexOf('cat:') === 0 ? pageId.slice(4) : pageId;

  var parts = bare.split(':');
  var site = siteByKey(parts[0]) || SITES[0];
  var typeId = parts.length > 1 ? parts[1] : '';
  var title = site.name + (typeId ? ' · ' + typeId : '');

  var j = await apiGet(site, 'ac=detail&pg=' + page + (typeId ? '&t=' + typeId : ''));

  if (typeId && (!j || !j.list || !j.list.length)) {
    var cls = await apiGet(site, 'ac=list');
    var leaf = '';
    if (cls && cls.class) {
      for (var i = 0; i < cls.class.length; i++) {
        if (str(cls.class[i].type_pid) === typeId) { leaf = str(cls.class[i].type_id); break; }
      }
    }
    if (leaf) {
      typeId = leaf;
      j = await apiGet(site, 'ac=detail&pg=' + page + '&t=' + leaf);
    }
  }

  var items = [];
  if (j && j.list) {
    for (var i2 = 0; i2 < j.list.length; i2++) {
      var it = toItem(site, j.list[i2]);
      if (it.title) items.push(it);
    }
  }
  var pageCount = Number(j && j.pagecount) || 1;
  return listPage('cat:' + site.key + (typeId ? ':' + typeId : ''), title, items, page, page < pageCount);
}

/* ---------------- 搜索 ---------------- */

async function search(ctx) {
  var args = obj(ctx);
  var page = Number(args.page) > 0 ? Number(args.page) : 1;
  var query = str(args.query || args.keyword || args.wd || args.text).trim();
  return cached('v9:s:' + query + ':' + page, 300, function () { return doSearch(query, page); });
}

async function doSearch(query, page) {
  var pid = 'search:' + encodeURIComponent(query);
  if (!query) {
    var empty = listPage(pid, '搜索', [], page, false);
    empty.pageType = 'search';
    empty.keyword = query;
    return empty;
  }
  var jobs = pickSites(SEARCH_KEYS).map(function (site) {
    return apiGet(site, 'ac=detail&wd=' + encodeURIComponent(query) + '&pg=' + page).then(function (j) {
      var out = [];
      if (j && j.list) {
        for (var i = 0; i < j.list.length; i++) {
          var it = toItem(site, j.list[i]);
          if (it.title) out.push(it);
        }
      }
      return out;
    }).catch(function () { return []; });
  });
  var arr = await Promise.all(jobs);
  var seen = {};
  var merged = [];
  for (var i2 = 0; i2 < arr.length; i2++) {
    for (var j2 = 0; j2 < arr[i2].length; j2++) {
      var it2 = arr[i2][j2];
      var sig = it2.title.replace(/\s+/g, '');
      if (seen[sig]) continue;
      seen[sig] = 1;
      merged.push(it2);
    }
  }
  var result = listPage(pid, '搜索 ' + query, merged, page, false);
  result.pageType = 'search';
  result.keyword = query;
  return result;
}

/* ---------------- 详情 ---------------- */

function splitPlayUrl(vodPlayUrl, vodPlayFrom) {
  var froms = str(vodPlayFrom).split('$$$');
  var groups = str(vodPlayUrl).split('$$$');
  var lines = [];
  for (var g = 0; g < groups.length; g++) {
    var name = froms[g] || ('线路' + (g + 1));
    var eps = [];
    var segs = groups[g].split('#');
    for (var i = 0; i < segs.length; i++) {
      var seg = segs[i];
      if (!seg) continue;
      var p = seg.indexOf('$');
      if (p < 0) continue;
      var epName = seg.slice(0, p).trim();
      var epUrl = seg.slice(p + 1).trim();
      if (!epUrl) continue;
      eps.push({ title: epName || ('第' + (eps.length + 1) + '集'), url: epUrl });
    }
    if (eps.length) lines.push({ id: 'line' + g, name: name, episodes: eps });
  }
  return lines;
}

async function loadDetail(id) {
  return cached('v9:d:' + id, 600, function () { return fetchDetail(id); });
}

async function fetchDetail(id) {
  var parsed = parseItemId(id);
  var site = siteByKey(parsed.site) || SITES[0];
  var j = await apiGet(site, 'ac=detail&ids=' + encodeURIComponent(parsed.vodId));
  if (!j || !j.list || !j.list.length) throw new Error('详情暂时取不到，请稍后重试（' + site.name + '）');
  var v = j.list[0];
  var lines = splitPlayUrl(v.vod_play_url, v.vod_play_from);
  var firstLine = lines[0];
  var isSeries = !!firstLine && firstLine.episodes.length > 1;
  var pic = str(v.vod_pic);
  var episodes = [];
  if (isSeries) {
    for (var i = 0; i < firstLine.episodes.length; i++) {
      episodes.push({
        id: 'ep' + i,
        title: firstLine.episodes[i].title,
        episodeNumber: i + 1,
        action: { type: 'play', itemId: id, seasonId: 's1', episodeId: 'ep' + i }
      });
    }
  }
  var cast = [];
  var actors = str(v.vod_actor).split(/[,，\/]/);
  for (var a = 0; a < actors.length && a < 12; a++) {
    var nm = actors[a].trim();
    if (nm) cast.push({ name: nm });
  }
  var facts = [];
  if (str(v.vod_director)) facts.push({ title: '导演', value: str(v.vod_director) });
  if (str(v.vod_area)) facts.push({ title: '地区', value: str(v.vod_area) });
  if (str(v.vod_lang)) facts.push({ title: '语言', value: str(v.vod_lang) });
  if (str(v.vod_remarks)) facts.push({ title: '状态', value: str(v.vod_remarks) });

  var detail = {
    pageType: 'detail',
    id: id,
    title: str(v.vod_name),
    type: isSeries ? 'series' : 'movie',
    poster: pic,
    detailImageAspectRatio: '2:3',
    prefersPosterAsDetailBackdropOnPhone: true,
    overview: str(v.vod_content).replace(/<[^>]+>/g, '').trim(),
    genres: str(v.type_name || v.vod_class).split(/[,，\/]/).filter(Boolean),
    cast: cast,
    facts: facts,
    year: Number(v.vod_year) || undefined,
    seasons: isSeries ? [{ id: 's1', title: '选集', seasonNumber: 1, episodes: episodes }] : [],
    recommendations: []
  };
  if (!isSeries) detail.resourceGroups = buildGroups(id, lines, 'movie', false);
  return { detail: detail, lines: lines, isSeries: isSeries, raw: v, site: site };
}

function buildGroups(id, lines, episodeId, isSeries) {
  var versions = [];
  for (var i = 0; i < lines.length; i++) {
    var line = lines[i];
    var idx = isSeries ? (Number(str(episodeId).replace('ep', '')) || 0) : 0;
    var ep = line.episodes[idx];
    if (!ep) continue;
    var versionId = 'play:' + id + '|' + idx + '|' + i;
    versions.push({
      id: versionId,
      name: line.name,
      subtitle: ep.title,
      action: {
        type: 'play',
        itemId: id,
        seasonId: isSeries ? 's1' : undefined,
        episodeId: episodeId,
        versionId: versionId
      }
    });
  }
  return versions.length ? [{ id: 'v9-lines', title: '播放线路', versions: versions }] : [];
}

async function getDetail(ctx) {
  var args = obj(ctx);
  var id = str(args.itemId || args.id);
  if (!id) throw new Error('缺少影片 id');
  var data = await loadDetail(id);
  return data.detail;
}

async function getResourceVersions(ctx) {
  var args = obj(ctx);
  var id = str(args.itemId || args.id);
  var data = await loadDetail(id);
  var episodeId = str(args.episodeId) || (data.isSeries ? 'ep0' : 'movie');
  return {
    itemId: id,
    seasonId: data.isSeries ? 's1' : undefined,
    episodeId: episodeId,
    groups: buildGroups(id, data.lines, episodeId, data.isSeries)
  };
}

/* ---------------- 播放 ---------------- */

async function resolvePlayback(ctx) {
  var args = obj(ctx);
  var versionId = str(args.versionId);
  var id = str(args.itemId || args.id);
  var idx = 0;
  var lineIndex = 0;

  if (versionId.indexOf('play:') === 0) {
    var parts = versionId.slice(5).split('|');
    id = parts[0] || id;
    idx = Number(parts[1]) || 0;
    lineIndex = Number(parts[2]) || 0;
  } else if (args.episodeId) {
    idx = Number(str(args.episodeId).replace('ep', '')) || 0;
  }

  if (!id) throw new Error('缺少影片 id，无法播放');
  var data = await loadDetail(id);
  var line = data.lines[lineIndex] || data.lines[0];
  if (!line) throw new Error('该影片没有可用线路，请换一个源试试');
  var ep = line.episodes[idx] || line.episodes[0];
  if (!ep) throw new Error('该线路没有这一集，请切换线路');
  var url = ep.url;
  if (url.indexOf('//') === 0) url = 'https:' + url;
  if (!/^https?:\/\//i.test(url)) throw new Error('该线路没有直连地址，请切换线路');
  var mediaPath = url.split(/[?#]/)[0];
  var ext = (mediaPath.match(/\.(m3u8|mp4|m4v|mov|mkv|webm)$/i) || [])[1];
  return {
    url: url,
    container: ext ? ext.toLowerCase() : 'm3u8',
    headers: { 'User-Agent': UA },
    isLive: false,
    streamKind: 'vod'
  };
}

/* ---------------- 导出 ---------------- */

var LIB = {
  WidgetMetadata: WidgetMetadata,
  getManifest: getManifest,
  getHome: getHome,
  getHomeSection: getHomeSection,
  getCategory: getCategory,
  getDetail: getDetail,
  getResourceVersions: getResourceVersions,
  resolvePlayback: resolvePlayback,
  search: search,
  matchResources: async function () { return { results: [] }; }
};

if (typeof module !== 'undefined' && module.exports) module.exports = LIB;
if (typeof exports !== 'undefined') {
  for (var k2 in LIB) if (Object.prototype.hasOwnProperty.call(LIB, k2)) exports[k2] = LIB[k2];
}
globalThis.getManifest = getManifest;
globalThis.getHome = getHome;
globalThis.getHomeSection = getHomeSection;
globalThis.getCategory = getCategory;
globalThis.getDetail = getDetail;
globalThis.getResourceVersions = getResourceVersions;
globalThis.resolvePlayback = resolvePlayback;
globalThis.search = search;