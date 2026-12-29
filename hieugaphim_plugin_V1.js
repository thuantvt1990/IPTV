// =============================================================================
// HieuGaPhim (hieugaphim.fun) - plugin V1
// Danh sách/chi tiết đọc từ JSON-LD của web. Tập và link phát lấy từ phimapi.com
// (kho phim web đang dùng); không có thì mở thẳng trang phim của web.
// =============================================================================

var API = "https://phimapi.com";
var UA = "Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36";

function getBaseUrl() { return "https://hieugaphim.fun"; }

function getManifest() {
    return JSON.stringify({
        "id": "hieugaphim",
        "name": "HieuGaPhim",
        "version": "1.0.0",
        "baseUrl": "https://hieugaphim.fun",
        "iconUrl": "https://hieugaphim.fun/favicon.ico",
        "isEnabled": true,
        "type": "MOVIE",
        "playerType": "embed",
        "debug": true
    });
}

function getGenres() {
    return [['Phim Lẻ', 'danh-sach/phim-le'], ['Phim Bộ', 'danh-sach/phim-bo'], ['Hoạt Hình', 'danh-sach/hoat-hinh'],
        ['TV Shows', 'danh-sach/tv-shows'], ['Thuyết Minh', 'danh-sach/phim-thuyet-minh'], ['Lồng Tiếng', 'danh-sach/phim-long-tieng'],
        ['Hành Động', 'the-loai/hanh-dong'], ['Tình Cảm', 'the-loai/tinh-cam'], ['Cổ Trang', 'the-loai/co-trang'],
        ['Kinh Dị', 'the-loai/kinh-di'], ['Viễn Tưởng', 'the-loai/vien-tuong'], ['Hài Hước', 'the-loai/hai-huoc']];
}

function getHomeSections() {
    return JSON.stringify([
        { slug: 'danh-sach/phim-le', title: 'Phim Lẻ', type: 'Horizontal', path: '' },
        { slug: 'danh-sach/phim-bo', title: 'Phim Bộ', type: 'Horizontal', path: '' },
        { slug: 'danh-sach/hoat-hinh', title: 'Hoạt Hình', type: 'Horizontal', path: '' },
        { slug: 'danh-sach/phim-thuyet-minh', title: 'Thuyết Minh', type: 'Horizontal', path: '' },
        { slug: 'danh-sach/phim-le', title: 'Tất Cả Phim Lẻ', type: 'Grid', path: '' }
    ]);
}

function getPrimaryCategories() {
    return JSON.stringify(getGenres().map(function (g) { return { name: g[0], slug: g[1] }; }));
}

function getFilterConfig() {
    return JSON.stringify({ sort: [], category: getGenres().map(function (g) { return { name: g[0], value: g[1] }; }) });
}

// =============================================================================
// URL
// =============================================================================

function getUrlList(slug, filtersJson) {
    var filters = JSON.parse(filtersJson || "{}");
    var page = parseInt(filters.page, 10) || 1;
    var path = String(filters.category || slug || "danh-sach/phim-le").replace(/^\/?(category\/)?/, "");
    return getBaseUrl() + "/category/" + path + (page > 1 ? "?page=" + page : "");
}

function getUrlSearch(keyword, filtersJson) {
    var page = parseInt(JSON.parse(filtersJson || "{}").page, 10) || 1;
    return API + "/v1/api/tim-kiem?keyword=" + encodeURIComponent(keyword) + "&limit=40&page=" + page;
}

function movieSlug(url) {
    var m = String(url || "").match(/(?:^|\/)(?:movie|phim)\/([^\/?#|]+)/);
    return m ? m[1] : "";
}

function getUrlDetail(slug) {
    return getBaseUrl() + "/movie/" + (movieSlug(slug) || String(slug || "").replace(/^\/|\/$/g, ""));
}

function getUrlCategories() { return getBaseUrl() + "/"; }
function getUrlCountries() { return ""; }
function getUrlYears() { return ""; }

// =============================================================================
// PARSERS
// =============================================================================

function cleanText(text) {
    return String(text || "").replace(/<[^>]*>/g, " ")
        .replace(/&#0?39;|&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, "&")
        .replace(/\s+/g, " ").trim();
}

function jsonLd(html) {
    var out = [], m, regex = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g;
    while ((m = regex.exec(html || "")) !== null) {
        try { out = out.concat(JSON.parse(m[1])); } catch (e) { }
    }
    return out;
}

function toItem(slug, title, image, extra) {
    extra = extra || {};
    return {
        id: "movie/" + slug, title: cleanText(title), posterUrl: image || "", backdropUrl: image || "",
        description: cleanText(extra.description), year: extra.year || 0, quality: extra.quality || "HD",
        episode_current: extra.episode || "", lang: extra.lang || ""
    };
}

function listResult(items, page, total) {
    return JSON.stringify({
        items: items,
        pagination: { currentPage: page, totalPages: total, totalItems: total * items.length, itemsPerPage: items.length || 48 }
    });
}

function parseListResponse(html, apiUrl) {
    var url = String(apiUrl || "");
    if (url.indexOf(API) === 0 || String(html).charAt(0) === "{") return parseSearchResponse(html, apiUrl);
    var page = parseInt((url.match(/[?&]page=(\d+)/) || [])[1], 10) || 1;
    var items = [], seen = {};
    jsonLd(html).forEach(function (block) {
        if (block["@type"] !== "ItemList") return;
        (block.itemListElement || []).forEach(function (entry) {
            var it = entry.item || entry;
            var slug = movieSlug(it.url);
            if (!slug || seen[slug]) return;
            seen[slug] = true;
            items.push(toItem(slug, it.name, [].concat(it.image || "")[0]));
        });
    });
    var total = page, m, regex = /[?&]page=(\d+)/g;
    while ((m = regex.exec(html || "")) !== null) total = Math.max(total, +m[1]);
    return listResult(items, page, total);
}

function image(path, domain) {
    if (!path) return "";
    if (/^https?:/.test(path)) return path;
    return (domain || "https://phimimg.com").replace(/\/$/, "") + "/" + path.replace(/^\//, "");
}

function parseSearchResponse(html, apiUrl) {
    try {
        var data = JSON.parse(html).data || {};
        var paging = (data.params && data.params.pagination) || {};
        var items = (data.items || []).map(function (m) {
            return toItem(m.slug, m.name, image(m.poster_url, data.APP_DOMAIN_CDN_IMAGE),
                { description: m.origin_name, year: m.year, quality: m.quality, episode: m.episode_current, lang: m.lang });
        });
        var page = paging.currentPage || 1;
        var total = paging.totalPages || Math.ceil((paging.totalItems || 0) / (paging.totalItemsPerPage || 40)) || page;
        return listResult(items, page, total);
    } catch (e) {
        console.log("Lỗi tìm kiếm: " + e.message);
        return listResult([], 1, 1);
    }
}

// Thông tin phim nằm trong dữ liệu Next.js (self.__next_f)
function pageSeo(html) {
    var text = "", m, regex = /self\.__next_f\.push\(\[1,("(?:[^"\\]|\\.)*")\]\)/g;
    while ((m = regex.exec(html || "")) !== null) {
        try { text += JSON.parse(m[1]); } catch (e) { }
    }
    var at = text.indexOf('"initialSeo":{');
    if (at < 0) return null;
    var start = at + 13, depth = 0, quoted = false;
    for (var i = start; i < text.length; i++) {
        var c = text.charAt(i);
        if (quoted) { if (c === "\\") i++; else if (c === '"') quoted = false; }
        else if (c === '"') quoted = true;
        else if (c === "{") depth++;
        else if (c === "}" && --depth === 0) {
            try { return JSON.parse(text.slice(start, i + 1)); } catch (e) { return null; }
        }
    }
    return null;
}

// Danh sách máy chủ và tập từ phimapi
function sources(slug) {
    try {
        var res = httpRequest(API + "/phim/" + slug, { headers: { "User-Agent": UA, "Referer": getBaseUrl() + "/" } });
        var data = JSON.parse(res.body);
        return (data.episodes || []).map(function (server) {
            var list = (server.server_data || []).map(function (ep) {
                var link = ep.link_embed || (ep.link_m3u8 ? "https://player.phimapi.com/player/?url=" + ep.link_m3u8 : "");
                return { name: ep.name, link: link };
            }).filter(function (ep) { return ep.link; });
            return { name: server.server_name, list: list };
        }).filter(function (server) { return server.list.length; });
    } catch (e) {
        console.log("phimapi lỗi: " + e.message);
        return [];
    }
}

function episodeName(name, i) {
    name = cleanText(name) || String(i + 1);
    return /^\d+$/.test(name) ? "Tập " + name : name;
}

function parseMovieDetail(html) {
    try {
        var movie = null;
        jsonLd(html).forEach(function (b) { if (b["@type"] === "Movie" || b["@type"] === "TVSeries") movie = movie || b; });
        var seo = pageSeo(html) || {};
        var slug = seo.slug || (movie && movieSlug(movie.url));
        if (!slug) return "null";
        movie = movie || {};
        var poster = seo.posterUrl || [].concat(movie.image || "")[0];

        var servers = sources(slug).map(function (server, s) {
            return { name: server.name || "Server " + (s + 1), episodes: server.list.map(function (ep, i) {
                return { id: getBaseUrl() + "/movie/" + slug + "?sv=" + s + "&ep=" + i, name: episodeName(ep.name, i), slug: slug + "-" + s + "-" + i };
            }) };
        });
        if (!servers.length) {
            var eps = seo.episodes && seo.episodes.length ? seo.episodes : [{ name: "Full", index: 0 }];
            servers = [{ name: "Trang web", episodes: eps.map(function (ep, i) {
                return { id: getBaseUrl() + "/movie/" + slug + "?web=1&ep=" + i, name: episodeName(ep.name, i), slug: slug + "-web-" + i };
            }) }];
        }

        return JSON.stringify({
            id: "movie/" + slug, title: seo.name || cleanText(movie.name), posterUrl: poster, backdropUrl: seo.thumbUrl || poster,
            description: cleanText(seo.content || movie.description), servers: servers, quality: seo.quality || "HD",
            year: seo.year || 0, rating: seo.ratingValue || 0, casts: (seo.actors || []).join(", "),
            director: (seo.directors || []).join(", "), category: (seo.categories || []).join(", "),
            status: seo.episodeCurrent || "", duration: "", lang: seo.lang || ""
        });
    } catch (e) {
        console.log("Lỗi đọc chi tiết: " + e.message);
        return "null";
    }
}

function parseCategoriesResponse(html) { return getPrimaryCategories(); }
function parseCountriesResponse(html) { return "[]"; }
function parseYearsResponse(html) { return "[]"; }

// =============================================================================
// TRÌNH PHÁT (chạy trong WebView)
// =============================================================================

var PLAYER_JS = `(function boot() {
    var BAKED = __EPS__;
    if (!document.documentElement) { setTimeout(boot, 20); return; }

    function controls() {
        if (window.__hh3dFrame) return;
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
    }

    if (window !== window.top) { controls(); return; }
    if (window.__hgTop) return;
    window.__hgTop = true;
    window.open = function () { return null; };

    function toast(msg) {
        if (window.SnifferBridge && window.SnifferBridge.toast) window.SnifferBridge.toast(msg, 6000);
    }

    // App chỉ ẩn thanh trạng thái khi thấy video đang chạy ở trang ngoài (#vax-video)
    var flag = document.createElement('video');
    flag.id = 'vax-video';
    flag.style.cssText = 'display:none!important';
    Object.defineProperty(flag, 'paused', { get: function () { return false; } });
    document.documentElement.appendChild(flag);

    // Đang ở trang của nguồn phim: ghi nhớ tập qua window.name khi chuyển trang
    var kept = String(window.name || '').split(':');
    var current = BAKED.cur;
    if (kept[0] === 'hg' && kept[1] === BAKED.slug) {
        BAKED.eps.forEach(function (e) { if (String(e.order) === kept[2] && e.sv === kept[3]) current = e; });
    }
    var tried = {};

    function load(key) {
        try { return JSON.parse(localStorage.getItem(key)) || {}; } catch (e) { return {}; }
    }
    function store(key, all) {
        try { localStorage.setItem(key, JSON.stringify(all)); } catch (e) {}
    }
    function posKey() { return BAKED.slug + '_' + current.order; }

    window.addEventListener('message', function (e) {
        if (typeof e.data !== 'string' || !e.source) return;
        var words = e.data.split(' ');
        if (words[0] === 'hh3d:hello') e.source.postMessage('hh3d:ok', '*');
        if (words[0] === 'hh3d:at?') {
            var pins = load('hh3dSkip')[BAKED.slug] || {};
            e.source.postMessage('hh3d:at ' + (load('hh3dResume')[posKey()] || 0) + ' ' + (tried[posKey()] ? 0 : 1) +
                ' ' + (pins.intro || 0) + ' ' + (pins.outro || 0), '*');
        }
        if (words[0] === 'hh3d:pin' && (words[1] === 'intro' || words[1] === 'outro')) {
            var skip = load('hh3dSkip');
            skip[BAKED.slug] = skip[BAKED.slug] || {};
            skip[BAKED.slug][words[1]] = Number(words[2]) || 0;
            store('hh3dSkip', skip);
        }
        if (words[0] === 'hh3d:tried') tried[posKey()] = 1;
        if (words[0] === 'hh3d:save') {
            var all = load('hh3dResume'), t = Number(words[1]);
            delete all[posKey()];
            if (t < Number(words[2]) * 0.95) all[posKey()] = t;
            store('hh3dResume', all);
        }
        if (e.data === 'hh3d:eps?') e.source.postMessage('hh3d:list ' + JSON.stringify({ eps: BAKED.eps, cur: current }), '*');
        if (words[0] === 'hh3d:go') {
            var url = e.data.slice(8);
            BAKED.eps.forEach(function (item) {
                if (item.url !== url) return;
                window.name = 'hg:' + BAKED.slug + ':' + item.order + ':' + item.sv;
                location.href = item.url;
            });
        }
    });

    controls();
})();`;


// Mở trình phát của tập đã chọn; Custom-Js dựng nút điều khiển lên trên
function parseDetailResponse(html, apiUrl) {
    var page = String(apiUrl || "").split("|")[0];
    var slug = movieSlug(page);
    var s = parseInt((page.match(/[?&]sv=(\d+)/) || [])[1], 10) || 0;
    var n = parseInt((page.match(/[?&]ep=(\d+)/) || [])[1], 10) || 0;
    var servers = /[?&]web=1/.test(page) ? [] : sources(slug);
    var server = servers[s] || servers[0];
    var target = page, eps = [];
    if (server) {
        eps = server.list.map(function (ep, i) {
            return { url: ep.link, ep: (String(ep.name).match(/\d+/) || [String(i + 1)])[0], sv: String(s + 1), order: i + 1 };
        });
        target = (eps[n] || eps[0]).url;
    }
    var baked = { slug: slug, eps: eps, cur: eps[n] || eps[0] || { url: page, ep: String(n + 1), sv: "1", order: n + 1 } };
    return JSON.stringify({
        url: target,
        headers: {
            "Referer": getBaseUrl() + "/",
            "User-Agent": UA,
            "Block-Ads": "false",
            "Block-Redirects": "true",
            "Block-Sniffer": "true",
            "Custom-Js": PLAYER_JS.replace("__EPS__", function () { return JSON.stringify(baked); })
        },
        subtitles: []
    });
}
