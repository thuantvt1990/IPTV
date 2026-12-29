// =============================================================================
// GhienPhim (ghienphimz.lat) - plugin V3
// Danh mục, tìm kiếm, chi tiết phim: gọi API của web bằng httpRequest.
// Trình phát: WebView mở trang xem phim rồi phóng khung phát ra toàn màn hình.
// =============================================================================

function getBaseUrl() { return "https://ghienphimz.lat"; }

function getManifest() {
    return JSON.stringify({
        "id": "ghienphim",
        "name": "GhienPhim",
        "version": "8.2.0",
        "baseUrl": "https://ghienphimz.lat",
        "iconUrl": "https://ghienphimz.lat/client_assets/images/favicon.png",
        "isEnabled": true,
        "type": "MOVIE",
        "playerType": "embed",
        "debug": true
    });
}

function getHomeSections() {
    return JSON.stringify([
        { slug: 'sec=Phim hot', title: 'Phim Hot', type: 'Horizontal', path: '' },
        { slug: 'sec=Daily', title: 'Hôm Nay', type: 'Horizontal', path: '' },
        { slug: 'category?id=0a0636677396', title: 'Phim Bộ', type: 'Horizontal', path: '' },
        { slug: 'category?id=2719c47fde33', title: 'Phim Lẻ', type: 'Horizontal', path: '' },
        { slug: 'category?id=4d5b4c6a5792', title: 'Chiếu Rạp', type: 'Horizontal', path: '' },
        { slug: 'category?id=5447679e8160', title: 'Hoạt Hình', type: 'Horizontal', path: '' },
        { slug: 'category?id=98bacz79e816', title: 'Phim Việt', type: 'Grid', path: '' }
    ]);
}

function getGenres() {
    return [
        ['Phim Bộ', '0a0636677396'], ['Phim Lẻ', '2719c47fde33'], ['Chiếu Rạp', '4d5b4c6a5792'],
        ['Hoạt Hình', '5447679e8160'], ['Phim Việt', '98bacz79e816']
    ];
}

function getPrimaryCategories() {
    return JSON.stringify(getGenres().map(function (g) { return { name: g[0], slug: 'category?id=' + g[1] }; }));
}

function getFilterConfig() {
    return JSON.stringify({ sort: [], category: getGenres().map(function (g) { return { name: g[0], value: g[1] }; }) });
}

// =============================================================================
// URL
// =============================================================================

function getUrlList(slug, filtersJson) {
    var filters = JSON.parse(filtersJson || "{}");
    var page = "&p=" + (parseInt(filters.page, 10) || 1);
    if (filters.category) return getBaseUrl() + "/category?id=" + filters.category.replace(/^category\?id=/, "") + page;
    if (!slug) return getBaseUrl() + "/";
    if (slug.indexOf("sec=") === 0) return getBaseUrl() + "/?sec=" + encodeURIComponent(slug.slice(4));
    if (slug.indexOf("category?id=") === 0) return getBaseUrl() + "/" + slug + page;
    if (slug.indexOf("http") === 0) return slug;
    return getBaseUrl() + "/" + slug.replace(/^\//, "");
}

function getUrlSearch(keyword, filtersJson) {
    return getBaseUrl() + "/?gpq=" + encodeURIComponent(keyword);
}

function getUrlDetail(slug) {
    if (!slug) return "";
    if (slug.indexOf("http") === 0) return slug;
    return getBaseUrl() + "/" + slug.replace(/^\//, "");
}

function getUrlCategories() { return getBaseUrl() + "/"; }
function getUrlCountries() { return ""; }
function getUrlYears() { return ""; }

// =============================================================================
// PARSERS
// =============================================================================

function cleanText(text) {
    return String(text || "").replace(/<[^>]*>/g, " ")
        .replace(/&#0?39;|&#8217;/g, "'").replace(/&quot;/g, '"')
        .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&")
        .replace(/\s+/g, " ").trim();
}

function jsonLd(html) {
    var blocks = [], m;
    var regex = /<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi;
    while ((m = regex.exec(html || "")) !== null) {
        // Mô tả phim đôi khi chứa xuống dòng thô làm JSON.parse lỗi
        try { blocks.push(JSON.parse(m[1].replace(/[\u0000-\u001f]+/g, " "))); } catch (e) { }
    }
    return blocks;
}

function movieSlug(url) {
    var m = String(url || "").match(/video(?:info|detail)\?id=([^&#_|]+)/);
    return m ? m[1] : "";
}

function parseLdList(html, apiUrl) {
    var section = String(apiUrl || "").match(/[?&]sec=([^&|]+)/);
    section = section ? decodeURIComponent(section[1]) : "";
    var items = [], seen = {};

    jsonLd(html).forEach(function (block) {
        if (block["@type"] !== "ItemList" || !(block.itemListElement instanceof Array)) return;
        block.itemListElement.forEach(function (entry) {
            var it = entry.item || {};
            var slug = movieSlug(it.url);
            if (!slug || seen[slug]) return;
            if (section && it.genre !== section) return;
            seen[slug] = true;

            // "Tập 4 – Tên phim": nhãn tập đứng trước tên
            var name = cleanText(it.name), label = "";
            var parts = name.match(/^((?:Tập|CAM|Bản|Full|Trailer)[^–]*?)\s+–\s+(.+)$/i);
            if (parts) { label = parts[1]; name = parts[2]; }
            var ep = label.match(/Tập\s*(\d+)/i);
            var count = ep ? parseInt(ep[1], 10) : 1;

            items.push({
                // Gắn số tập mới nhất vào địa chỉ để trang chi tiết biết có bao nhiêu tập
                id: "videoinfo?id=" + slug + (count > 1 ? "_" + count : ""),
                title: name,
                posterUrl: it.thumbnailUrl || it.image || "",
                backdropUrl: it.thumbnailUrl || it.image || "",
                description: cleanText(it.description),
                year: 0, quality: "HD", episode_current: label, lang: "Vietsub"
            });
        });
    });

    return JSON.stringify({
        items: items,
        pagination: { currentPage: 1, totalPages: 1, totalItems: items.length, itemsPerPage: items.length || 20 }
    });
}


function meta(html, name) {
    var m = String(html).match(new RegExp('<meta[^>]*(?:property|name)="' + name + '"[^>]*content="([^"]*)"', "i"));
    return m ? m[1] : "";
}

var SERVERS = 3;

function parseLdDetail(html) {
    try {
        var video = null;
        jsonLd(html).forEach(function (b) {
            var list = b.itemListElement;
            if (b["@type"] === "ItemList" && list && !(list instanceof Array) && list.item) video = list.item;
        });
        if (!video) return "null";

        var slug = movieSlug(video.url);
        var full = cleanText(video.name).split(" | ");
        var ep = full[0].match(/\s+-\s+Tập\s*(\d+)\s*$/i);
        var count = ep ? parseInt(ep[1], 10) : 1;
        var title = full[0].replace(/\s+-\s+Tập\s*\d+\s*$/i, "");
        var year = String(full[1] || "").match(/\((\d{4})\)/);
        var poster = meta(html, "og:image") || video.thumbnailUrl || "";

        var names = [];
        [].concat(video.genre || []).forEach(function (url) {
            getGenres().forEach(function (g) { if (String(url).indexOf(g[1]) !== -1) names.push(g[0]); });
        });

        var servers = [];
        for (var s = 1; s <= SERVERS; s++) {
            var episodes = [];
            for (var i = 1; i <= count; i++) {
                episodes.push({
                    id: getBaseUrl() + "/videoinfo?id=" + slug + "_" + i + "|data:server=" + s,
                    name: "Tập " + i,
                    slug: slug + "-" + i + "-sv" + s
                });
            }
            servers.push({ name: "Server " + s, episodes: episodes });
        }

        return JSON.stringify({
            id: "", title: title, posterUrl: poster, backdropUrl: video.thumbnailUrl || poster,
            description: cleanText(video.description), servers: servers, quality: "HD", lang: "Vietsub",
            year: year ? parseInt(year[1], 10) : 0, rating: 0, casts: "", director: "",
            category: names.join(", "), status: "", duration: ""
        });
    } catch (e) {
        return "null";
    }
}

function parseCategoriesResponse(html) { return getPrimaryCategories(); }
function parseCountriesResponse(html) { return "[]"; }
function parseYearsResponse(html) { return "[]"; }

// =============================================================================
// API CỦA WEB (POST /webapi/index, kèm header ProGuard giống js/utilities.js)
// =============================================================================

var PAGE_SIZE = 12;

function seal(text) {
    return gpCrypto.aesBase64(text,
        "59b6ab46d379b89d794c87b74a511fbd59b6ab46d379b89d794c87b74a511fbd",
        "0aaff094b6dc29742cc98a4bac8bc8f9");
}

function proguard(body) {
    var salt = JSON.stringify('{"splice":"cfg","ceil":"cfg"}');
    var time = Math.round(new Date().getTime() / 1000);
    var nonce = "xxxxxxxxxxxx4xxxyxxxxxxxxxxxxxxx".replace(/[xy]/g, function (c) {
        var r = Math.random() * 16 | 0;
        return (c === "x" ? r : r & 3 | 8).toString(16);
    });
    var path = encodeURIComponent((getBaseUrl() + "/webapi/index").replace("https:", "")).toLowerCase();
    var message = salt + "POST" + path + time + nonce + gpCrypto.md5(body);
    var sign = gpCrypto.hmacSha256(message, JSON.stringify({ clone: "call", clamp: "push" }));
    return "proguard " + seal(nonce) + "PrO" + seal(salt) + "PrO" + seal(time) + "PrO" + sign;
}

// Trả về mảng kết quả, hoặc null nếu gọi lỗi
function callApi(params) {
    try {
        var body = JSON.stringify(params);
        var headers = {
            "Content-Type": "application/json",
            "Authorization": "Bearer ",
            "ProGuard": proguard(body),
            "Origin": getBaseUrl(),
            "Referer": getBaseUrl() + "/",
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
        };
        if (typeof getCookie === "function") {
            var cookie = getCookie(getBaseUrl());
            if (cookie) headers.Cookie = cookie;
        }
        var res = httpRequest(getBaseUrl() + "/webapi/index", { method: "POST", headers: headers, body: body });
        var text = String(res && res.body || "").replace(/^[\uFEFF\s]+/, "");
        var data = res && res.isSuccessful ? JSON.parse(text) : null;
        if (data instanceof Array) return data;
        console.log("API " + params.actionType + " lỗi: " + (res && res.status) + " " + text.slice(0, 200));
    } catch (e) {
        console.log("API " + params.actionType + " lỗi: " + e.message);
    }
    return null;
}

function toItem(a) {
    if (!a || !a.article_code) return null;
    var chapter = a.chapter || {};
    if (typeof chapter === "string") {
        try { chapter = JSON.parse(chapter); } catch (e) { chapter = {}; }
    }
    var info = titleInfo(a.article_title);
    return {
        id: "videoinfo?id=" + a.article_code,
        title: info.title,
        posterUrl: a.article_image || "",
        backdropUrl: a.article_banner || a.article_image || "",
        description: info.original,
        year: info.year, quality: "HD", episode_current: cleanText(chapter.name), lang: "Vietsub"
    };
}

// "Tên Việt - Tên gốc (2026) - 8.5"
function titleInfo(raw) {
    var parts = cleanText(raw).split(" - ");
    var year = String(raw || "").match(/\((\d{4})\)/);
    var rating = parts.length > 1 && parts[parts.length - 1].match(/^(\d+(?:[.,]\d+)?)$/);
    if (rating) parts.pop();
    return {
        title: parts[0],
        original: parts.slice(1).join(" - "),
        year: year ? parseInt(year[1], 10) : 0,
        rating: rating ? parseFloat(rating[1].replace(",", ".")) : 0
    };
}

function listResult(rows, page, hasMore) {
    var seen = {}, items = [];
    rows.forEach(function (row) {
        var item = toItem(row);
        if (item && !seen[item.id]) { seen[item.id] = true; items.push(item); }
    });
    return JSON.stringify({
        items: items,
        pagination: {
            currentPage: page, totalPages: hasMore ? page + 1 : page,
            totalItems: items.length, itemsPerPage: PAGE_SIZE * 2
        }
    });
}

// Một trang của app = 2 lượt "xem thêm" của web. Web không báo tổng số trang.
function categoryPage(filter, page) {
    var rows = [], full = false;
    for (var i = 0; i < 2; i++) {
        var batch = callApi({ filter: filter, offset: ((page - 1) * 2 + i) * PAGE_SIZE, limit: PAGE_SIZE, actionType: "getRelatedArticles" });
        if (!batch) { if (!i) return null; break; }
        rows = rows.concat(batch);
        full = batch.length >= PAGE_SIZE;
        if (!full) break;
    }
    return listResult(rows, page, full);
}

function parseListResponse(html, apiUrl) {
    var url = String(apiUrl || "");
    var page = parseInt((url.match(/[?&]p=(\d+)/) || [])[1], 10) || 1;

    var search = url.match(/[?&]gpq=([^&|]*)/);
    if (search) {
        var found = callApi({ q: decodeURIComponent(search[1]), limit: 100, actionType: "searchArticleByKeyword" });
        return listResult(found || [], 1, false);
    }
    var category = url.match(/category\?id=([a-z0-9]+)/i);
    if (category) {
        var result = categoryPage(category[1], page);
        if (result) return result;
        if (page > 1) return listResult([], page, false);
    }
    // Trang chủ, hoặc API lỗi: đọc dữ liệu dựng sẵn trong HTML
    return parseLdList(html, url);
}

function parseSearchResponse(html, apiUrl) { return parseListResponse(html, apiUrl); }

function fieldsFromIntro(intro) {
    var fields = {}, m;
    try { intro = decodeURIComponent(intro); } catch (e) { }
    var regex = /class="name">([\s\S]*?)<\/p>\s*<p class="value">([\s\S]*?)<\/p>/g;
    while ((m = regex.exec(intro || "")) !== null) fields[cleanText(m[1]).replace(/\s*:$/, "")] = cleanText(m[2]).replace(/ \| /g, ", ");
    return fields;
}

function episodeList(info) {
    if (typeof info !== "string") return info || [];
    try { return JSON.parse(info); } catch (e) { }
    try { return JSON.parse(decodeURIComponent(info)); } catch (e) { return []; }
}

function parseMovieDetail(html, apiUrl) {
    var slug = movieSlug(apiUrl).split("_")[0];
    if (!slug) {
        jsonLd(html).forEach(function (b) {
            var list = b.itemListElement;
            if (list && !(list instanceof Array) && list.item) slug = slug || movieSlug(list.item.url).split("_")[0];
        });
    }
    var data = slug ? callApi({ article_code: slug, filter_type: "extra", actionType: "getArticleDetail" }) : null;
    if (!data || !data[0]) return parseLdDetail(html);

    var a = data[0];
    var info = titleInfo(a.article_title);
    var fields = fieldsFromIntro(a.article_intro);
    var all = episodeList(a.extra_info);
    var servers = [];

    ["link", "link2", "link3"].forEach(function (key, n) {
        var episodes = [];
        all.forEach(function (ep, i) {
            if (!ep || !/^(https?:)?\/\//.test(ep[key] || "")) return;
            episodes.push({
                id: getBaseUrl() + "/videoinfo?id=" + slug + "_" + (i + 1) + "|data:server=" + (n + 1),
                name: cleanText(ep.name) || "Tập " + (i + 1),
                slug: slug + "-" + (i + 1) + "-sv" + (n + 1)
            });
        });
        if (episodes.length) servers.push({ name: "Server " + (n + 1), episodes: episodes });
    });

    var content = a.article_content || "";
    try { content = decodeURIComponent(content); } catch (e) { }
    var description = cleanText(content);
    if (info.original) description = info.original + ". " + description;

    return JSON.stringify({
        id: "videoinfo?id=" + slug, title: info.title,
        posterUrl: a.article_image || "", backdropUrl: a.article_banner || a.article_image || "",
        description: description, servers: servers, quality: "HD", lang: "Vietsub",
        year: info.year, rating: info.rating,
        casts: fields["Diễn Viên"] || "", director: fields["Đạo Diễn"] || fields["Đạo diễn"] || "",
        category: fields["Thể loại"] || "", status: fields["Tập hiện tại"] || "",
        duration: /\d/.test(fields["Thời lượng"] || "") ? fields["Thời lượng"] : ""
    });
}

// =============================================================================
// TRÌNH PHÁT (chạy trong WebView)
// =============================================================================

var PLAYER_JS = `(function boot() {
    var BAKED = __EPS__;
    // Trong khung trình phát chỉ làm một việc: chặn tự nhảy qua đoạn giới thiệu (gây nạp lại liên tục)
    if (window !== window.top) {
        if (window.__hh3dFrame) return;
        if (!document.documentElement) { setTimeout(boot, 50); return; }
        window.__hh3dFrame = true;
        var sent = {};
        function diag(what) {
            if (sent[what]) return;
            sent[what] = true;
            window.top.postMessage('hh3d:diag ' + what, '*');
        }
        diag('frame');
        document.addEventListener('playing', function () { diag('video'); }, true);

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
        var ZOOMS = [[1, 'contain', 'Phóng 100%'], [1.15, 'contain', 'Phóng 115%'], [1.34, 'contain', 'Phóng 134%'],
            [1.5, 'contain', 'Phóng 150%'], [1, 'cover', 'Phóng đầy (cắt mép)'], [1, 'fill', 'Kéo giãn']];
        function applyZoom() {
            var v = video();
            if (!v) return;
            var z = ZOOMS[fitMode];
            v.style.setProperty('object-fit', z[1], 'important');
            v.style.setProperty('transform', 'scale(' + z[0] + ')', 'important');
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
            diag('bar');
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
        // TV có thể không gửi cú click: hiện cả khi tạm dừng, bắt đầu phát, di chuột ảo hoặc nhả chạm
        var lastSrc = '';
        function reveal() {
            var player = document.querySelector('.jwplayer');
            if (!player || !video()) return;
            keepOpen(player);
            if (targets().indexOf(focused) < 0) setFocus(root.querySelector('.hh3d-play'));
        }
        document.addEventListener('pause', function (e) { if (e.target.tagName === 'VIDEO') reveal(); }, true);
        document.addEventListener('playing', function (e) {
            var v = e.target;
            if (v.tagName !== 'VIDEO' || v.id === 'vax-video' || lastSrc === v.currentSrc + '|') return;
            lastSrc = v.currentSrc + '|';
            reveal();
        }, true);
        ['mousemove', 'pointerup', 'touchend'].forEach(function (n) {
            document.addEventListener(n, function (e) {
                var t = e.target;
                if (!mainShown() && t && t.closest && t.closest('.jwplayer') && !t.closest('#hh3d-ctrl')) reveal();
            }, true);
        });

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
        return;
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
    var parts = String(new URLSearchParams(location.search).get('id') || '').split('_');
    var slug = parts[0], wanted = parseInt(parts[1], 10) || 1;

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

    // Web tự gọi API (có chữ ký) và để dữ liệu ở biến _memPlaylist
    function readSite() {
        var list = [];
        try {
            var info = window._memPlaylist && window._memPlaylist[0] && window._memPlaylist[0].extra_info;
            if (info && info.length) {
                for (var i = 0; i < info.length; i++) {
                    ['link', 'link2', 'link3'].forEach(function (key, n) {
                        if (playable(info[i][key])) list.push(entry(i + 1, info[i].name, n + 1, info[i][key]));
                    });
                }
            }
        } catch (e) { log('Không đọc được dữ liệu web: ' + e.message); }
        // Dự phòng: đọc nút Server trên trang (chỉ có tập đang xem)
        if (!list.length && ticks > 20) {
            var buttons = document.querySelectorAll('.btn-link-play[data-play]');
            for (var b = 0; b < buttons.length; b++) {
                var link = buttons[b].getAttribute('data-play');
                if (playable(link)) list.push(entry(wanted, 'Tập ' + wanted, b + 1, link));
            }
        }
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

    function focusFrame() {
        if (!mine || document.activeElement === mine) return;
        mine.setAttribute('tabindex', '0');
        try { mine.focus(); } catch (e) {}
    }
    // App trên một số TV không chèn script vào khung con: khung cùng tên miền thì tự chèn
    function inject() {
        try {
            var doc = mine.contentDocument;
            if (!doc || !doc.documentElement || doc.URL === 'about:blank') return;
            var code = doc.createElement('script');
            code.textContent = '(' + boot.toString() + ')();';
            doc.documentElement.appendChild(code);
        } catch (e) { log('Khung khác tên miền, không tự chèn được'); }
    }
    var seen = {};
    window.addEventListener('message', function (e) {
        if (typeof e.data === 'string' && e.data.indexOf('hh3d:diag ') === 0) seen[e.data.slice(10)] = true;
    });
    function report() {
        if (seen.bar) return;
        var host = '';
        try { host = new URL(mine.src, location.href).hostname; } catch (e) {}
        if (!seen.frame) focusFrame();
        toast(!seen.frame ? 'TV dùng nút sẵn có của ' + host + ': bấm OK hoặc mũi tên trên remote'
            : !seen.video ? 'Lỗi 2: script đã chạy nhưng chưa thấy video phát (' + host + ')'
            : 'Lỗi 3: video đang phát nhưng chưa dựng được thanh điều khiển');
    }

    function takeOver() {
        current = pick();
        mine = document.createElement('iframe');
        mine.id = 'hh3d-frame';
        mine.setAttribute('referrerpolicy', 'unsafe-url');
        mine.setAttribute('allow', 'autoplay; encrypted-media; fullscreen');
        mine.setAttribute('scrolling', 'no');
        mine.addEventListener('load', function () {
            uncoverAfter(4000);
            inject();
            // Đưa tiêu điểm remote vào khung nếu không có script điều khiển trong đó
            setTimeout(function () { if (!seen.frame) focusFrame(); }, 4000);
        });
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
        document.documentElement.appendChild(mine);
        log('Đã tách trình phát: ' + mine.src);
        setTimeout(report, 25000);
    }

    function switchTo(url) {
        var item = episodes.filter(function (e) { return e.url === url; })[0];
        if (!item || !mine) return;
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
        if (typeof e.data !== 'string' || !mine || e.source !== mine.contentWindow) return;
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
        // Khung không chạy được script của mình: không giữ phím, để trình phát của khung tự nhận
        if (!seen.frame) { focusFrame(); return; }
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

function getServerName(apiUrl, datasend) {
    var m = String(datasend || apiUrl || "").match(/server=(\d)/);
    return m ? m[1] : "1";
}

// Mở trang xem phim trong WebView; Custom-Js lấy link phát và phóng to khung phát
function parseDetailResponse(html, apiUrl, datasend) {
    var pageUrl = String(apiUrl || "").split("|")[0];
    if (pageUrl.indexOf("http") !== 0) pageUrl = getBaseUrl() + "/" + pageUrl.replace(/^\//, "");
    var server = getServerName(apiUrl, datasend);
    var id = (pageUrl.match(/[?&]id=([^&#]+)/) || [])[1] || "";
    var order = parseInt(id.split("_")[1], 10) || 1;
    var data = { eps: [], cur: { url: pageUrl, ep: String(order), sv: server, order: order } };
    return JSON.stringify({
        url: pageUrl,
        headers: {
            "Referer": getBaseUrl() + "/",
            "Block-Ads": "false",
            "Block-Redirects": "true",
            "Block-Sniffer": "true",
            "Custom-Js": PLAYER_JS.replace("__SERVER__", function () { return JSON.stringify(server); })
                .replace("__EPS__", function () { return JSON.stringify(data); })
        },
        subtitles: []
    });
}

// =============================================================================
// MÃ HOÁ cho header ProGuard: MD5, HMAC-SHA256, AES-256-CBC (chỉ chiều mã hoá)
// =============================================================================

var gpCrypto = (function () {
    function utf8(text) {
        var s = encodeURIComponent(String(text)), out = [];
        for (var i = 0; i < s.length; i++) {
            if (s.charAt(i) === "%") { out.push(parseInt(s.substr(i + 1, 2), 16)); i += 2; }
            else out.push(s.charCodeAt(i));
        }
        return out;
    }
    function hex(bytes) {
        return bytes.map(function (b) { return (b < 16 ? "0" : "") + b.toString(16); }).join("");
    }
    function unhex(text) {
        var out = [];
        for (var i = 0; i < text.length; i += 2) out.push(parseInt(text.substr(i, 2), 16));
        return out;
    }
    // Đệm thông điệp cho MD5/SHA-256 rồi đổi thành mảng word
    function words(bytes, little) {
        var data = bytes.slice(), bits = bytes.length * 8, tail = [], out = [], i;
        data.push(0x80);
        while (data.length % 64 !== 56) data.push(0);
        for (i = 0; i < 8; i++) tail.push(i < 4 ? (bits >>> (8 * i)) & 255 : 0);
        data = data.concat(little ? tail : tail.reverse());
        for (i = 0; i < data.length; i += 4) {
            out.push(little
                ? data[i] | (data[i + 1] << 8) | (data[i + 2] << 16) | (data[i + 3] << 24)
                : (data[i] << 24) | (data[i + 1] << 16) | (data[i + 2] << 8) | data[i + 3]);
        }
        return out;
    }

    function md5(text) {
        var S = [7, 12, 17, 22, 5, 9, 14, 20, 4, 11, 16, 23, 6, 10, 15, 21];
        var m = words(utf8(text), true), h = [0x67452301, 0xefcdab89 | 0, 0x98badcfe | 0, 0x10325476];
        for (var o = 0; o < m.length; o += 16) {
            var a = h[0], b = h[1], c = h[2], d = h[3];
            for (var i = 0; i < 64; i++) {
                var f, g;
                if (i < 16) { f = (b & c) | (~b & d); g = i; }
                else if (i < 32) { f = (d & b) | (~d & c); g = (5 * i + 1) % 16; }
                else if (i < 48) { f = b ^ c ^ d; g = (3 * i + 5) % 16; }
                else { f = c ^ (b | ~d); g = (7 * i) % 16; }
                var x = (a + f + (Math.floor(Math.abs(Math.sin(i + 1)) * 4294967296) | 0) + m[o + g]) | 0;
                var r = S[(i >> 4) * 4 + i % 4];
                a = d; d = c; c = b;
                b = (b + ((x << r) | (x >>> (32 - r)))) | 0;
            }
            h = [(h[0] + a) | 0, (h[1] + b) | 0, (h[2] + c) | 0, (h[3] + d) | 0];
        }
        var out = [];
        h.forEach(function (w) { for (var k = 0; k < 4; k++) out.push((w >>> (8 * k)) & 255); });
        return hex(out);
    }

    function sha256(bytes) {
        var K = [], h = [], n = 2;
        while (K.length < 64) {
            var prime = true;
            for (var q = 2; q * q <= n; q++) if (n % q === 0) prime = false;
            if (prime) {
                if (h.length < 8) h.push((Math.pow(n, 1 / 2) * 4294967296) | 0);
                K.push((Math.pow(n, 1 / 3) * 4294967296) | 0);
            }
            n++;
        }
        function rot(x, r) { return (x >>> r) | (x << (32 - r)); }
        var m = words(bytes, false);
        for (var o = 0; o < m.length; o += 16) {
            var w = m.slice(o, o + 16), v = h.slice();
            for (var i = 0; i < 64; i++) {
                if (i >= 16) {
                    var x = w[i - 15], y = w[i - 2];
                    w[i] = (w[i - 16] + (rot(x, 7) ^ rot(x, 18) ^ (x >>> 3)) + w[i - 7] + (rot(y, 17) ^ rot(y, 19) ^ (y >>> 10))) | 0;
                }
                var e = v[4], a = v[0];
                var t1 = (v[7] + (rot(e, 6) ^ rot(e, 11) ^ rot(e, 25)) + ((e & v[5]) ^ (~e & v[6])) + K[i] + w[i]) | 0;
                var t2 = ((rot(a, 2) ^ rot(a, 13) ^ rot(a, 22)) + ((a & v[1]) ^ (a & v[2]) ^ (v[1] & v[2]))) | 0;
                v = [(t1 + t2) | 0, v[0], v[1], v[2], (v[3] + t1) | 0, v[4], v[5], v[6]];
            }
            for (var j = 0; j < 8; j++) h[j] = (h[j] + v[j]) | 0;
        }
        var out = [];
        h.forEach(function (word) { for (var k = 3; k >= 0; k--) out.push((word >>> (8 * k)) & 255); });
        return out;
    }

    function hmacSha256(message, key) {
        var k = utf8(key), inner = [], outer = [];
        if (k.length > 64) k = sha256(k);
        for (var i = 0; i < 64; i++) {
            inner.push((k[i] || 0) ^ 0x36);
            outer.push((k[i] || 0) ^ 0x5c);
        }
        return hex(sha256(outer.concat(sha256(inner.concat(utf8(message))))));
    }

    function double(a) { return ((a << 1) ^ (a & 0x80 ? 0x1b : 0)) & 255; }
    function sbox() {
        var box = [99], p = 1, q = 1;
        do {
            p = p ^ double(p);
            q ^= q << 1; q ^= q << 2; q ^= q << 4; q &= 255;
            if (q & 0x80) q ^= 0x09;
            var x = q ^ (q << 1 | q >> 7) ^ (q << 2 | q >> 6) ^ (q << 3 | q >> 5) ^ (q << 4 | q >> 4);
            box[p] = (x ^ 0x63) & 255;
        } while (p !== 1);
        return box;
    }

    function aesBase64(text, keyHex, ivHex) {
        var box = sbox(), key = unhex(keyHex), prev = unhex(ivHex), data = utf8(text), out = [];
        var round = key.slice(), rcon = 1, i, j;
        for (i = 32; i < 240; i += 4) {
            var t = round.slice(i - 4, i);
            if (i % 32 === 0) {
                t = [box[t[1]] ^ rcon, box[t[2]], box[t[3]], box[t[0]]];
                rcon = double(rcon);
            } else if (i % 32 === 16) {
                t = t.map(function (b) { return box[b]; });
            }
            for (j = 0; j < 4; j++) round.push(round[i - 32 + j] ^ t[j]);
        }
        var pad = 16 - data.length % 16;
        for (i = 0; i < pad; i++) data.push(pad);

        for (var o = 0; o < data.length; o += 16) {
            var s = [];
            for (i = 0; i < 16; i++) s.push(data[o + i] ^ prev[i] ^ round[i]);
            for (var r = 1; r <= 14; r++) {
                var u = [];
                for (i = 0; i < 16; i++) u.push(box[s[(i + 4 * (i % 4)) % 16]]);
                if (r < 14) {
                    for (var c = 0; c < 16; c += 4) {
                        var a0 = u[c], a1 = u[c + 1], a2 = u[c + 2], a3 = u[c + 3], all = a0 ^ a1 ^ a2 ^ a3;
                        u[c] = a0 ^ all ^ double(a0 ^ a1);
                        u[c + 1] = a1 ^ all ^ double(a1 ^ a2);
                        u[c + 2] = a2 ^ all ^ double(a2 ^ a3);
                        u[c + 3] = a3 ^ all ^ double(a3 ^ a0);
                    }
                }
                for (i = 0; i < 16; i++) s[i] = u[i] ^ round[16 * r + i];
            }
            prev = s;
            out = out.concat(s);
        }
        var abc = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/", b64 = "";
        for (i = 0; i < out.length; i += 3) {
            var num = (out[i] << 16) | ((out[i + 1] || 0) << 8) | (out[i + 2] || 0);
            b64 += abc.charAt(num >> 18) + abc.charAt((num >> 12) & 63) +
                (i + 1 < out.length ? abc.charAt((num >> 6) & 63) : "=") +
                (i + 2 < out.length ? abc.charAt(num & 63) : "=");
        }
        return b64;
    }

    return { md5: md5, hmacSha256: hmacSha256, aesBase64: aesBase64 };
})();
