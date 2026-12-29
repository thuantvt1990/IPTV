// Plugin tạo bởi "Tạo Plugin". Chỉ cần sửa CONFIG khi web đổi giao diện.
var CONFIG = {
    "name": "Duavn Plugin",
    "id": "Duavnplugin",
    "version": "1.0.0",
    "baseUrl": "https:\/\/duavn.cyou",
    "sections": [
        [
            "Mới cập nhật",
            ""
        ],
        [
            "Most Voted",
            "category\/xi-cang-dan\/?order=most_voted"
        ],
        [
            "Most Viewed",
            "category\/xi-cang-dan\/?order=most_viewed"
        ],
        [
            "Most Discussed",
            "category\/xi-cang-dan\/?order=most_discussed"
        ],
        [
            "Recent",
            "category\/xi-cang-dan\/?order=recent"
        ],
        [
            "Featured",
            "category\/xi-cang-dan\/?order=featured"
        ],
        [
            "Random",
            "category\/xi-cang-dan\/?order=random"
        ],
        [
            "Show Hàng",
            "category\/show-hang"
        ],
        [
            "Xì Căng Đan",
            "category\/xi-cang-dan"
        ],
        [
            "Lộ Hàng",
            "category\/lo-hang"
        ],
        [
            "ĐANG HOT - Xăm cho em gái vú to hơn đầu",
            "xam-cho-em-gai-vu-to-hon-dau"
        ]
    ],
    "pagePattern": "?page={page}",
    "searchPattern": "\/?s={q}&paged={page}",
    "cardTag": "article",
    "cardClass": "post",
    "movieRegex": "^[^\/?]+$",
    "episodeRegex": "\\\/tap-(\\d+)(?:-sv(\\d+))?",
    "serverSelector": "",
    "playerSelector": "video",
    "adBlock": "doubleclick|googlesyndication|googleadservices|adsterra|popads|popcash|propeller|exoclick|juicyads|hilltopads|onclick|clickadu|monetag",
    "sandbox": "0",
    "skipPlayer": "",
    "moreUrl": "",
    "moreMethod": "GET",
    "moreBody": "",
    "moreSize": "0",
    "apiList": "",
    "apiItemsPath": "",
    "apiTitle": "",
    "apiId": "",
    "apiPoster": "",
    "imageBase": "",
    "apiSearch": "",
    "apiDetail": "",
    "apiEpisodesPath": "",
    "apiEpName": "",
    "apiEpLink": ""
};

// ---------- Web đổi tên miền ----------
function hostName(u) { return (String(u || "").match(/^https?:\/\/(?:www\.)?([^\/?#:]+)/i) || [])[1] || ""; }
// Link ghi tên miền cũ được chuyển sang tên miền đang dùng
function moveDomain(url) {
    var h = hostName(url);
    return h && (CONFIG.oldDomains || []).indexOf(h) >= 0 ? url.replace(/^https?:\/\/[^\/?#]+/i, CONFIG.baseUrl) : url;
}
// Trang nhận được ghi địa chỉ chính ở tên miền mới (cùng tên web, khác đuôi) thì dùng tên miền đó
function followDomain(html) {
    var m = String(html || "").match(/<link[^>]+rel=["']canonical["'][^>]*href=["'](https?:\/\/[^\/"']+)/i) ||
        String(html || "").match(/<meta[^>]+property=["']og:url["'][^>]*content=["'](https?:\/\/[^\/"']+)/i);
    if (!m) return;
    var now = hostName(m[1]), old = hostName(CONFIG.baseUrl);
    var name = function (h) { return h.split(".").slice(-2)[0].replace(/\d+$/, ""); };
    if (now && old && now !== old && name(now) === name(old)) {
        CONFIG.oldDomains = (CONFIG.oldDomains || []).concat(old);
        CONFIG.baseUrl = m[1];
    }
}

function getManifest() {
    return JSON.stringify({ id: CONFIG.id, name: CONFIG.name, version: CONFIG.version,
        baseUrl: CONFIG.baseUrl, iconUrl: CONFIG.baseUrl + "/favicon.ico",
        isEnabled: true, type: "MOVIE", playerType: "embed", debug: true });
}
function getBaseUrl() { return CONFIG.baseUrl; }

function getHomeSections() {
    var big = CONFIG.sections.filter(function (s) { return s[0].indexOf(" - ") < 0; });
    var home = (big.length >= 3 ? big : CONFIG.sections).slice(0, 8);
    return JSON.stringify(home.map(function (s, i) {
        return { slug: s[1], title: s[0], type: i === home.length - 1 ? "Grid" : "Horizontal", path: "" };
    }));
}
function getPrimaryCategories() {
    return JSON.stringify(CONFIG.sections.map(function (s) { return { name: s[0], slug: s[1] }; }));
}
function getFilterConfig() {
    return JSON.stringify({ sort: [], category: CONFIG.sections.filter(function (s) { return s[1]; })
        .map(function (s) { return { name: s[0], value: s[1] }; }) });
}

function absolute(url) {
    if (!url) return "";
    if (url.indexOf("//") === 0) return "https:" + url;
    if (/^https?:/i.test(url)) return moveDomain(url);
    return CONFIG.baseUrl + "/" + url.replace(/^\//, "");
}
// ---------- Dữ liệu từ API (JSON) và JSON-LD ----------
function json(text) {
    var t = String(text || "").replace(/^[\uFEFF\s]+/, "");
    if (t.charAt(0) !== "{" && t.charAt(0) !== "[") return null;
    try { return JSON.parse(t); } catch (e) { return null; }
}
// Đi theo đường dẫn "data.items" ; dấu * nghĩa là mọi phần tử của mảng
function dig(obj, path) {
    var cur = [obj];
    (path ? path.split(".") : []).forEach(function (k) {
        var next = [];
        cur.forEach(function (o) {
            if (o === null || typeof o !== "object") return;
            if (k === "*") Object.keys(o).forEach(function (i) { next.push(o[i]); });
            else if (o[k] !== undefined) next.push(o[k]);
        });
        cur = next;
    });
    return cur;
}
function image2(v) {
    v = String(v || "");
    if (!v || /^(https?:)?\/\//.test(v) || !CONFIG.imageBase) return absolute(v);
    return CONFIG.imageBase.replace(/\/$/, "") + "/" + v.replace(/^\//, "");
}
function movie(id, title, poster, ep) {
    return { id: id, title: title, posterUrl: poster, backdropUrl: poster, description: "",
        year: 0, quality: "HD", episode_current: ep || "", lang: "" };
}
function apiItems(data) {
    var list = dig(data, CONFIG.apiItemsPath)[0];
    return (list instanceof Array ? list : []).map(function (m) {
        return movie(String(m[CONFIG.apiId] || ""), cleanText(String(m[CONFIG.apiTitle] || "")), image2(m[CONFIG.apiPoster]), "");
    }).filter(function (m) { return m.id && m.title; });
}
function jsonLdItems(html) {
    var out = [], re = /<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi, m;
    function walk(o) {
        if (!o || typeof o !== "object") return;
        if (o.itemListElement instanceof Array) o.itemListElement.forEach(function (e) {
            var i = e.item || e, id = moviePath(i.url), img = i.image && (i.image.url || i.image);
            if (id && i.name) out.push(movie(id, cleanText(i.name), absolute(typeof img === "string" ? img : ""), ""));
        });
        Object.keys(o).forEach(function (k) { walk(o[k]); });
    }
    while ((m = re.exec(html)) !== null) walk(json(m[1]));
    return out;
}
function apiDetail(data, apiUrl) {
    var parts = CONFIG.apiEpisodesPath.split(".*."), groups = [];
    // Có 2 tầng mảng (server -> tập) hoặc 1 tầng (chỉ danh sách tập)
    if (parts.length > 1) groups = dig(data, parts[0])[0] || [];
    else groups = [data];
    var rest = parts.length > 1 ? parts.slice(1).join(".*.") : parts[0];
    var servers = [];
    Object.keys(groups).forEach(function (g, n) {
        var list = dig(groups[g], rest)[0] || [];
        var eps = [];
        Object.keys(list).forEach(function (k, i) {
            var e = list[k], link = e && e[CONFIG.apiEpLink];
            if (!link) return;
            var name = String(e[CONFIG.apiEpName] || (i + 1));
            eps.push({ id: absolute(link), name: /^\d+$/.test(name) ? "Tập " + name : name, slug: "tap-" + (i + 1) + "-sv" + (n + 1) });
        });
        if (eps.length) servers.push({ name: "Server " + (n + 1), episodes: eps });
    });
    function first(key) {
        var found = "";
        (function walk(o, depth) {
            if (found || depth > 4 || !o || typeof o !== "object") return;
            if (typeof o[key] === "string" && o[key]) { found = o[key]; return; }
            Object.keys(o).forEach(function (k) { walk(o[k], depth + 1); });
        })(data, 0);
        return found;
    }
    var poster = image2(first(CONFIG.apiPoster));
    return JSON.stringify({ id: apiUrl || "", title: cleanText(first(CONFIG.apiTitle)), posterUrl: poster, backdropUrl: poster,
        description: cleanText(first("description") || first("content")), year: 0, rating: 0, quality: "HD", lang: "",
        casts: "", director: "", category: "", status: "", duration: "", servers: servers });
}

function getUrlList(slug, filtersJson) {
    var filters = JSON.parse(filtersJson || "{}");
    var page = parseInt(filters.page, 10) || 1;
    var url = absolute(filters.category || slug || "") || CONFIG.baseUrl + "/";
    // Web chỉ có nút "Tải thêm": app tải lại trang 1 kèm dấu tp_page, plugin tự gọi yêu cầu tải thêm
    if (page > 1 && CONFIG.moreUrl) return url.replace("{page}", 1) + (url.indexOf("?") >= 0 ? "&" : "?") + "tp_page=" + page;
    if (url.indexOf("{page}") >= 0) return url.replace("{page}", page);
    if (page > 1) {
        var add = CONFIG.pagePattern.replace("{page}", page);
        // Địa chỉ đã có ? thì tham số sau nối bằng &, chưa có thì dùng ?
        if (/^[?&]/.test(add)) url += (url.indexOf("?") >= 0 ? "&" : "?") + add.slice(1);
        else if (url.indexOf("?") >= 0) url += "&page=" + page;
        else url = url.replace(/\/$/, "") + add;
    }
    return url;
}
function getUrlSearch(keyword, filtersJson) {
    var page = parseInt(JSON.parse(filtersJson || "{}").page, 10) || 1;
    if (CONFIG.apiSearch) return CONFIG.apiSearch.replace("{q}", encodeURIComponent(keyword)).replace("{page}", page);
    return CONFIG.baseUrl + CONFIG.searchPattern.replace("{q}", encodeURIComponent(keyword)).replace("{page}", page);
}
function getUrlDetail(slug) {
    if (!slug) return "";
    if (CONFIG.apiDetail && slug.indexOf("http") !== 0) return CONFIG.apiDetail.replace("{id}", slug);
    return absolute(slug);
}
function getUrlCategories() { return CONFIG.baseUrl + "/"; }
function getUrlCountries() { return ""; }
function getUrlYears() { return ""; }

function cleanText(t) {
    return (t || "").replace(/<[^>]*>/g, " ").replace(/&#8211;/g, "-").replace(/&#8217;|&#0?39;/g, "'")
        .replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&")
        .replace(/\s+/g, " ").trim();
}
function attr(tag, name) {
    var m = (tag || "").match(new RegExp("\\s" + name + "\\s*=\\s*([\"'])([\\s\\S]*?)\\1", "i"));
    return m ? m[2] : "";
}
function image(html) {
    var tags = html.match(/<img\b[^>]*>/gi) || [];
    for (var i = 0; i < tags.length; i++) {
        var src = attr(tags[i], "data-src") || attr(tags[i], "data-lazy-src") || attr(tags[i], "data-original") || attr(tags[i], "src");
        if (src && src.indexOf("data:") !== 0) return absolute(src.replace(/&amp;/g, "&"));
    }
    var bg = html.match(/(?:data-bg=["']|url\(["']?)([^"')]+\.(?:jpe?g|png|webp)[^"')]*)/i);
    return bg ? absolute(bg[1]) : "";
}
// Đường dẫn phim (đã bỏ tên miền và dấu / ở đầu, cuối). Trả "" nếu không phải phim
function moviePath(href) {
    var url = absolute((href || "").split("#")[0]);
    // Bỏ qua khác biệt http/https và www
    var bare = function (u) { return u.replace(/^https?:\/\/(www\.)?/i, ""); };
    var root = bare(CONFIG.baseUrl) + "/";
    if (bare(url).indexOf(root) !== 0) return "";
    var path = bare(url).slice(root.length).replace(/\/$/, "");
    return path && new RegExp(CONFIG.movieRegex, "i").test(path) ? path : "";
}
// Cắt HTML thành từng khối thẻ phim
function cards(html) {
    if (!CONFIG.cardClass) return html.match(/<a\b[^>]*>[\s\S]*?<\/a>/gi) || [];
    var re = new RegExp("<" + CONFIG.cardTag + "\\b[^>]*class\\s*=\\s*[\"'](?:[^\"']*\\s)?" +
        CONFIG.cardClass.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "(?:\\s[^\"']*)?[\"'][^>]*>", "gi");
    var starts = [], m, out = [];
    while ((m = re.exec(html)) !== null) starts.push(m.index);
    for (var i = 0; i < starts.length; i++) {
        var end = i + 1 < starts.length ? starts[i + 1] : Math.min(html.length, starts[i] + 3000);
        out.push(html.slice(starts[i], end));
    }
    return out;
}
// Dự phòng khi class hoặc regex sai: mọi link cùng tên miền có ảnh bên trong
function looseItems(html) {
    var out = [], seen = {}, m, re = /(<a\b[^>]*>)([\s\S]*?)<\/a>/gi;
    var bare = function (u) { return u.replace(/^https?:\/\/(www\.)?/i, ""); };
    var root = bare(CONFIG.baseUrl) + "/";
    html = html.replace(/<(header|nav|footer|script)\b[\s\S]*?<\/\1>/gi, "");
    while ((m = re.exec(html)) !== null) {
        var url = bare(absolute(attr(m[1], "href").split("#")[0]));
        if (url.indexOf(root) !== 0) continue;
        var id = url.slice(root.length).replace(/\/$/, "");
        if (!id || seen[id] || /^(the-loai|category|tag|quoc-gia|nam|page|danh-sach|dien-vien)(\/|$)|^\?/i.test(id)) continue;
        var img = m[2].match(/<img\b[^>]*>/i), poster = image(m[2] + m[1]);
        var title = cleanText(attr(m[1], "title") || (img && attr(img[0], "alt")));
        if (!poster || !title) continue;
        seen[id] = true;
        out.push(movie(id, title, poster, ""));
    }
    return out;
}
// Điền {page}, {offset}, {nonce} và {data-...} (lấy từ nút "Tải thêm" của chính trang đó)
function fillMore(text, html, page) {
    return String(text || "").replace(/\{page\}/g, page)
        .replace(/\{offset\}/g, (page - 1) * (parseInt(CONFIG.moreSize, 10) || 0))
        .replace(/\{nonce\}/g, function () {
            var m = html.match(/nonce["']?\s*[:=]\s*["']([A-Za-z0-9]+)["']/i);
            return m ? m[1] : "";
        })
        .replace(/\{(data-[a-z0-9_-]+)\}/gi, function (all, name) {
            var tags = html.match(/<[a-z]+\b[^>]*>/gi) || [], fallback = "";
            for (var i = 0; i < tags.length; i++) {
                var v = attr(tags[i], name);
                if (!v) continue;
                if (/load[-_]?more|tai[-_]?them|xem[-_]?them/i.test(tags[i])) return encodeURIComponent(v);
                fallback = fallback || v;
            }
            return encodeURIComponent(fallback);
        });
}
function loadMore(html, page) {
    var method = String(CONFIG.moreMethod || "GET").toUpperCase();
    var headers = { "Accept": "*/*", "X-Requested-With": "XMLHttpRequest", "Referer": CONFIG.baseUrl + "/", "Origin": CONFIG.baseUrl };
    var options = { method: method, headers: headers };
    if (method !== "GET") {
        options.body = fillMore(CONFIG.moreBody, html, page);
        headers["Content-Type"] = options.body.charAt(0) === "{" ? "application/json" : "application/x-www-form-urlencoded; charset=UTF-8";
    }
    try {
        if (typeof getCookie === "function") headers.Cookie = getCookie(CONFIG.baseUrl) || "";
        var res = httpRequest(absolute(fillMore(CONFIG.moreUrl, html, page)), options);
        return res && res.isSuccessful ? String(res.body || "") : "";
    } catch (e) { console.log("Tải thêm lỗi: " + e.message); return ""; }
}
// Kết quả tải thêm có thể là đoạn HTML, hoặc JSON chứa đoạn HTML
function htmlInside(data) {
    var best = "";
    (function walk(o) {
        if (typeof o === "string") { if (o.indexOf("<a") >= 0 && o.length > best.length) best = o; }
        else if (o && typeof o === "object") Object.keys(o).forEach(function (k) { walk(o[k]); });
    })(data);
    return best;
}
function parseMore(body, page) {
    var data = json(body), piece = data ? htmlInside(data) : body;
    var items = [];
    if (piece) {
        items = JSON.parse(parseListResponse(piece, "")).items;
    } else if (data && CONFIG.apiTitle) items = apiItems(data);
    return JSON.stringify({ items: items, pagination: { currentPage: page, totalPages: items.length ? page + 1 : page,
        totalItems: items.length * page, itemsPerPage: items.length } });
}

function parseListResponse(html, apiUrl) {
    var wanted = String(apiUrl || "").match(/[?&]tp_page=(\d+)/);
    if (wanted && CONFIG.moreUrl) return parseMore(loadMore(String(html || ""), +wanted[1]), +wanted[1]);
    followDomain(html);
    var data = json(html);
    if (data) {
        var found = apiItems(data);
        var p = +((apiUrl || "").match(/[?&](?:page|p|paged)=(\d+)/) || [0, 1])[1];
        var last = 0;
        ["totalPages", "total_pages", "totalPage", "last_page"].forEach(function (k) {
            [data, data.data, data.paginate, data.pagination, data.meta].forEach(function (o) { if (!last && o && +o[k]) last = +o[k]; });
        });
        return JSON.stringify({ items: found, pagination: { currentPage: p, totalPages: last || (found.length ? p + 1 : p),
            totalItems: found.length * (last || p), itemsPerPage: found.length } });
    }
    var items = [], seen = {};
    cards(html).forEach(function (card) {
        var links = card.match(/<a\b[^>]*>/gi) || [];
        for (var i = 0; i < links.length; i++) {
            var id = moviePath(attr(links[i], "href"));
            if (!id || seen[id]) continue;
            var heading = card.match(/<h[1-6]\b[^>]*>([\s\S]*?)<\/h[1-6]>/i);
            var img = card.match(/<img\b[^>]*>/i);
            var title = cleanText(attr(links[i], "title") || (heading && heading[1]) || (img && attr(img[0], "alt")));
            if (!title) continue;
            var ep = cleanText(card).match(/(Tập\s*\d+(?:\s*\/\s*\d+)?|Full|Hoàn Tất)/i);
            var poster = image(card);
            seen[id] = true;
            items.push({ id: id, title: title, posterUrl: poster, backdropUrl: poster, description: "",
                year: 0, quality: "HD", episode_current: ep ? ep[1] : "", lang: "" });
            break;
        }
    });
    if (!items.length) items = jsonLdItems(html);
    if (!items.length) items = looseItems(html);
    return JSON.stringify({ items: items, pagination: pageInfo(html, apiUrl, items.length) });
}
function pageInfo(html, apiUrl, count) {
    var mine = CONFIG.pagePattern.replace(/^[?&]/, "\u0001").replace(/[.*+?^$()|[\]\\{}]/g, "\\$&")
        .replace("\\{page\\}", "(\\d+)").replace("\u0001", "[?&]");
    var rules = [mine, "(?:\\/page\\/|\\/trang[-\\/]|[?&](?:page|paged|p|trang)=)(\\d+)"];
    var page = 1, total = 1, m;
    rules.forEach(function (rule) {
        var cur = String(apiUrl || "").match(new RegExp(rule, "i"));
        if (cur && page === 1) page = +cur[1];
        var re = new RegExp("href=[\"'][^\"']*?" + rule, "gi");
        while ((m = re.exec(html)) !== null) if (+m[1] < 5000) total = Math.max(total, +m[1]);
    });
    var text = html.match(/Trang\s+\d+\s*(?:\/|trên|của)\s*(\d+)/i);
    if (text) total = Math.max(total, +text[1]);
    // Web chỉ có nút "Trang sau" / "Xem thêm": báo còn trang kế cho tới khi hết phim
    var more = /rel=["']next["']|class=["'][^"']*(pagination|page-numbers|wp-pagenavi|pager|load-?more)/i.test(html);
    if (count && more && total <= page) total = page + 1;
    if (count && CONFIG.moreUrl && total <= page) total = page + 1;
    total = Math.max(total, page);
    return { currentPage: page, totalPages: total, totalItems: count * total, itemsPerPage: count };
}
function parseSearchResponse(html) { return parseListResponse(html); }

function meta(html, name) {
    var tags = html.match(/<meta\b[^>]*>/gi) || [];
    for (var i = 0; i < tags.length; i++)
        if (attr(tags[i], "property") === name || attr(tags[i], "name") === name) return attr(tags[i], "content");
    return "";
}
function episodes(html) {
    var list = [], seen = {}, re = /<a\b[^>]*>/gi, m;
    var test = new RegExp(CONFIG.episodeRegex, "i");
    while ((m = re.exec(html)) !== null) {
        var href = attr(m[0], "href"), found = href.match(test);
        if (!found) continue;
        var url = absolute(href);
        if (seen[url]) continue;
        seen[url] = true;
        list.push({ url: url, ep: found[1] || String(list.length + 1), sv: found[2] || "1" });
    }
    list.sort(function (a, b) { return (parseFloat(a.ep) || 0) - (parseFloat(b.ep) || 0); });
    return list;
}
function parseMovieDetail(html, apiUrl) {
    followDomain(html);
    var data = json(html);
    if (data) return apiDetail(data, apiUrl);
    var h1 = html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i);
    var title = cleanText((h1 && h1[1]) || meta(html, "og:title"));
    if (!title) return "null";
    var poster = absolute(meta(html, "og:image")) || image(html);
    var groups = {};
    episodes(html).forEach(function (e) {
        (groups[e.sv] = groups[e.sv] || []).push({ id: e.url, name: "Tập " + e.ep, slug: "tap-" + e.ep + "-sv" + e.sv });
    });
    var servers = Object.keys(groups).map(function (sv) { return { name: "Server " + sv, episodes: groups[sv] }; });
    var pageUrl = (apiUrl || "").split("|")[0] || meta(html, "og:url");
    // Phim lẻ không có danh sách tập: phát ngay trang này
    if (!servers.length && pageUrl) servers = [{ name: "Server 1", episodes: [{ id: pageUrl, name: "Full", slug: "full" }] }];
    return JSON.stringify({ id: moviePath(pageUrl) || pageUrl, title: title, posterUrl: poster, backdropUrl: poster,
        description: cleanText(meta(html, "og:description") || meta(html, "description")), year: 0, rating: 0,
        quality: "HD", lang: "", casts: "", director: "", category: "", status: "", duration: "", servers: servers });
}

// ===== Trình phát lấy từ plugin ghienphim (che trang, tách khung, gỡ quảng cáo, nút điều khiển, remote TV) =====
var PLAYER_JS = `(function boot() {
    var BAKED = __EPS__;
    // Trong khung trình phát chỉ làm một việc: chặn tự nhảy qua đoạn giới thiệu (gây nạp lại liên tục)
    if (window !== window.top) { controls(); return; }
    function controls() {
        if (window.__hh3dFrame) return;
        if (!document.documentElement) { setTimeout(controls, 50); return; }
        window.__hh3dFrame = true;

        var playing = false;
        document.addEventListener('timeupdate', function (e) {
            if (!playing && !e.target.paused && e.target.currentTime > 1) {
                playing = true;
                window.top.postMessage('hh3d:play', '*');
            }
        }, true);

        var fit = document.createElement('style');
        fit.textContent =
            'html,body{margin:0!important;padding:0!important;overflow:hidden!important;background:#000!important}' +
            '.jwplayer{position:fixed!important;top:0!important;left:0!important;width:100vw!important;height:100vh!important;' +
            'max-width:none!important;max-height:none!important;margin:0!important;padding:0!important;transform:none!important}' +
            '.jwplayer video{position:absolute!important;width:100%!important;height:100%!important;top:0!important;left:0!important;' +
            'margin:0!important;transform:none!important;object-fit:contain!important}' +
            '.jwplayer{overflow:hidden!important}' +
            '.jwplayer .jw-wrapper,.jwplayer .jw-media,.jwplayer .jw-preview{position:absolute!important;top:0!important;left:0!important;' +
            'width:100%!important;height:100%!important}' +
            '.hh3d-ctrl-on .jw-display{visibility:hidden!important}' +
            '.jw-controlbar .jw-button-container{visibility:hidden!important;height:60px!important}' +
            '.hh3d-btn svg,.hh3d-btn svg *{pointer-events:none!important}' +
            '.hh3d-focus{outline:3px solid #ffd54a!important;outline-offset:1px;border-radius:8px;box-shadow:0 0 0 3px #000}';
        (document.head || document.documentElement).appendChild(fit);

        var proto = window.HTMLMediaElement && window.HTMLMediaElement.prototype;
        var prop = proto && Object.getOwnPropertyDescriptor(proto, 'currentTime');
        if (!prop || !prop.set) return;

        // Người xem tự tua (chạm thanh thời gian hoặc bấm phím) thì cho qua
        var seekedByUser = 0;
        var onSlider = function (e) {
            var t = e.target;
            if (t && t.closest && t.closest('.jw-slider-time')) seekedByUser = Date.now();
        };
        ['pointerdown', 'pointerup', 'touchstart', 'touchend', 'mousedown', 'mouseup'].forEach(function (n) {
            document.addEventListener(n, onSlider, true);
        });
        document.addEventListener('keydown', function () { seekedByUser = Date.now(); }, true);

        var userPaused = false;
        document.addEventListener('play', function (e) {
            if (userPaused && e.target.tagName === 'VIDEO') e.target.pause();
        }, true);

        // Lớp điều khiển: 3 nút giữa và thanh công cụ góc dưới trái
        var root = null, hideTimer = null, eps = BAKED.eps, cur = BAKED.cur, locked = false, fitMode = 0;
        try {
            var kept = localStorage.getItem('hh3dZoom2');
            if (kept !== null && Number(kept) >= 0 && Number(kept) < 6) fitMode = Number(kept);
        } catch (e) {}
        // Trình phát có thể thay thẻ video nên áp lại mỗi khi có sự kiện
        ['loadedmetadata', 'playing', 'timeupdate'].forEach(function (n) { document.addEventListener(n, function () { applyZoom(); }, true); });
        var svg = function (body) {
            return '<svg viewBox="0 0 24 24" width="100%" height="100%" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + body + '</svg>';
        };
        var arrow = function (flip) {
            return '<svg viewBox="0 0 48 48" width="100%" height="100%"><g' + (flip ? ' transform="matrix(-1 0 0 1 48 0)"' : '') +
                '><path d="M12 16a15 15 0 1 1-3 9" fill="none" stroke="#fff" stroke-width="3.5" stroke-linecap="round"/>' +
                '<path d="M19 3 8 12l11 9z" fill="#fff"/></g><text x="24" y="31" fill="#fff" font-size="13" font-family="sans-serif" ' +
                'font-weight="bold" text-anchor="middle">10</text></svg>';
        };
        var PLAY = '<svg viewBox="0 0 48 48" width="100%" height="100%"><path d="M13 7 41 24 13 41z" fill="#fff"/></svg>';
        var PAUSE = '<svg viewBox="0 0 48 48" width="100%" height="100%"><path d="M11 7h9v34h-9zM28 7h9v34h-9z" fill="#fff"/></svg>';
        var SOUND = svg('<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16 9a4 4 0 0 1 0 6"/>');
        var MUTED = svg('<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="m16 9 5 6m0-6-5 6"/>');
        var LOCK = svg('<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>');

        function video() { return document.querySelector('video.hh3d-main-video') || document.querySelector('video:not(#vax-video)'); }
        function make(css, html) {
            var el = document.createElement('div');
            el.style.cssText = css;
            if (html) el.innerHTML = html;
            return el;
        }
        // Nút bấm: không cho trình phát nhận lại thao tác
        function button(css, html, action) {
            var b = make(css + ';pointer-events:auto;cursor:pointer', html);
            ['pointerdown', 'pointerup', 'touchstart', 'touchend', 'mousedown', 'mouseup', 'dblclick'].forEach(function (n) {
                b.addEventListener(n, function (e) { e.stopPropagation(); });
            });
            b.addEventListener('click', function (e) { e.stopPropagation(); action(b); });
            b.className = 'hh3d-btn';
            b.hh3dAction = function () { action(b); };
            return b;
        }
        function note(text) {
            if (!root) return;
            var n = root.querySelector('.hh3d-note');
            n.textContent = text;
            n.style.display = 'block';
            clearTimeout(n.timer);
            n.timer = setTimeout(function () { n.style.display = 'none'; }, 2000);
        }
        function icon(selector, state, html) {
            var el = root.querySelector(selector);
            if (el.getAttribute('data-state') === state) return;
            el.setAttribute('data-state', state);
            el.innerHTML = html;
        }
        function refresh() {
            var v = video();
            if (!root || !v) return;
            icon('.hh3d-play', v.paused ? 'play' : 'pause', v.paused ? PLAY : PAUSE);
            icon('.hh3d-mute', v.muted ? 'off' : 'on', v.muted ? MUTED : SOUND);
            var t = function (s) {
                s = Math.floor(s || 0);
                var m = Math.floor(s / 60) % 60, h = Math.floor(s / 3600);
                return (h ? h + ':' : '') + (m < 10 ? '0' : '') + m + ':' + (s % 60 < 10 ? '0' : '') + (s % 60);
            };
            var bar = root.querySelector('.jw-slider-time');
            if (bar && v.duration) bar.value = Math.round(v.currentTime / v.duration * 1000);
            root.querySelector('.hh3d-time').textContent = t(v.currentTime) + ' / ' + t(v.duration);
        }
        // intro: giây bắt đầu nội dung. outro: số giây tính từ cuối tập (tập dài ngắn khác nhau vẫn đúng)
        var skip = { intro: 0, outro: 0 };
        function stamp(s) {
            s = Math.floor(s);
            return Math.floor(s / 60) + ':' + (s % 60 < 10 ? '0' : '') + (s % 60);
        }
        function pinLabels() {
            var v = video();
            if (!root) return;
            var out = skip.outro && v && v.duration ? ' ' + stamp(v.duration - skip.outro) : '';
            root.querySelector('.hh3d-pin-intro').textContent = skip.intro ? 'Intro ' + stamp(skip.intro) + ' ✕' : 'Ghim intro';
            root.querySelector('.hh3d-pin-outro').textContent = skip.outro ? 'Outro' + out + ' ✕' : 'Ghim outro';
        }
        function pin(kind) {
            var v = video();
            if (!v || !v.duration) return note('Video chưa chạy');
            var value = 0;
            if (!skip[kind]) {
                var t = v.currentTime;
                if (kind === 'intro' && (t < 5 || t > v.duration / 2)) return note('Bấm đúng lúc hết intro (nửa đầu tập)');
                if (kind === 'outro' && t < v.duration / 2) return note('Bấm đúng lúc bắt đầu outro (nửa cuối tập)');
                value = Math.round(kind === 'intro' ? t : v.duration - t);
            }
            skip[kind] = value;
            // Vừa ghim outro thì không nhảy tập ngay trong lần xem này
            if (kind === 'outro') outroDone = true;
            window.top.postMessage('hh3d:pin ' + kind + ' ' + value, '*');
            pinLabels();
            note(value ? 'Đã ghim ' + kind + ' cho phim này' : 'Đã bỏ ghim ' + kind);
        }
        var outroDone = false, lastTime = 0;
        document.addEventListener('timeupdate', function (e) {
            var v = e.target;
            if (v.tagName !== 'VIDEO') return;
            var before = lastTime;
            lastTime = v.currentTime;
            if (outroDone || !skip.outro || v.paused || !v.duration) return;
            var edge = v.duration - skip.outro;
            // Chỉ chuyển khi phát tự nhiên chạm mốc, không phải do tua vào đoạn cuối
            if (before >= edge || v.currentTime < edge || v.currentTime - before > 3) return;
            outroDone = true;
            var list = sameServer();
            for (var i = 0; i < list.length; i++) {
                if (list[i].order > cur.order) {
                    window.top.postMessage('hh3d:save ' + Math.floor(v.duration) + ' ' + Math.floor(v.duration), '*');
                    return go(list[i]);
                }
            }
        }, true);

        function seek(step) {
            var v = video();
            if (!v) return;
            seekedByUser = Date.now();
            v.currentTime = Math.max(0, v.currentTime + step);
        }
        function go(item) {
            if (!item) return note('Không có tập này');
            note('Đang chuyển tập ' + item.ep + '…');
            window.top.postMessage('hh3d:go ' + item.url, '*');
        }
        function sameServer() {
            return eps.filter(function (e) { return cur && e.sv === cur.sv; });
        }
        function next() {
            var list = sameServer();
            for (var i = 0; i < list.length; i++) if (list[i].order > cur.order) return go(list[i]);
            note('Đã là tập mới nhất');
        }
        function otherServer() {
            var same = eps.filter(function (e) { return cur && e.order === cur.order; });
            if (same.length < 2) return note('Tập này chỉ có một server');
            var i = 0;
            same.forEach(function (e, n) { if (e.sv === cur.sv) i = n; });
            var other = same[(i + 1) % same.length];
            note('Chuyển sang server ' + other.sv + '…');
            window.top.postMessage('hh3d:go ' + other.url, '*');
        }
        function list() {
            var box = root.querySelector('.hh3d-eps');
            if (box.style.display === 'flex') { box.style.display = 'none'; return; }
            var items = sameServer();
            if (!items.length) return note('Không lấy được danh sách tập (' + eps.length + ' liên kết)');
            box.innerHTML = '';
            box.appendChild(button('width:100%;padding:8px;color:#fff;font:bold 14px sans-serif', '✕ Đóng', function () { box.style.display = 'none'; }));
            items.forEach(function (item) {
                var on = item.ep === cur.ep;
                var b = button('min-width:44px;padding:9px 6px;border-radius:6px;text-align:center;color:#fff;font:13px sans-serif;background:' + (on ? '#d32' : '#333'), '', function () { go(item); });
                b.textContent = item.ep;
                box.appendChild(b);
            });
            box.style.display = 'flex';
        }
        var turn = 0;
        window.addEventListener('resize', function () { applyZoom(); });
        var ZOOMS = [[1, 'contain', 'Phóng 100%'], [1.15, 'contain', 'Phóng 115%'], [1.34, 'contain', 'Phóng 134%'],
            [1.5, 'contain', 'Phóng 150%'], [1, 'cover', 'Phóng đầy (cắt mép)'], [1, 'fill', 'Kéo giãn']];
        function applyZoom() {
            var v = video();
            if (!v) return;
            var z = ZOOMS[fitMode];
            v.style.setProperty('object-fit', z[1], 'important');
            // Xoay 90 độ thì đổi chỗ rộng/cao để hình vẫn nằm trọn màn hình
            if (turn) {
                var w = window.innerWidth, h = window.innerHeight;
                [['width', h], ['height', w], ['left', (w - h) / 2], ['top', (h - w) / 2]].forEach(function (p) {
                    v.style.setProperty(p[0], p[1] + 'px', 'important');
                });
                v.setAttribute('data-tp-turned', '1');
            } else if (v.getAttribute('data-tp-turned')) {
                ['width', 'height', 'left', 'top'].forEach(function (p) { v.style.removeProperty(p); });
                v.removeAttribute('data-tp-turned');
            }
            v.style.setProperty('transform', (turn ? 'rotate(' + turn + 'deg) ' : '') + 'scale(' + z[0] + ')', 'important');
        }
        function rotate() {
            turn = turn === 0 ? 90 : turn === 90 ? 270 : 0;
            applyZoom();
            note(turn === 0 ? 'Hình: nằm ngang (gốc)' : turn === 90 ? 'Hình: quay dọc (xoay phải)' : 'Hình: quay dọc (xoay trái)');
        }
        function ratio() {
            fitMode = (fitMode + 1) % ZOOMS.length;
            try { localStorage.setItem('hh3dZoom2', fitMode); } catch (e) {}
            applyZoom();
            note(ZOOMS[fitMode][2]);
        }
        function speed() {
            var v = video();
            if (!v) return;
            var all = [1, 1.25, 1.5, 2, 0.75];
            v.playbackRate = all[(all.indexOf(v.playbackRate) + 1) % all.length];
            note('Tốc độ: ' + v.playbackRate + 'x');
        }
        function setLock(on) {
            locked = on;
            root.querySelector('.hh3d-shield').style.display = on ? 'block' : 'none';
            root.querySelector('.hh3d-main').style.display = on ? 'none' : 'block';
            note(on ? 'Đã khoá màn hình' : 'Đã mở khoá');
        }

        function build(player) {
            root = make('position:absolute;top:0;left:0;right:0;bottom:0;z-index:2147483647;pointer-events:none');
            root.id = 'hh3d-ctrl';

            var shield = button('position:absolute;top:0;left:0;right:0;bottom:0;display:none', '', function () { show(player); });
            shield.classList.add('hh3d-shield');
            shield.appendChild(button('position:absolute;left:16px;bottom:16px;width:54px;height:54px;padding:9px;border-radius:50%;background:rgba(0,0,0,.6)', LOCK, function () {
                setLock(false);
            }));
            root.appendChild(shield);

            var main = make('position:absolute;top:0;left:0;right:0;bottom:0');
            main.className = 'hh3d-main';

            var center = make('position:absolute;top:50%;left:0;right:0;transform:translateY(-50%);display:flex;justify-content:center;align-items:center;gap:14vw');
            [-10, 0, 10].forEach(function (step) {
                var size = step ? 78 : 90;
                var b = button('width:' + size + 'px;height:' + size + 'px', step ? arrow(step > 0) : PAUSE, function () {
                    var v = video();
                    if (!v) return;
                    if (step) seek(step);
                    else if (v.paused) { userPaused = false; v.play(); }
                    else { userPaused = true; v.pause(); }
                    show(player);
                });
                if (!step) b.classList.add('hh3d-play');
                center.appendChild(b);
            });
            main.appendChild(center);

            var bar = make('position:absolute;left:8px;right:12px;bottom:4px;display:flex;align-items:center;gap:3px');
            bar.className = 'hh3d-bar';
            [
                ['next', svg('<path d="M6 5l10 7-10 7z" fill="#fff"/><path d="M18 5v14"/>'), next],
                ['mute', SOUND, function () { var v = video(); if (v) v.muted = !v.muted; }],
                ['audio', svg('<rect x="6" y="3" width="12" height="18" rx="2"/><circle cx="12" cy="14" r="3.5"/><circle cx="12" cy="7" r="1"/>'), otherServer],
                ['list', svg('<rect x="4" y="8" width="12" height="12" rx="2"/><path d="M8 4h10a2 2 0 0 1 2 2v10"/>'), list],
                ['ratio', svg('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M7 12V9h3M17 12v3h-3"/>'), ratio],
                ['rotate', svg('<rect x="8" y="7" width="8" height="12" rx="1.5"/><path d="M4 9a9 9 0 0 1 5-6M9 3H5.5M9 3v3.5M20 15a9 9 0 0 1-5 6"/>'), rotate],
                ['lock', LOCK, function () { setLock(true); }],
                ['speed', svg('<circle cx="12" cy="12" r="3"/><circle cx="12" cy="12" r="7"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/>'), speed]
            ].forEach(function (d) {
                var b = button('width:36px;height:36px;padding:9px;flex:none', d[1], function () {
                    d[2]();
                    refresh();
                    if (d[0] !== 'lock') show(player);
                });
                b.classList.add('hh3d-' + d[0]);
                bar.appendChild(b);
            });
            var time = make('margin-left:auto;color:#fff;font:20px sans-serif;white-space:nowrap');
            time.className = 'hh3d-time';
            bar.appendChild(time);
            main.appendChild(bar);

            var slider = document.createElement('input');
            slider.type = 'range';
            slider.min = 0;
            slider.max = 1000;
            slider.className = 'jw-slider-time';
            slider.style.cssText = 'position:absolute;left:16px;right:16px;bottom:66px;width:calc(100% - 32px);margin:0;pointer-events:auto;accent-color:#dc3545';
            ['pointerdown', 'pointerup', 'touchstart', 'touchend', 'mousedown', 'mouseup', 'click'].forEach(function (n) {
                slider.addEventListener(n, function (e) { e.stopPropagation(); });
            });
            slider.addEventListener('input', function () {
                var v = video();
                if (!v || !v.duration) return;
                seekedByUser = Date.now();
                v.currentTime = v.duration * slider.value / 1000;
                show(player);
            });
            if (document.documentElement.classList.contains('hh3d-generic')) main.appendChild(slider);

            var pins = make('position:absolute;right:12px;bottom:96px;display:flex;gap:8px');
            ['intro', 'outro'].forEach(function (kind) {
                var b = button('padding:7px 14px;border-radius:18px;border:1px solid #b8892f;background:rgba(0,0,0,.7);color:#fff;font:13px sans-serif;white-space:nowrap', '', function () {
                    pin(kind);
                    show(player);
                });
                b.classList.add('hh3d-pin-' + kind);
                pins.appendChild(b);
            });
            main.appendChild(pins);

            var box = make('position:absolute;left:0;right:0;top:0;bottom:0;display:none;flex-wrap:wrap;align-content:flex-start;gap:6px;' +
                'padding:10px;overflow-y:auto;background:rgba(0,0,0,.92);pointer-events:auto');
            box.className = 'hh3d-eps';
            ['pointerdown', 'pointerup', 'touchstart', 'touchend', 'mousedown', 'mouseup', 'click', 'dblclick'].forEach(function (n) {
                box.addEventListener(n, function (e) { e.stopPropagation(); });
            });
            main.appendChild(box);
            root.appendChild(main);

            var n = make('position:absolute;top:12%;left:50%;transform:translateX(-50%);display:none;padding:6px 12px;border-radius:6px;' +
                'background:rgba(0,0,0,.75);color:#fff;font:14px sans-serif;white-space:nowrap');
            n.className = 'hh3d-note';
            root.appendChild(n);
            player.appendChild(root);
        }
        function hide() {
            if (!root) return;
            var box = root.querySelector('.hh3d-eps');
            if (box.style.display === 'flex') return;
            root.querySelector('.hh3d-main').style.display = 'none';
            var player = document.querySelector('.jwplayer');
            if (player) player.classList.remove('hh3d-ctrl-on');
        }
        function show(player) {
            if (!root || root.parentNode !== player) build(player);
            window.top.postMessage('hh3d:eps?', '*');
            if (locked) {
                // Đang khoá: chỉ hiện nút mở khoá
                root.querySelector('.hh3d-main').style.display = 'none';
                return;
            }
            root.querySelector('.hh3d-main').style.display = 'block';
            player.classList.add('hh3d-ctrl-on');
            refresh();
            pinLabels();
            clearTimeout(hideTimer);
            hideTimer = setTimeout(hide, 5000);
        }
        window.addEventListener('message', function (e) {
            if (typeof e.data !== 'string' || e.data.indexOf('hh3d:list ') !== 0) return;
            var data = JSON.parse(e.data.slice(10));
            if (data.eps.length) eps = data.eps;
            if (data.cur) cur = data.cur;
        });
        document.addEventListener('click', function (e) {
            var t = e.target;
            var player = t && t.closest && t.closest('.jwplayer');
            if (player && !t.closest('.jw-controlbar, #hh3d-ctrl')) show(player);
        }, true);
        ['play', 'pause', 'timeupdate', 'volumechange'].forEach(function (n) { document.addEventListener(n, refresh, true); });

        // Xem tiếp: chờ video chạy ổn vài giây mới tua (tua ngay lúc vừa tải làm trình phát nạp lại)
        var resume = null, asked = 0, startedAt = 0, savedAt = 0;
        var clock = function (s) {
            s = Math.floor(s);
            return Math.floor(s / 60) + ':' + (s % 60 < 10 ? '0' : '') + (s % 60);
        };
        function jumpTo(t) {
            var v = video();
            resume = { t: 0 };
            if (!v) return;
            seekedByUser = Date.now();
            v.currentTime = t;
        }
        function save(v) {
            // Chưa tua xong về chỗ cũ thì không ghi đè
            if (!resume || resume.t || v.seeking || !v.duration || v.currentTime < 30) return;
            window.top.postMessage('hh3d:save ' + Math.floor(v.currentTime) + ' ' + Math.floor(v.duration), '*');
        }
        window.addEventListener('message', function (e) {
            if (resume || typeof e.data !== 'string' || e.data.indexOf('hh3d:at ') !== 0) return;
            var a = e.data.split(' ');
            var saved = Number(a[1]) || 0, intro = Number(a[3]) || 0;
            skip = { intro: intro, outro: Number(a[4]) || 0 };
            // Tua một lần duy nhất: tới chỗ xem dở hoặc hết intro, cái nào xa hơn
            resume = { t: Math.max(saved, intro), auto: a[2] === '1', label: saved >= intro ? 'Xem tiếp từ ' : 'Bỏ qua intro tới ' };
            pinLabels();
        });
        document.addEventListener('timeupdate', function (e) {
            var v = e.target, now = Date.now();
            if (v.tagName !== 'VIDEO' || v.paused) return;
            if (!startedAt) startedAt = now;
            if (!resume) {
                if (now - asked > 1000) { asked = now; window.top.postMessage('hh3d:eps?', '*'); window.top.postMessage('hh3d:at?', '*'); }
                return;
            }
            if (resume.t) {
                if (now - startedAt < 3000 || v.currentTime < 2 || !v.duration) return;
                if (resume.t <= v.currentTime + 10 || resume.t >= v.duration - 30) { resume = { t: 0 }; return; }
                if (resume.auto) {
                    window.top.postMessage('hh3d:tried', '*');
                    var target = resume.t, resume0 = resume.label;
                    jumpTo(target);
                    if (window.SnifferBridge) window.SnifferBridge.toast(resume0 + clock(target), 3000);
                } else if (!resume.shown && document.querySelector('.jwplayer')) {
                    // Tự tua không được thì để người xem bấm
                    resume.shown = true;
                    var b = document.createElement('div'), t = resume.t, label = resume.label;
                    b.id = 'hh3d-resume';
                    b.textContent = label + clock(t);
                    b.style.cssText = 'position:absolute;right:16px;bottom:144px;z-index:2147483647;padding:10px 14px;border-radius:20px;' +
                        'background:rgba(0,0,0,.8);color:#fff;font:14px sans-serif;cursor:pointer';
                    ['pointerdown', 'pointerup', 'touchstart', 'touchend', 'mousedown', 'mouseup', 'click'].forEach(function (n) {
                        b.addEventListener(n, function (ev) {
                            ev.stopPropagation();
                            if (n === 'click') { jumpTo(t); b.remove(); }
                        });
                    });
                    document.querySelector('.jwplayer').appendChild(b);
                    setTimeout(function () { b.remove(); if (resume.t) resume = { t: 0 }; }, 15000);
                }
                return;
            }
            if (now - savedAt > 5000) { savedAt = now; save(v); }
        }, true);
        document.addEventListener('pause', function (e) { if (e.target.tagName === 'VIDEO') save(e.target); }, true);
        document.addEventListener('seeked', function (e) { if (e.target.tagName === 'VIDEO') save(e.target); }, true);

        // Trang ngoài không trả lời nghĩa là app chưa chèn script vào đó: khung phát chưa được phóng ra
        var pageReady = false, pings = 0;
        window.addEventListener('message', function (e) { if (e.data === 'hh3d:ok') pageReady = true; });
        var ping = setInterval(function () {
            var player = document.querySelector('.jwplayer');
            if (pageReady) return clearInterval(ping);
            window.top.postMessage('hh3d:hello', '*');
            if (++pings < 8 || !player || !BAKED.cur) return;
            clearInterval(ping);
            var a = document.createElement('a');
            a.id = 'hh3d-reload';
            a.href = BAKED.cur.url;
            a.target = '_top';
            a.textContent = 'Chưa bắt được khung phát. Chạm để tải lại';
            a.style.cssText = 'position:absolute;left:50%;top:18%;transform:translateX(-50%);z-index:2147483647;padding:10px 16px;' +
                'border-radius:20px;background:#d32;color:#fff;font:14px sans-serif;white-space:nowrap;text-decoration:none';
            player.appendChild(a);
            var wait = setInterval(function () { if (pageReady) { a.remove(); clearInterval(wait); } }, 500);
        }, 1000);

        // Trình phát không phải JWPlayer: tự coi thẻ <video> là khung phát
        var genericStyle = null;
        setInterval(function () {
            if (!document.body) return;
            var list = Array.prototype.filter.call(document.querySelectorAll('video'), function (v) {
                return v.id !== 'vax-video' && !v.closest('.jwplayer:not(body)');
            });
            if (!list.length || document.querySelector('.jwplayer:not(body)')) return;
            var main = list[0];
            list.forEach(function (v) { if ((v.duration || 0) > (main.duration || 0)) main = v; });
            document.documentElement.classList.add('hh3d-generic');
            document.body.classList.add('jwplayer');
            if (!main.classList.contains('hh3d-main-video')) {
                list.forEach(function (v) { v.classList.remove('hh3d-main-video'); });
                main.classList.add('hh3d-main-video');
                main.addEventListener('click', function (e) { e.stopPropagation(); });
            }
            main.controls = false;
            // Gỡ các kiểu khiến video bị nhốt trong khung nhỏ của trình phát
            for (var el = main.parentElement; el && el !== document.body; el = el.parentElement) {
                ['transform', 'filter', 'perspective', 'contain', 'will-change', 'z-index', 'opacity'].forEach(function (p) {
                    el.style.setProperty(p, p === 'opacity' ? '1' : p === 'z-index' || p === 'will-change' ? 'auto' : 'none', 'important');
                });
            }
            if (!genericStyle && document.head) {
                genericStyle = document.createElement('style');
                genericStyle.textContent = 'html.hh3d-generic,html.hh3d-generic body{margin:0!important;padding:0!important;overflow:hidden!important;background:#000!important}' +
                    'video.hh3d-main-video{display:block!important;visibility:visible!important;opacity:1!important;position:fixed!important;' +
                    'top:0!important;left:0!important;width:100vw!important;height:100vh!important;max-width:none!important;max-height:none!important;' +
                    'margin:0!important;z-index:2147483000!important;background:#000!important}';
                document.head.appendChild(genericStyle);
            }
        }, 300);

        // ===== Điều khiển bằng remote TV =====
        var focused = null;
        function mainShown() { return root && root.parentNode && root.querySelector('.hh3d-main').style.display !== 'none'; }
        function setFocus(el) {
            if (focused) focused.classList.remove('hh3d-focus');
            focused = el || null;
            if (!focused) return;
            focused.classList.add('hh3d-focus');
            if (focused.scrollIntoView && focused.closest('.hh3d-eps')) focused.scrollIntoView({ block: 'nearest' });
        }
        function targets() {
            var box = root.querySelector('.hh3d-eps');
            var found = box.style.display === 'flex' ? box.querySelectorAll('.hh3d-btn')
                : document.querySelectorAll('#hh3d-ctrl .hh3d-main .hh3d-btn, #hh3d-ctrl input, #hh3d-resume');
            return Array.prototype.filter.call(found, function (el) { return el.getBoundingClientRect().width > 0; });
        }
        // Chọn nút gần nhất theo hướng bấm
        function move(dir) {
            var list = targets();
            if (!list.length) return;
            if (list.indexOf(focused) < 0) return setFocus(list[0]);
            var a = focused.getBoundingClientRect(), best = null, bestScore = 1e9;
            list.forEach(function (el) {
                if (el === focused) return;
                var b = el.getBoundingClientRect();
                var dx = (b.left + b.right - a.left - a.right) / 2, dy = (b.top + b.bottom - a.top - a.bottom) / 2;
                var along = dir === 'left' ? -dx : dir === 'right' ? dx : dir === 'up' ? -dy : dy;
                var side = dir === 'left' || dir === 'right' ? Math.abs(dy) : Math.abs(dx);
                if (along < 4 || ((dir === 'left' || dir === 'right') && (b.top >= a.bottom || b.bottom <= a.top))) return;
                var score = along + side * (dir === 'up' || dir === 'down' ? 0.3 : 3);
                if (score < bestScore) { best = el; bestScore = score; }
            });
            if (best) setFocus(best);
        }
        function keepOpen(player) {
            show(player);
            clearTimeout(hideTimer);
            hideTimer = setTimeout(hide, 8000);
        }
        function toggle() {
            var v = video();
            if (!v) return;
            if (v.paused) { userPaused = false; v.play(); }
            else { userPaused = true; v.pause(); }
        }
        // Giữ phím: cứ 1/4 giây tua một nhịp, giữ càng lâu nhịp càng dài
        var holdStart = 0, holdLast = 0;
        function holdSeek(name) {
            var now = Date.now();
            if (now - holdLast < 250) return;
            holdLast = now;
            var held = now - holdStart;
            var step = held < 1500 ? 10 : held < 3000 ? 20 : held < 5000 ? 30 : 60;
            seek(name === 'right' || name === 'ff' ? step : -step);
            note((name === 'right' || name === 'ff' ? 'Tua tới ' : 'Tua lui ') + step + 's');
        }
        function tvKey(name, repeat) {
            var player = document.querySelector('.jwplayer');
            if (!player) {
                // Video nằm sâu thêm một khung nữa: chuyển phím xuống
                Array.prototype.forEach.call(document.querySelectorAll('iframe'), function (f) {
                    f.contentWindow.postMessage('hh3d:key ' + name + (repeat ? ' r' : ''), '*');
                });
                return;
            }
            var v = video(), shown = mainShown();
            if (!repeat) holdStart = holdLast = Date.now();
            var sideways = name === 'left' || name === 'right' || name === 'ff' || name === 'rw';
            var listOpen = shown && root.querySelector('.hh3d-eps').style.display === 'flex';
            if (repeat && sideways && !locked && !listOpen) {
                keepOpen(player);
                return holdSeek(name);
            }
            // Giữ OK không được bấm lặp
            if (repeat && name === 'ok') return;
            if (name === 'play' || name === 'pause' || name === 'toggle') {
                if (v && (name === 'toggle' || (name === 'play') === v.paused)) toggle();
                return keepOpen(player);
            }
            if (name === 'ff' || name === 'rw') { seek(name === 'ff' ? 10 : -10); return keepOpen(player); }
            if (locked) {
                show(player);
                if (name === 'ok') setLock(false);
                return;
            }
            var box = shown && root.querySelector('.hh3d-eps').style.display === 'flex';
            keepOpen(player);
            if (!shown) {
                // Đang ẩn: trái/phải tua ngay, OK dừng/phát, lên/xuống chỉ mở thanh công cụ
                if (name === 'left' || name === 'right') seek(name === 'right' ? 10 : -10);
                if (name === 'ok') toggle();
                refresh();
                setFocus(root.querySelector('.hh3d-play'));
                return;
            }
            if (targets().indexOf(focused) < 0) return setFocus(box ? targets()[0] : root.querySelector('.hh3d-play'));
            if (name === 'ok') {
                // Gọi thẳng hành động, không tạo cú click giả vì bộ lọc sẽ chặn
                if (focused.hh3dAction) focused.hh3dAction();
                else if (focused.tagName === 'INPUT') toggle();
                else if (focused.id === 'hh3d-resume') { jumpTo(resume.t); focused.remove(); }
                if (box && root.querySelector('.hh3d-eps').style.display !== 'flex') setFocus(root.querySelector('.hh3d-list'));
                else if (!box && root.querySelector('.hh3d-eps').style.display === 'flex') setFocus(targets()[1] || targets()[0]);
                return;
            }
            if (focused.tagName === 'INPUT' && (name === 'left' || name === 'right')) return seek(name === 'right' ? 30 : -30);
            move(name);
        }
        var KEYS = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', Enter: 'ok', ' ': 'ok',
            MediaPlayPause: 'toggle', MediaPlay: 'play', MediaPause: 'pause', MediaFastForward: 'ff', MediaRewind: 'rw' };
        var CODES = { 37: 'left', 39: 'right', 38: 'up', 40: 'down', 13: 'ok', 23: 'ok', 32: 'ok', 179: 'toggle', 228: 'ff', 227: 'rw' };
        window.addEventListener('keydown', function (e) {
            var name = KEYS[e.key] || CODES[e.keyCode];
            if (!name || !document.querySelector('.jwplayer')) return;
            e.preventDefault();
            e.stopImmediatePropagation();
            tvKey(name, e.repeat);
        }, true);
        window.addEventListener('message', function (e) {
            if (typeof e.data === 'string' && e.data.indexOf('hh3d:key ') === 0) {
                var part = e.data.slice(9).split(' ');
                tvKey(part[0], part[1] === 'r');
            }
        });
        // Video bắt đầu chạy thì hiện nút một lần (TV không có thao tác chạm)
        var introduced = false;
        document.addEventListener('timeupdate', function () {
            var player = document.querySelector('.jwplayer');
            if (introduced || !player) return;
            introduced = true;
            keepOpen(player);
            setFocus(root.querySelector('.hh3d-play'));
        }, true);

        var told = false;
        Object.defineProperty(proto, 'currentTime', {
            configurable: true,
            enumerable: prop.enumerable,
            get: prop.get,
            set: function (value) {
                // Nhảy xa ngay từ đầu video mà không phải do người xem
                if (value > 30 && prop.get.call(this) < 5 && Date.now() - seekedByUser > 2000) {
                    if (!told && window.SnifferBridge) {
                        told = true;
                        window.SnifferBridge.toast('Đã chặn tự nhảy tới ' + Math.round(value) + 's', 6000);
                    }
                    return;
                }
                prop.set.call(this, value);
            }
        });
    }
    if (window.__hh3dPlayer) return;
    if (!document.documentElement) { setTimeout(boot, 10); return; }
    // Che trang web ngay, không đợi tải xong
    if (!document.getElementById('hh3d-cover')) {
        var early = document.createElement('div');
        early.id = 'hh3d-cover';
        early.textContent = 'Đang tải trình phát…';
        early.style.cssText = 'display:flex!important;position:fixed;top:0;left:0;right:0;bottom:0;z-index:2147483647;' +
            'align-items:center;justify-content:center;background:#000;color:#ccc;font:16px sans-serif;pointer-events:none';
        document.documentElement.appendChild(early);
    }
    if (!document.head || !document.body) { setTimeout(boot, 10); return; }
    window.__hh3dPlayer = true;
    // App chỉ ẩn thanh trạng thái khi thấy video đang chạy ở trang ngoài (#vax-video).
    // Video thật nằm trong khung con nên đặt một thẻ giả để báo cho app.
    var flag = document.createElement('video');
    flag.id = 'vax-video';
    flag.style.cssText = 'display:none!important';
    Object.defineProperty(flag, 'paused', { get: function () { return false; } });
    document.documentElement.appendChild(flag);
    window.open = function () { return null; };

    var SERVER = __SERVER__;
    var cover = document.getElementById('hh3d-cover'), coverTimer = null;
    var mine = null, ticks = 0, episodes = [], current = null, tries = {};
    var CFG = __CFG__;
    var AD = new RegExp(CFG.adBlock || 'doubleclick|googlesyndication', 'i');
    window.addEventListener('click', function (e) {
        var a = e.target && e.target.closest && e.target.closest('a[href]');
        if (a && (a.hasAttribute('download') || /\\.(apk|zip|rar|exe|mkv|torrent)(\\?|$)/i.test(a.getAttribute('href')))) {
            e.preventDefault(); e.stopImmediatePropagation();
        }
    }, true);
    var slug = CFG.file || location.pathname.replace(/[-\\/](tap|episode|ep)-[^\\/]*$/i, ''), wanted = (BAKED.cur && BAKED.cur.order) || 1;

    function log(msg) {
        if (window.SnifferBridge && window.SnifferBridge.log) window.SnifferBridge.log('[GP] ' + msg);
    }
    function toast(msg) {
        log(msg);
        if (window.SnifferBridge && window.SnifferBridge.toast) window.SnifferBridge.toast(msg, 6000);
    }
    function uncover() {
        clearTimeout(coverTimer);
        if (cover.parentNode) cover.parentNode.removeChild(cover);
    }
    function uncoverAfter(ms) { clearTimeout(coverTimer); coverTimer = setTimeout(uncover, ms); }
    uncoverAfter(30000);

    function playable(link) { return typeof link === 'string' && /^(https?:)?\\/\\//.test(link); }
    function entry(order, name, sv, src) {
        var num = String(name || '').match(/\\d+(\\.\\d+)?/);
        return { url: location.origin + '/videoinfo?id=' + slug + '_' + order + '#sv' + sv,
            ep: num ? num[0] : String(order), sv: String(sv), order: order, src: src };
    }

    function full(u) { try { return new URL(u, location.href).href; } catch (e) { return ''; } }
    var BANNER = /(banner|catfish|quang-?cao|casino|popup|sponsor|preroll|[\\/_.-]ads?[\\/_.-]|\\d{2}bet|bet\\d{2}|[_-]\\d{3}x\\d{2,3}[_.-])/i;
    var SKIP = CFG.skipPlayer ? new RegExp(CFG.skipPlayer, 'i') : null;
    function good(link) {
        return playable(link) && !/(\\/download|\\/tai-(ve|phim)|[?&]download=|\\.(apk|zip|rar|exe|mkv|torrent)(\\?|$))/i.test(link) && !AD.test(link) && !BANNER.test(link) && !(SKIP && SKIP.test(link)) &&
            !/facebook\\.|youtube\\.com\\/(?!embed)|\\.(jpe?g|png|gif|webp|css|js)(\\?|$)/i.test(link);
    }
    // Khối quảng cáo: tên class/id của thẻ hoặc thẻ bao ngoài, hoặc nằm trong link ra web khác
    function inAd(el) {
        for (var e = el; e && e.tagName !== 'BODY' && e.tagName !== 'HTML'; e = e.parentElement) {
            var name = (e.id || '') + ' ' + (e.getAttribute('class') || '');
            if (/(^|[\\s_-])(ads?|adv|ad-?box|banner|catfish|popup|sponsor|promo|qc)([\\s_-]|\\d|$)|quang-?cao|adsby/i.test(name)) return true;
            if (e.tagName === 'A' && /^(https?:)?\\/\\//i.test(e.getAttribute('href') || '') && e.host !== location.host) return true;
        }
        return false;
    }
    // Điểm càng cao càng giống trình phát phim; âm là loại
    function score(el, url) {
        if (inAd(el)) return -1;
        var p = 1;
        if (el.closest('#player,.player,#halim-player,.halim-player,.video-player,[class*=player],[id*=player],.embed-responsive,#video,.video-wrap')) p += 5;
        if (/embed|player|m3u8|stream|share|\\/video\\//i.test(url)) p += 3;
        if (el.hasAttribute('allowfullscreen')) p += 2;
        if (CFG.player) { try { if (el.matches(CFG.player)) p += 1; } catch (e) {} }
        // Banner thường là video câm lặp lại, hoặc khung dẹt và nhỏ
        if (el.tagName === 'VIDEO' && (el.hasAttribute('loop') || (el.hasAttribute('muted') && !el.hasAttribute('controls')))) return -1;
        var r = el.getBoundingClientRect(), w = r.width || parseInt(el.getAttribute('width'), 10) || 0,
            h = r.height || parseInt(el.getAttribute('height'), 10) || 0;
        if (w > 1 && h > 1) {
            if (w / h > 2.8 || w / h < 0.8 || h < 130) return -1;
            if (w > 250 && h > 140) p += 2;
        }
        return p;
    }
    // Link phát trong một trang, xếp theo điểm
    function linksIn(doc, raw) {
        var found = [];
        function add(u, p) {
            if (!u || p < 0) return;
            u = full(u);
            if (!good(u)) return;
            for (var i = 0; i < found.length; i++) if (found[i].u === u) { found[i].p = Math.max(found[i].p, p); return; }
            found.push({ u: u, p: p, n: found.length });
        }
        [].forEach.call(doc.querySelectorAll('[data-play],[data-embed],[data-link]'), function (b) {
            if (!inAd(b)) add(b.getAttribute('data-play') || b.getAttribute('data-embed') || b.getAttribute('data-link'), 8);
        });
        [].forEach.call(doc.querySelectorAll('iframe,video,video source'), function (f) {
            var el = f.tagName === 'SOURCE' ? f.parentElement : f;
            var s = f.getAttribute('src') || f.getAttribute('data-src') || '';
            if (!s || s.indexOf('about:') === 0) return;
            var p = score(el, s);
            if (p >= 3) add(s, p);
        });
        if (!found.length) {
            var text = String(raw || doc.documentElement.innerHTML).split('\\/').join('/');
            var all = text.match(/https?:\\/\\/[^"' <>\\\\]+\\.(m3u8|mp4)[^"' <>\\\\]*/gi) || [];
            all.forEach(function (u) { add(u, u.indexOf('.m3u8') > 0 ? 4 : 2); });
        }
        found.sort(function (x, y) { return y.p - x.p || x.n - y.n; });
        best = found.length ? found[0].p : 0;
        return found.map(function (x) { return x.u; });
    }
    var best = 0;
    function readSite() {
        var list = [];
        if (CFG.file) {
            var server = String((BAKED.cur && BAKED.cur.sv) || '1');
            return [{ url: CFG.file, ep: String(wanted), sv: server, order: wanted, src: CFG.file }];
        }
        try {
            var info = window._memPlaylist && window._memPlaylist[0] && window._memPlaylist[0].extra_info;
            if (info && info.length) {
                for (var i = 0; i < info.length; i++) {
                    ['link', 'link2', 'link3'].forEach(function (key, n) {
                        if (playable(info[i][key])) list.push(entry(i + 1, info[i].name, n + 1, info[i][key]));
                    });
                }
                return list;
            }
        } catch (e) { log('Không đọc được dữ liệu web: ' + e.message); }
        var found = linksIn(document);
        // Chờ thêm vài nhịp để web kịp nạp đủ nút server
        if (!found.length || ticks < 6 || (best < 6 && ticks < 20)) return list;
        var sv = String((BAKED.cur && BAKED.cur.sv) || '1');
        list = BAKED.eps.filter(function (e) { return !(e.order === wanted && e.sv === sv); });
        found.forEach(function (src, n) {
            list.push({ url: location.href.split('#')[0] + '#sv' + (n + 1), ep: String(wanted), sv: String(n + 1), order: wanted, src: src });
        });
        return list;
    }

    function source(src) {
        var url = src.replace('ok.ru/video/', 'ok.ru/videoembed/');
        if (/\\/temp\\?s=|nocookie|linknhung|ok\\.ru|youtube\\.com\\/embed/.test(url)) {
            url += (url.indexOf('?') === -1 ? '?' : '&') + 'autoplay=1&hl=vi';
        }
        return url;
    }

    // Chọn tập đang cần và server đã chọn; không có thì lấy server còn lại
    function pick() {
        var last = 0;
        episodes.forEach(function (e) { last = Math.max(last, e.order); });
        var order = Math.min(wanted, last);
        var same = episodes.filter(function (e) { return e.order === order; });
        var exact = same.filter(function (e) { return e.sv === SERVER; })[0];
        if (!exact && same.length) toast('Server ' + SERVER + ' không có tập này, dùng server ' + same[0].sv);
        return exact || same[0];
    }

    function silence() {
        var media = document.body.querySelectorAll('video, audio, iframe');
        for (var i = 0; i < media.length; i++) {
            if (media[i].pause) media[i].pause();
            media[i].parentNode.removeChild(media[i]);
        }
    }

    // Link m3u8/mp4 không mở được trong khung: phát bằng thẻ video của trang
    function isFile(u) { return CFG.file === u || (current && current.src === u && current.file) || /\\.(m3u8|mp4)(\\?|$)/i.test(u); }
    var filePlaying = false;
    function playFile(url) {
        filePlaying = true;
        // Đặt video trong khối .jwplayer để thanh công cụ gắn vào được
        [].forEach.call(document.querySelectorAll('.jwplayer'), function (e) { e.classList.remove('jwplayer'); });
        var box = document.createElement('div');
        box.className = 'jwplayer';
        box.style.cssText = 'display:block!important;visibility:visible!important;z-index:2147483646!important;background:#000';
        var v = document.createElement('video');
        v.id = 'hh3d-frame';
        v.autoplay = true;
        v.setAttribute('playsinline', '');
        box.appendChild(v);
        document.documentElement.insertBefore(box, document.body);
        controls();
        v.addEventListener('playing', uncover);
        v.addEventListener('click', function () { if (v.paused) v.play(); });
        // Không phát được thì trả lại nút mặc định để người xem tự bấm
        v.addEventListener('error', function () { v.controls = true; uncover(); toast('Không phát được video này'); });
        uncoverAfter(8000);
        if ((CFG.hls || current.hls || url.indexOf('.m3u8') > 0) && !v.canPlayType('application/vnd.apple.mpegurl')) {
            var s = document.createElement('script');
            s.src = 'https://cdnjs.cloudflare.com/ajax/libs/hls.js/1.5.13/hls.min.js';
            s.onload = function () { var h = new window.Hls(); h.loadSource(url); h.attachMedia(v); };
            s.onerror = function () { toast('Không tải được trình phát HLS'); };
            document.documentElement.appendChild(s);
        } else v.src = url;
    }

    var checked = {}, checking = false;
    function sniff(item) {
        checking = true;
        var finished = false, stop = window.AbortController ? new AbortController() : null;
        var probe = document.createElement('video');
        function end(kind) {
            if (finished) return;
            finished = true; checking = false; checked[item.src] = true;
            if (kind === 'hls') item.hls = true;
            if (kind) item.file = true;
            if (stop) stop.abort();
            probe.removeAttribute('src');
            takeOver();
        }
        setTimeout(function () { end(''); }, 4000);
        // Mở thử bằng thẻ video (không cần máy chủ cho phép CORS): đọc được thông tin là video thật
        probe.preload = 'metadata';
        probe.muted = true;
        probe.onloadedmetadata = function () { end('video'); };
        probe.src = item.src;
        fetch(item.src, stop ? { signal: stop.signal } : {}).then(function (r) {
            var type = r.headers.get('content-type') || '';
            if (/mpegurl/i.test(type)) return end('hls');
            if (/^video\\//i.test(type)) return end('video');
            if (/text\\/html/i.test(type)) return end('');
            if (!/octet-stream|text\\/plain/i.test(type) || !r.body || !r.body.getReader) return;
            // Chỉ đọc đoạn đầu, không tải cả file phim
            return r.body.getReader().read().then(function (part) {
                var head = String.fromCharCode.apply(null, [].slice.call(part.value || [], 0, 64));
                if (head.indexOf('#EXTM3U') >= 0) end('hls');
                else if (head.substr(4, 4) === 'ftyp') end('video');
            });
        }).catch(function () {});
    }

    function takeOver() {
        if (checking) return;
        var next = pick();
        if (next && next.src && !isFile(next.src) && !checked[next.src]) {
            current = next;
            sniff(next);
            return;
        }
        current = pick();
        mine = document.createElement('iframe');
        mine.id = 'hh3d-frame';
        mine.setAttribute('referrerpolicy', 'unsafe-url');
        mine.setAttribute('allow', 'autoplay; encrypted-media; fullscreen');
        mine.setAttribute('scrolling', 'no');
        mine.addEventListener('load', function () { uncoverAfter(4000); });
        if (CFG.sandbox === '1') mine.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-forms allow-presentation');
        mine.src = source(current.src);

        var style = document.createElement('style');
        style.textContent =
            'html,body{margin:0!important;padding:0!important;overflow:hidden!important;background:#000!important}' +
            'body{display:none!important}' +
            '#hh3d-frame{display:block!important;visibility:visible!important;position:fixed!important;top:0!important;left:0!important;' +
            'width:100%!important;height:100%!important;max-width:none!important;max-height:none!important;min-width:0!important;min-height:0!important;' +
            'margin:0!important;padding:0!important;transform:none!important;animation:none!important;transition:none!important;opacity:1!important;' +
            'border:0!important;z-index:2147483000!important;background:#000!important}';
        document.head.appendChild(style);
        silence();
        setInterval(silence, 500);
        if (isFile(current.src)) { playFile(current.src); log('Phát trực tiếp: ' + current.src); return; }
        document.documentElement.appendChild(mine);
        log('Đã tách trình phát: ' + mine.src);
    }

    function switchTo(url) {
        var item = episodes.filter(function (e) { return e.url === url; })[0];
        if (!item || !mine) return;
        // Tập chưa có link: đọc trang của tập đó, không được thì mở hẳn trang
        if (!item.src) {
            fetch(item.url, { credentials: 'include' }).then(function (r) { return r.text(); }).then(function (html) {
                var found = linksIn(new DOMParser().parseFromString(html, 'text/html'), html);
                if (!found.length || isFile(found[0])) { location.href = item.url; return; }
                item.src = found[0];
                switchTo(url);
            }).catch(function () { location.href = item.url; });
            return;
        }
        if (isFile(item.src)) { location.href = item.url; return; }
        current = item;
        wanted = item.order;
        SERVER = item.sv;
        tries = {};
        document.documentElement.appendChild(cover);
        uncoverAfter(15000);
        mine.src = source(item.src);
        try { history.replaceState(null, '', url); } catch (e) {}
    }

    function load(key) {
        try { return JSON.parse(localStorage.getItem(key)) || {}; } catch (e) { return {}; }
    }
    function store(key, all) {
        try { localStorage.setItem(key, JSON.stringify(all)); } catch (e) { log('Không lưu được: ' + e.message); }
    }
    // Vị trí xem dở dùng chung cho mọi server của một tập, mốc intro/outro dùng chung cả phim
    function posKey() { return slug + '_' + (current ? current.order : wanted); }
    function savePosition(t, duration) {
        var all = load('hh3dResume'), key = posKey();
        delete all[key];
        if (t < duration * 0.95) all[key] = t;
        var keys = Object.keys(all);
        if (keys.length > 200) delete all[keys[0]];
        store('hh3dResume', all);
    }
    function savePin(kind, value) {
        var all = load('hh3dSkip');
        all[slug] = all[slug] || {};
        all[slug][kind] = value;
        store('hh3dSkip', all);
    }

    window.addEventListener('message', function (e) {
        if (typeof e.data !== 'string' || !e.source || !((mine && e.source === mine.contentWindow) || (filePlaying && e.source === window))) return;
        var words = e.data.split(' ');
        if (words[0] === 'hh3d:hello') e.source.postMessage('hh3d:ok', '*');
        if (words[0] === 'hh3d:play') uncover();
        if (words[0] === 'hh3d:at?') {
            var pins = load('hh3dSkip')[slug] || {};
            e.source.postMessage('hh3d:at ' + (load('hh3dResume')[posKey()] || 0) + ' ' + (tries[posKey()] ? 0 : 1) +
                ' ' + (pins.intro || 0) + ' ' + (pins.outro || 0), '*');
        }
        if (words[0] === 'hh3d:pin' && (words[1] === 'intro' || words[1] === 'outro')) savePin(words[1], Number(words[2]) || 0);
        if (words[0] === 'hh3d:tried') tries[posKey()] = 1;
        if (words[0] === 'hh3d:save') savePosition(Number(words[1]), Number(words[2]));
        if (e.data === 'hh3d:eps?') e.source.postMessage('hh3d:list ' + JSON.stringify({ eps: episodes, cur: current }), '*');
        else if (e.data.indexOf('hh3d:go ') === 0) switchTo(e.data.slice(8));
    });

    // Remote TV: phím rơi vào trang ngoài thì chuyển vào khung phát
    window.addEventListener('keydown', function (e) {
        var names = { 37: 'left', 39: 'right', 38: 'up', 40: 'down', 13: 'ok', 23: 'ok', 32: 'ok', 179: 'toggle', 228: 'ff', 227: 'rw' };
        var media = { MediaPlayPause: 'toggle', MediaPlay: 'play', MediaPause: 'pause', MediaFastForward: 'ff', MediaRewind: 'rw' };
        var name = media[e.key] || names[e.keyCode];
        if (!name || !mine || !mine.contentWindow) return;
        e.preventDefault();
        e.stopImmediatePropagation();
        mine.contentWindow.postMessage('hh3d:key ' + name + (e.repeat ? ' r' : ''), '*');
    }, true);

    var timer = setInterval(function () {
        ticks++;
        episodes = readSite();
        if (episodes.length) {
            clearInterval(timer);
            takeOver();
        } else if (ticks >= 100) {
            clearInterval(timer);
            uncover();
            toast('Không tìm thấy link phát');
        }
    }, 300);
})();`;


function parseDetailResponse(html, apiUrl) {
    followDomain(html);
    var url = absolute((apiUrl || "").split("|")[0]);
    var eps = episodes(String(html || "")).map(function (e) {
        return { url: e.url, ep: e.ep, sv: e.sv, order: parseFloat(e.ep) || 1 };
    });
    var cur = eps.filter(function (e) { return e.url.split("#")[0] === url.split("#")[0]; })[0] ||
        { url: url, ep: "1", sv: "1", order: 1 };
    // Link thẳng tới file video: nếu mở trực tiếp thì app xem phim coi là tải xuống,
    // nên mở trang chủ của web rồi phát file bằng thẻ video
    var file = /\.(m3u8|mp4)(\?[^#]*)?(#.*)?$/i.test(url) ? url.split("#")[0] : "";
    // Danh sách phát HLS trả về với kiểu lạ (octet-stream), link không có đuôi .m3u8
    var hls = String(html || "").replace(/^[\uFEFF\s]+/, "").indexOf("#EXTM3U") === 0;
    // Link tập không đuôi nhưng nội dung là video MP4 (4 byte "ftyp" ở đầu file)
    if (hls || String(html || "").substr(4, 4) === "ftyp") file = url.split("#")[0];
    var args = { hls: hls, file: file, adBlock: CONFIG.adBlock, sandbox: CONFIG.sandbox, player: CONFIG.playerSelector, skipPlayer: CONFIG.skipPlayer };
    return JSON.stringify({ url: file ? CONFIG.baseUrl + "/" : url.split("#")[0], headers: { "Referer": CONFIG.baseUrl + "/", "Block-Ads": "false",
        "Block-Redirects": "true", "Block-Sniffer": "true",
        "Custom-Js": PLAYER_JS.replace("__CFG__", function () { return JSON.stringify(args); })
            .replace("__SERVER__", function () { return JSON.stringify(cur.sv); })
            .replace("__EPS__", function () { return JSON.stringify({ eps: eps, cur: cur }); }) }, subtitles: [] });
}
function parseCategoriesResponse(html) { return "[]"; }
function parseCountriesResponse(html) { return "[]"; }
function parseYearsResponse(html) { return "[]"; }
