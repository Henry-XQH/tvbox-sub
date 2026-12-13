/* DreamBy 自定义媒体库适配器 — V9 采集站版
 * 数据源：Henry-XQH/tvbox-sub / fast/fast1_v9.json 中 type=1 的 MacCMS 采集接口
 * 接口：HOME / CATEGORY / DETAIL / SEARCH / PLAY
 */

var DB_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';

var DB_SITES = [
  { key: 'dzzy',    name: '大众', api: 'https://cdn.dzzyapi.com/api.php/provide/vod/' },
  { key: 'huya',    name: '虎牙', api: 'https://www.huyaapi.com/api.php/provide/vod/' },
  { key: 'juliang', name: '巨量', api: 'https://api.juliang.live/api/provide/vod/' },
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

/* ---------------- 基础 ---------------- */

function dbSite(key) {
  for (var i = 0; i < DB_SITES.length; i++) if (DB_SITES[i].key === key) return DB_SITES[i];
  return DB_SITES[0];
}

function dbUrl(site, params) {
  var sep = site.api.indexOf('?') >= 0 ? '&' : '?';
  return site.api + sep + params;
}

function dbFetch(url, ms) {
  return new Promise(function (resolve) {
    var done = false;
    var timer = setTimeout(function () { if (!done) { done = true; resolve(null); } }, ms || 9000);
    var p;
    try {
      p = fetch(url, { headers: { 'User-Agent': DB_UA, 'Accept': 'application/json, text/plain, */*' } });
    } catch (e) { done = true; clearTimeout(timer); resolve(null); return; }
    Promise.resolve(p).then(function (r) {
      if (!r || !r.ok) throw new Error('http');
      return r.text();
    }).then(function (txt) {
      if (done) return;
      done = true; clearTimeout(timer);
      var j = null;
      try { j = JSON.parse(txt); } catch (e) { j = null; }
      resolve(j);
    }).catch(function () {
      if (done) return;
      done = true; clearTimeout(timer); resolve(null);
    });
  });
}

function dbJson(site, params) {
  var url = dbUrl(site, params);
  return dbFetch(url).then(function (j) {
    return j ? j : dbFetch(url, 12000);
  });
}

function dbStr(v) { return v === null || v === undefined ? '' : String(v); }

function dbItem(site, v) {
  var id = site.key + ':' + dbStr(v.vod_id);
  var pic = dbStr(v.vod_pic);
  var rm = dbStr(v.vod_remarks || v.vod_remark);
  return {
    id: id, vod_id: id, vid: id,
    name: dbStr(v.vod_name), title: dbStr(v.vod_name), vod_name: dbStr(v.vod_name),
    poster: pic, cover: pic, pic: pic, image: pic, vod_pic: pic,
    remarks: rm, remark: rm, subtitle: rm, note: rm, vod_remarks: rm,
    year: dbStr(v.vod_year), area: dbStr(v.vod_area),
    type: dbStr(v.type_name), typeName: dbStr(v.type_name),
    score: dbStr(v.vod_score),
    site: site.name, source: site.key
  };
}

function dbList(items, page, pagecount, total, limit) {
  var arr = items.slice();
  var dup = items.slice();
  arr.list = dup; arr.items = dup; arr.data = dup; arr.videos = dup;
  arr.page = page || 1;
  arr.pageCount = pagecount || 1; arr.pagecount = pagecount || 1;
  arr.total = total || items.length;
  arr.limit = limit || items.length;
  arr.hasMore = (page || 1) < (pagecount || 1);
  return arr;
}

/* 取第一个参数当 id（避免纯数字被当成页码） */
function dbFirstId(args) {
  var raw = args && args.length ? args[0] : '';
  if (raw && typeof raw === 'object') raw = raw.id || raw.vod_id || '';
  if (typeof raw === 'string') {
    var s = raw.trim();
    if (!s) return '';
    if (s.charAt(0) === '{') {
      try { var o = JSON.parse(s); s = dbStr(o.id || o.vod_id); } catch (e) { s = ''; }
    }
    return s;
  }
  if (typeof raw === 'number') return '';
  return dbStr(raw);
}

function dbSplitId(id) {
  var s = dbStr(id);
  if (s.indexOf(':') > 0) {
    var p = s.split(':');
    return { siteKey: p[0], vodId: p.slice(1).join(':') };
  }
  return { siteKey: '', vodId: s };
}

function dbEpisodes(vodPlayUrl, vodPlayFrom) {
  var froms = dbStr(vodPlayFrom).split('$$$');
  var groups = dbStr(vodPlayUrl).split('$$$');
  var lines = [], flat = [];
  for (var g = 0; g < groups.length; g++) {
    var lineName = froms[g] || ('线路' + (g + 1));
    var eps = [];
    var parts = groups[g].split('#');
    for (var i = 0; i < parts.length; i++) {
      var seg = parts[i];
      if (!seg) continue;
      var idx = seg.indexOf('$');
      if (idx < 0) continue;
      var epName = seg.substring(0, idx).trim();
      var epUrl = seg.substring(idx + 1).trim();
      if (!epUrl) continue;
      var ep = { name: epName, title: epName, url: epUrl, playUrl: epUrl, index: eps.length, line: lineName };
      eps.push(ep); flat.push(ep);
    }
    if (eps.length) lines.push({ name: lineName, title: lineName, line: lineName, episodes: eps, list: eps.slice() });
  }
  return { lines: lines, flat: flat };
}

/* ---------------- 首页 ---------------- */

var DB_HOME_KEYS = ['dzzy', 'huya', 'juliang', 'ffzy', 'wujin', 'maoyan', 'niuniu', 'hongniu'];

function dbPick(keys) {
  var out = [];
  for (var i = 0; i < keys.length; i++) {
    for (var k = 0; k < DB_SITES.length; k++) if (DB_SITES[k].key === keys[i]) out.push(DB_SITES[k]);
  }
  return out;
}

function HOME() {
  var jobs = dbPick(DB_HOME_KEYS).map(function (site) {
    return dbJson(site, 'ac=detail&pg=1').then(function (j) {
      if (!j || !j.list || !j.list.length) return null;
      var items = [];
      for (var i = 0; i < j.list.length && i < 18; i++) items.push(dbItem(site, j.list[i]));
      return { id: 'home_' + site.key, title: site.name + ' · 最新', name: site.name + ' · 最新', type: 'list', items: items, list: items.slice() };
    });
  });
  return Promise.all(jobs).then(function (arr) {
    var sections = [];
    for (var i = 0; i < arr.length; i++) if (arr[i]) sections.push(arr[i]);
    var out = sections.slice();
    out.sections = sections.slice();
    out.list = sections.slice();
    out.class = DB_SITES.map(function (s) { return { id: s.key, name: s.name, type_id: s.key, type_name: s.name }; });
    return out;
  });
}

/* ---------------- 分类 ---------------- */

function CATEGORY() {
  var id = dbFirstId(arguments);
  var page = 1, typeId = '';
  for (var i = 1; i < arguments.length; i++) {
    var v = arguments[i];
    if (typeof v === 'number') page = Math.max(1, v);
    else if (typeof v === 'string' && /^\d+$/.test(v.trim())) page = Math.max(1, Number(v));
    else if (v && typeof v === 'object') {
      if (v.page) page = Math.max(1, Number(v.page));
      if (v.t) typeId = dbStr(v.t);
    }
  }
  if (id) {
    var sp = dbSplitId(id);
    var siteKey = sp.siteKey || (dbSite(id).key === id ? id : '');
    if (siteKey) return dbListByCategory(siteKey, sp.siteKey ? sp.vodId : typeId, page);
  }
  /* 无参数：返回 15 个站点作为分类 */
  var out = DB_SITES.map(function (s) {
    return { id: s.key, name: s.name, type_id: s.key, type_name: s.name, type: 'site' };
  });
  out.class = out.slice();
  out.list = out.slice();
  return Promise.resolve(out);
}

function dbListByCategory(siteKey, typeId, page) {
  var site = dbSite(siteKey);
  var params = 'ac=detail&pg=' + (page || 1);
  if (typeId) params += '&t=' + typeId;
  return dbJson(site, params).then(function (j) {
    var items = [];
    if (j && j.list) for (var i = 0; i < j.list.length; i++) items.push(dbItem(site, j.list[i]));
    if (items.length || !typeId) {
      return dbList(items, Number(j && j.page) || page || 1, Number(j && j.pagecount) || 1, Number(j && j.total) || items.length, Number(j && j.limit) || items.length);
    }
    /* 一级分类通常没有直接内容，改取它的第一个子分类 */
    return dbJson(site, 'ac=list').then(function (c) {
      var leaf = '';
      if (c && c.class) {
        for (var i2 = 0; i2 < c.class.length; i2++) {
          if (dbStr(c.class[i2].type_pid) === typeId) { leaf = dbStr(c.class[i2].type_id); break; }
        }
      }
      if (!leaf) return dbList([], page || 1, 1, 0, 0);
      return dbJson(site, 'ac=detail&pg=' + (page || 1) + '&t=' + leaf).then(function (j2) {
        var it2 = [];
        if (j2 && j2.list) for (var i3 = 0; i3 < j2.list.length; i3++) it2.push(dbItem(site, j2.list[i3]));
        return dbList(it2, Number(j2 && j2.page) || page || 1, Number(j2 && j2.pagecount) || 1, Number(j2 && j2.total) || it2.length, Number(j2 && j2.limit) || it2.length);
      });
    });
  });
}

/* ---------------- 详情 ---------------- */

function DETAIL() {
  var id = dbFirstId(arguments);
  if (!id) return Promise.resolve({ id: '', name: '', episodes: [], lines: [] });
  var sp = dbSplitId(id);
  var site = sp.siteKey ? dbSite(sp.siteKey) : DB_SITES[0];
  return dbJson(site, 'ac=detail&ids=' + encodeURIComponent(sp.vodId)).then(function (j) {
    if (!j || !j.list || !j.list.length) return { id: id, name: '', episodes: [], lines: [] };
    var v = j.list[0];
    var pic = dbStr(v.vod_pic);
    var rm = dbStr(v.vod_remarks);
    var eps = dbEpisodes(v.vod_play_url, v.vod_play_from);
    return {
      id: id, vod_id: id, vid: id,
      name: dbStr(v.vod_name), title: dbStr(v.vod_name), vod_name: dbStr(v.vod_name),
      poster: pic, cover: pic, pic: pic, image: pic, vod_pic: pic,
      remark: rm, remarks: rm, subtitle: rm, vod_remarks: rm,
      year: dbStr(v.vod_year), area: dbStr(v.vod_area),
      type: dbStr(v.type_name), actor: dbStr(v.vod_actor), director: dbStr(v.vod_director),
      score: dbStr(v.vod_score),
      desc: dbStr(v.vod_content), content: dbStr(v.vod_content), overview: dbStr(v.vod_content), vod_content: dbStr(v.vod_content),
      site: site.name,
      episodes: eps.flat, playlist: eps.flat, list: eps.flat, lines: eps.lines,
      url: eps.flat.length ? eps.flat[0].url : '',
      playUrl: eps.flat.length ? eps.flat[0].url : '',
      vod_play_url: dbStr(v.vod_play_url), vod_play_from: dbStr(v.vod_play_from)
    };
  });
}

/* ---------------- 搜索 ---------------- */

var DB_SEARCH_KEYS = ['dzzy', 'huya', 'juliang', 'ffzy', 'wujin', 'maoyan', 'niuniu', 'hongniu', 'modu', 'huohu'];

function SEARCH() {
  var kw = '', page = 1;
  for (var i = 0; i < arguments.length; i++) {
    var v = arguments[i];
    if (!v) continue;
    if (typeof v === 'string') {
      var s = v.trim();
      if (!s) continue;
      if (s.charAt(0) === '{') { try { var o = JSON.parse(s); kw = dbStr(o.key || o.wd || o.keyword || o.q); if (o.page) page = Number(o.page) || 1; continue; } catch (e) {} }
      if (/^\d+$/.test(s)) { page = Number(s) || 1; continue; }
      if (!kw) kw = s;
    } else if (typeof v === 'object') {
      if (v.key || v.wd || v.keyword || v.q) kw = dbStr(v.key || v.wd || v.keyword || v.q);
      if (v.page) page = Number(v.page) || 1;
    }
  }
  if (!kw) return Promise.resolve(dbList([], 1, 1, 0, 0));
  var jobs = dbPick(DB_SEARCH_KEYS).map(function (site) {
    return dbJson(site, 'ac=detail&wd=' + encodeURIComponent(kw) + '&pg=' + page).then(function (j) {
      var out = [];
      if (j && j.list) for (var k = 0; k < j.list.length; k++) out.push(dbItem(site, j.list[k]));
      return out;
    });
  });
  return Promise.all(jobs).then(function (arr) {
    var seen = {}, merged = [];
    for (var i2 = 0; i2 < arr.length; i2++) {
      for (var j2 = 0; j2 < arr[i2].length; j2++) {
        var it = arr[i2][j2];
        if (!it.name || seen[it.name]) continue;
        seen[it.name] = 1;
        merged.push(it);
      }
    }
    return dbList(merged, page, 1, merged.length, merged.length);
  });
}

/* ---------------- 播放 ---------------- */

function PLAY() {
  var id = dbFirstId(arguments);
  var ep = 0;
  for (var i = 1; i < arguments.length; i++) {
    var v = arguments[i];
    if (typeof v === 'number') ep = v;
    else if (typeof v === 'string' && /^\d+$/.test(v.trim())) ep = Number(v);
    else if (v && typeof v === 'object' && v.ep !== undefined) ep = Number(v.ep) || 0;
  }
  if (/^https?:\/\//i.test(id)) {
    return Promise.resolve({ url: id, playUrl: id, headers: { 'User-Agent': DB_UA }, episodes: [] });
  }
  return DETAIL(id).then(function (info) {
    if (info && info.episodes && info.episodes.length) return info;
    return DETAIL(id);
  }).then(function (info) {
    if (!info || !info.episodes || !info.episodes.length) {
      return { url: '', playUrl: '', episodes: [], error: 'no episode' };
    }
    var one = info.episodes[ep] || info.episodes[0];
    return {
      url: one.url, playUrl: one.url,
      name: one.name, index: one.index,
      episodes: info.episodes, playlist: info.episodes,
      headers: { 'User-Agent': DB_UA },
      detail: info
    };
  });
}

/* ---------------- 导出 ---------------- */

var DB_API = {
  HOME: HOME, home: HOME, Home: HOME, INDEX: HOME, index: HOME, DISCOVER: HOME, discover: HOME,
  CATEGORY: CATEGORY, category: CATEGORY, CLASS: CATEGORY, classes: CATEGORY, CATEGORIES: CATEGORY, categories: CATEGORY,
  TYPES: CATEGORY, types: CATEGORY, LIST: CATEGORY, list: CATEGORY,
  DETAIL: DETAIL, detail: DETAIL, INFO: DETAIL, info: DETAIL, VOD: DETAIL, vod: DETAIL,
  SEARCH: SEARCH, search: SEARCH, SO: SEARCH, FIND: SEARCH, find: SEARCH,
  PLAY: PLAY, play: PLAY, PARSE: PLAY, parse: PLAY, RESOLVE: PLAY, resolve: PLAY, PLAYURL: PLAY, playUrl: PLAY
};

for (var dbKey in DB_API) {
  if (Object.prototype.hasOwnProperty.call(DB_API, dbKey)) {
    try { globalThis[dbKey] = DB_API[dbKey]; } catch (e) {}
  }
}
if (typeof module !== 'undefined' && module.exports) module.exports = DB_API;
if (typeof exports !== 'undefined') {
  for (var dbK in DB_API) if (Object.prototype.hasOwnProperty.call(DB_API, dbK)) exports[dbK] = DB_API[dbK];
}