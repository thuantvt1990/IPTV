// =============================================================================
// CONFIGURATION & METADATA
// =============================================================================

function getManifest() {
    return JSON.stringify({
        "id": "hhpanda",
        "name": "HHPanda",
        "version": "1.8.0",
        "baseUrl": "https://hhpanda.st",
        "iconUrl": "https://hhpanda.st/favicon.ico",
        "isEnabled": true,
        "type": "MOVIE",
        "playerType": "embed",
        "debug": true
    });
}

function getHomeSections() {
    return JSON.stringify([
        { slug: 'thinh-hanh', title: 'Đang Thịnh Hành', type: 'Horizontal', path: '' },
        { slug: 'the-loai/tu-tien', title: 'Tu Tiên', type: 'Horizontal', path: '' },
        { slug: 'the-loai/huyen-huyen', title: 'Huyền Huyễn', type: 'Horizontal', path: '' },
        { slug: 'the-loai/kiem-hiep', title: 'Kiếm Hiệp', type: 'Horizontal', path: '' },
        { slug: 'the-loai/do-thi', title: 'Đô Thị', type: 'Horizontal', path: '' },
        { slug: 'moi-cap-nhat', title: 'Mới Cập Nhật', type: 'Grid', path: '' }
    ]);
}

function getGenres() {
    return [
    ['Tu Tiên', 'tu-tien'], ['Huyền Huyễn', 'huyen-huyen'], ['Kiếm Hiệp', 'kiem-hiep'], ['Cổ Trang', 'co-trang'],
    ['Khoa Huyễn', 'khoa-huyen'], ['Kỳ Ảo', 'ky-ao'], ['Huyền Nghi', 'huyen-nghi'], ['Cạnh Kỹ', 'canh-ky'],
    ['Dã Sử', 'da-su'], ['Đô Thị', 'do-thi'], ['Đồng Nhân', 'dong-nhan']
];
}


function getPrimaryCategories() {
    var list = [{ name: 'Mới cập nhật', slug: 'moi-cap-nhat' }];
    getGenres().forEach(function (g) { list.push({ name: g[0], slug: 'the-loai/' + g[1] }); });
    return JSON.stringify(list);
}

function getFilterConfig() {
    return JSON.stringify({
        sort: [],
        category: getGenres().map(function (g) { return { name: g[0], value: g[1] }; })
    });
}

// =============================================================================
// URL GENERATION
// =============================================================================

function withPage(url, page) {
    return page > 1 ? url + "/page/" + page : url;
}

function getBaseUrl() {
    return "https://hhpanda.st";
}

function getUrlList(slug, filtersJson) {
    var filters = JSON.parse(filtersJson || "{}");
    var page = parseInt(filters.page, 10) || 1;

    // Khối thịnh hành nằm ở trang chủ; tham số này để phân biệt khi đọc trang
    if (slug === "thinh-hanh") return getBaseUrl() + "/?thinh-hanh=1";
    if (filters.category) {
        return withPage(getBaseUrl() + "/the-loai/" + filters.category.replace(/^the-loai\//, ""), page);
    }
    if (!slug || slug === "moi-cap-nhat") return page > 1 ? getBaseUrl() + "/page/" + page : getBaseUrl() + "/";
    if (slug.indexOf("http") === 0) return slug;

    return withPage(getBaseUrl() + "/" + slug.replace(/^\/|\/$/g, ""), page);
}

function getUrlSearch(keyword, filtersJson) {
    var filters = JSON.parse(filtersJson || "{}");
    var page = parseInt(filters.page, 10) || 1;
    var path = page > 1 ? "/page/" + page + "/" : "/";
    return getBaseUrl() + path + "?s=" + encodeURIComponent(keyword);
}

function getUrlDetail(slug) {
    if (!slug) return "";
    // Giữ nguyên phần |data:... (App tự cắt trước khi fetch)
    if (slug.indexOf("http") === 0) return slug;
    return getBaseUrl() + "/" + slug.replace(/^\//, "");
}

function getUrlCategories() { return getBaseUrl() + "/"; }
function getUrlCountries() { return ""; } // Not supported
function getUrlYears() { return ""; } // Not supported

// =============================================================================
// PARSERS
// =============================================================================

function getUtils() {
    return {
    cleanText: function (text) {
        if (!text) return "";
        return text.replace(/<[^>]*>/g, " ")
            .replace(/&#8211;/g, "-")
            .replace(/&#8217;|&#039;/g, "'")
            .replace(/&quot;/g, '"')
            .replace(/&lt;/g, "<")
            .replace(/&gt;/g, ">")
            .replace(/&amp;/g, "&")
            .replace(/\s+/g, " ")
            .trim();
    },
    attr: function (tag, name) {
        var m = tag.match(new RegExp("\\s" + name + "\\s*=\\s*([\"'])([\\s\\S]*?)\\1", "i"));
        return m ? m[2] : "";
    },
    absolute: function (url) {
        if (!url) return "";
        if (url.indexOf("//") === 0) return "https:" + url;
        if (url.indexOf("/") === 0) return getBaseUrl() + url;
        return url;
    },
    image: function (html) {
        var tags = html.match(/<img\b[^>]*>/gi) || [];
        for (var i = 0; i < tags.length; i++) {
            var src = this.attr(tags[i], "data-src") || this.attr(tags[i], "data-lazy-src") || this.attr(tags[i], "src");
            if (src && src.indexOf("data:") !== 0) return this.absolute(src);
        }
        var bg = html.match(/(?:data-bg=["']|url\(["']?)([^"')]+\.(?:jpe?g|png|webp)[^"')]*)/i);
        return bg ? this.absolute(bg[1]) : "";
    }
};
}


// Đường dẫn 1 cấp nhưng không phải phim
function getNotMovie() {
    return {
    "lich-chieu": 1, "hoan-thanh": 1, "lich-su": 1, "the-loai": 1, "country": 1, "moi-cap-nhat": 1, "top-xem-nhieu": 1,
    "bookmark": 1, "category": 1, "page": 1, "tag": 1, "wp-content": 1, "wp-admin": 1,
    "lien-he": 1, "vong-quay-may-man": 1, "diem-danh-hang-ngay": 1, "doi-he-thong-tu-luyen": 1, "gioi-thieu": 1, "dieu-khoan": 1, "chinh-sach-bao-mat": 1
};
}


function movieSlug(href) {
    var m = href.match(/^(?:(?:https?:)?\/\/(?:www\.)?hhpanda\.st)?\/([a-z0-9-]+)\/?$/i);
    return m && !getNotMovie()[m[1]] ? m[1] : "";
}

// 10 phim trong khối "Đang thịnh hành", đúng thứ hạng
function parseTrending(html) {
    var items = [], seen = {}, m;
    var regex = /(<a\b[^>]*\bhalim-trending-link\b[^>]*>)([\s\S]*?)<\/a>/gi;
    while ((m = regex.exec(html)) !== null && items.length < 10) {
        var slug = movieSlug(getUtils().attr(m[1], "href"));
        var title = getUtils().cleanText(getUtils().attr(m[1], "title"));
        if (!slug || !title || seen[slug]) continue;
        seen[slug] = true;
        var poster = getUtils().image(m[2]);
        items.push({ id: slug, title: title, posterUrl: poster, backdropUrl: poster, description: "",
            year: 0, quality: "HD", episode_current: "", lang: "Vietsub" });
    }
    return items;
}

function parseListResponse(html, apiUrl) {
    var trending = (apiUrl || "").indexOf("thinh-hanh") !== -1 || html.indexOf("thinh-hanh=1") !== -1;
    if (trending) {
        var top = parseTrending(html);
        // Trang không có khối này thì lấy 10 phim đầu danh sách
        if (!top.length) top = JSON.parse(parseListResponse(html.split("thinh-hanh").join(""))).items.slice(0, 10);
        return JSON.stringify({ items: top, pagination: { currentPage: 1, totalPages: 1, totalItems: top.length, itemsPerPage: 10 } });
    }
    var movies = [];
    var bySlug = {};
    // Bỏ link trong menu (vòng quay, điểm danh...) để không lẫn vào danh sách phim
    html = html.replace(/<li\b[^>]*menu-item[^>]*>\s*<a\b[\s\S]*?<\/a>/gi, "");
    html = html.replace(/<header\b[\s\S]*?<\/header>/gi, ""); // bỏ menu tài khoản
    var linkRegex = /(<a\b[^>]*>)([\s\S]*?)<\/a>/gi;
    var match;
    // Chỉ đọc các thẻ phim của lưới chính, bỏ băng "Đang thịnh hành" và cột bên. Số trang vẫn đọc từ cả trang
    var cards = html.match(/<article\b[^>]*\bgrid-item\b[\s\S]*?<\/article>/gi);
    var source = cards ? cards.join("") : html;

    while ((match = linkRegex.exec(source)) !== null) {
        var tag = match[1];
        var inner = match[2];
        var slug = movieSlug(getUtils().attr(tag, "href"));
        if (!slug) continue;

        var heading = inner.match(/<h[2-4][^>]*>([\s\S]*?)<\/h[2-4]>/i);
        var title = getUtils().cleanText(getUtils().attr(tag, "title") || (heading ? heading[1] : ""));
        var poster = getUtils().image(inner);
        // Bỏ link menu/quảng cáo: phim phải có title hoặc ảnh
        if (!title && !poster) continue;

        var text = getUtils().cleanText(inner);
        var ep = text.match(/Tập\s*\d+(?:\s*\/\s*[\d?]+)?/i);
        var quality = text.match(/\b(4K)\b/i) || text.match(/\b(1080P|FHD|HD)\b/i);

        var item = bySlug[slug];
        if (!item) {
            item = {
                id: slug, title: "", posterUrl: "", backdropUrl: "", description: "",
                year: 0, quality: "HD", episode_current: "", lang: "Vietsub"
            };
            bySlug[slug] = item;
            movies.push(item);
        }
        if (title && !item.title) item.title = title;
        if (poster && !item.posterUrl) item.posterUrl = item.backdropUrl = poster;
        if (ep) item.episode_current = ep[0];
        if (quality) item.quality = quality[1].toUpperCase();
    }

    movies = movies.filter(function (m) { return m.title; });

    var totalPages = 1;
    var pageRegex = /href=["'][^"']*\/page\/(\d+)/gi;
    var p;
    while ((p = pageRegex.exec(html)) !== null) {
        totalPages = Math.max(totalPages, parseInt(p[1], 10));
    }
    var current = html.match(/class=["'][^"']*\bcurrent\b[^"']*["'][^>]*>\s*(\d+)\s*</i);
    var currentPage = current ? parseInt(current[1], 10) : 1;

    return JSON.stringify({
        items: movies,
        pagination: {
            currentPage: currentPage,
            totalPages: Math.max(totalPages, currentPage),
            totalItems: movies.length,
            itemsPerPage: movies.length || 30
        }
    });
}

function parseSearchResponse(html) {
    return parseListResponse(html);
}

function meta(html, name) {
    var tags = html.match(/<meta\b[^>]*>/gi) || [];
    for (var i = 0; i < tags.length; i++) {
        if (getUtils().attr(tags[i], "property") === name || getUtils().attr(tags[i], "name") === name) {
            return getUtils().attr(tags[i], "content");
        }
    }
    return "";
}

// Nguồn phát: type là data-type của nút trên trang xem phim
function getQualities() {
    return [
        { name: "1080P V2", type: "pro" },
        { name: "1080P V1", type: "tiktik" },
        { name: "4K V1", type: "vip4k" },
        { name: "4K V2", type: "vip4kv2" }
    ];
}

// Các nút chọn server trên trang xem phim (data-type). Server đầu là mặc định.
function parseServers(html) {
    var langs = { "1": "Việt Sub", "2": "Thuyết Minh" };
    var groups = {};
    var seen = {};
    var regex = /<a\b[^>]*href=["'][^"']*\/watch-[^"'\/]+\/tap-[^"'\/]+?-sv\d+\.html["'][^>]*>/gi;
    var m;

    while ((m = regex.exec(html)) !== null) {
        var tag = m[0];
        var url = getUtils().absolute(getUtils().attr(tag, "href"));
        if (seen[url]) continue;
        seen[url] = true;

        var parts = url.match(/\/tap-([^\/]+?)-sv(\d+)\.html/);
        var sv = parts[2];
        if (!groups[sv]) groups[sv] = [];
        groups[sv].push({
            url: url,
            name: "Tập " + parts[1].replace(/-/g, " "),
            order: parseFloat(parts[1]) || 0
        });
    }

    var servers = [];
    getQualities().forEach(function (q) {
        Object.keys(groups).sort().forEach(function (sv) {
            var list = groups[sv].sort(function (a, b) { return a.order - b.order; });
            servers.push({
                name: (langs[sv] || "Server " + sv) + " - " + q.name,
                episodes: list.map(function (e) {
                    return {
                        id: e.url + "|data:server=" + q.type,
                        name: e.name,
                        slug: e.url.replace(/^.*\//, "").replace(/\.html$/, "") + "-" + q.type
                    };
                })
            });
        });
    });
    return servers;
}

function parseMovieDetail(html) {
    try {
        var h1 = html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i);
        var title = getUtils().cleanText(h1 ? h1[1] : meta(html, "og:title"));
        var poster = getUtils().absolute(meta(html, "og:image"));
        var description = getUtils().cleanText(meta(html, "og:description") || meta(html, "description"));

        var categories = [];
        var genreRegex = /<a\b[^>]*rel=["'][^"']*\btag\b[^"']*["'][^>]*>([^<]+)<\/a>/gi;
        var g;
        while ((g = genreRegex.exec(html)) !== null) {
            var name = getUtils().cleanText(g[1]);
            if (categories.indexOf(name) === -1) categories.push(name);
        }

        var year = html.match(/release\/(\d{4})/i);
        var rating = html.match(/data-rating=["'](\d+(?:\.\d+)?)/i) || html.match(/(\d(?:\.\d)?)\s*\/\s*5\b/);

        return JSON.stringify({
            id: "",
            title: title,
            posterUrl: poster,
            backdropUrl: poster,
            description: description,
            servers: parseServers(html),
            quality: "HD",
            lang: "Vietsub",
            year: year ? parseInt(year[1], 10) : 0,
            rating: rating ? parseFloat(rating[1]) : 0,
            casts: "",
            director: "",
            category: categories.join(", "),
            status: "",
            duration: ""
        });
    } catch (e) {
        return "null";
    }
}

// =============================================================================
// TRÌNH PHÁT: mở trang tập phim trong WebView, chỉ hiện khung JWPlayer / iframe
// =============================================================================

// Chạy bên trong WebView (không phải QuickJS). __SERVER__ được thay bằng tên nguồn.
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
            '.jwplayer video{width:100%!important;height:100%!important;top:0!important;left:0!important;' +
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

        // Bỏ qua cú bấm tự động: do script tạo ra, hoặc lặp đúng một điểm ảnh từ lần thứ 3
        var spots = [], robot = false, warned = false;
        ['pointerdown', 'pointerup', 'touchstart', 'touchend', 'mousedown', 'mouseup', 'click', 'dblclick'].forEach(function (name) {
            window.addEventListener(name, function (e) {
                if (name === 'pointerdown') {
                    var spot = Math.round(e.clientX) + ',' + Math.round(e.clientY), now = Date.now();
                    spots = spots.filter(function (s) { return now - s.at < 30000; }).slice(-2);
                    robot = spots.length === 2 && spots[0].spot === spot && spots[1].spot === spot;
                    spots.push({ spot: spot, at: now });
                }
                if (e.isTrusted && (!robot || !navigator.maxTouchPoints)) return;
                e.stopImmediatePropagation();
                e.preventDefault();
                if (!warned && window.SnifferBridge) {
                    warned = true;
                    window.SnifferBridge.log('[HH3D] bỏ qua cú bấm tự động');
                }
            }, { capture: true, passive: false });
        });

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
        var words = function (t) {
            return svg('<rect x="2" y="5" width="20" height="14" rx="2"/><text x="12" y="15.5" fill="#fff" stroke="none" font-size="9" font-weight="bold" font-family="sans-serif" text-anchor="middle">' + t + '</text>');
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
        function jw(name) {
            try { var p = window.jwplayer && window.jwplayer(); return p && p[name] ? p : null; } catch (e) { return null; }
        }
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
        function otherAudio() {
            var other = eps.filter(function (e) { return cur && e.ep === cur.ep && e.sv !== cur.sv; })[0];
            if (!other) return note('Tập này không có bản tiếng khác');
            note(other.sv === '2' ? 'Chuyển sang Thuyết Minh…' : 'Chuyển sang Việt Sub…');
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
        function captions() {
            var p = jw('getCaptionsList');
            var all = p ? p.getCaptionsList() : [];
            if (!all || all.length < 2) return note('Không có phụ đề rời');
            var i = (p.getCurrentCaptions() + 1) % all.length;
            p.setCurrentCaptions(i);
            note('Phụ đề: ' + all[i].label);
        }
        function quality() {
            var p = jw('getQualityLevels');
            var all = p ? p.getQualityLevels() : [];
            if (!all || all.length < 2) return note('Chỉ có một chất lượng');
            var i = (p.getCurrentQuality() + 1) % all.length;
            p.setCurrentQuality(i);
            note('Chất lượng: ' + all[i].label);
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
                ['cc', words('CC'), captions],
                ['audio', svg('<rect x="6" y="3" width="12" height="18" rx="2"/><circle cx="12" cy="14" r="3.5"/><circle cx="12" cy="7" r="1"/>'), otherAudio],
                ['hd', words('HD'), quality],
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
    // Bị chèn quá sớm thì chờ trang có nội dung, nếu không script chết giữa chừng và không chạy lại
    if (!document.documentElement) {
        new MutationObserver(function (changes, watcher) {
            if (!document.documentElement) return;
            watcher.disconnect();
            boot();
        }).observe(document, { childList: true });
        return;
    }
    // Che trang web ngay khi có thể, không đợi nội dung tải xong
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

    var SERVER = __SERVER__;
    var BOX = '#ajax-player, #halim-player-wrapper';

    // Chặn popup quảng cáo
    window.open = function () { return null; };

    function log(msg) {
        if (window.SnifferBridge && window.SnifferBridge.log) window.SnifferBridge.log('[HH3D] ' + msg);
    }
    function toast(msg) {
        log(msg);
        if (window.SnifferBridge && window.SnifferBridge.toast) window.SnifferBridge.toast(msg, 6000);
    }

    // Màn che trong lúc trình phát tự nạp lại. Không chặn chạm, tự gỡ khi video chạy
    var cover = document.getElementById('hh3d-cover'), coverTimer = null;

    function uncover() {
        clearTimeout(coverTimer);
        if (cover.parentNode) cover.parentNode.removeChild(cover);
    }
    // Phòng khi không nhận được tín hiệu (video chờ bấm phát, hoặc lỗi): gỡ sau một lúc khung không nạp lại
    function uncoverAfter(ms) {
        clearTimeout(coverTimer);
        coverTimer = setTimeout(uncover, ms);
    }
    uncoverAfter(30000);

    var mine = null, loads = 0, messages = [], blocked = 0;
    var clicked = false, old = null, ticks = 0;

    // Ghi lại tin nhắn khung phát gửi lên, chặn "player_error" nếu kịp đăng ký trước web
    window.addEventListener('message', function (e) {
        if (typeof e.data !== 'string') return;
        if (e.data === 'hh3d:play') { e.stopImmediatePropagation(); uncover(); return; }
        if (messages.length < 5 && messages.indexOf(e.data) === -1) messages.push(e.data.slice(0, 30));
        if (e.data === 'player_error' || e.data === 'player_error_t') e.stopImmediatePropagation();
    }, true);

    function playerFrame(doc) {
        var frames = (doc || document).querySelectorAll('#ajax-player iframe, #halim-player-wrapper iframe');
        for (var i = 0; i < frames.length; i++) {
            var s = frames[i].getAttribute('src') || '';
            if (s.indexOf('http') === 0 || s.indexOf('//') === 0) return frames[i];
        }
        return null;
    }

    // Dựng khung riêng nằm ngoài vùng web điều khiển, rồi gỡ vùng cũ để web không còn chỗ nạp lại
    function takeOver(frame) {
        mine = document.createElement('iframe');
        mine.id = 'hh3d-frame';
        mine.setAttribute('referrerpolicy', frame.getAttribute('referrerpolicy') || 'unsafe-url');
        mine.setAttribute('allow', 'autoplay; encrypted-media; fullscreen');
        mine.setAttribute('scrolling', 'no');
        mine.addEventListener('load', function () { loads++; if (cover.parentNode) uncoverAfter(8000); inject();
            // Đưa tiêu điểm remote vào khung nếu không có script điều khiển trong đó
            setTimeout(function () { if (!seen.frame) focusFrame(); }, 4000);
        });
        mine.src = frame.getAttribute('src');

        var style = document.createElement('style');
        style.textContent =
            'html,body{margin:0!important;padding:0!important;overflow:hidden!important;background:#000!important}' +
            'body{display:none!important}' +
            '#hh3d-frame{display:block!important;visibility:visible!important;position:fixed!important;top:0!important;left:0!important;' +
            'width:100%!important;height:100%!important;border:0!important;z-index:2147483000!important;background:#000!important}';
        document.head.appendChild(style);

        // Không cho phóng to / xê dịch trang
        var view = document.querySelector('meta[name="viewport"]') || document.head.appendChild(document.createElement('meta'));
        view.name = 'viewport';
        view.content = 'width=device-width,initial-scale=1,minimum-scale=1,maximum-scale=1,user-scalable=no';

        removeBoxes();
        document.documentElement.appendChild(mine);
        log('Đã tách trình phát: ' + mine.src);

        setInterval(removeBoxes, 500);
        window.addEventListener('resize', balance);
        document.addEventListener('fullscreenchange', balance);
        setInterval(balance, 500);
        balance();
        setTimeout(report, 25000);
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

    // Sau 25 giây mà thanh điều khiển chưa hiện thì nói rõ đang kẹt ở đâu
    var seen = {};
    window.addEventListener('message', function (e) {
        if (typeof e.data === 'string' && e.data.indexOf('hh3d:diag ') === 0) seen[e.data.slice(10)] = true;
    });
    function report() {
        if (seen.bar) return;
        var host = '';
        try { host = new URL(mine.src, location.href).hostname; } catch (e) {}
        focusFrame();
        toast(!seen.frame ? 'TV dùng nút sẵn có của ' + host + ': bấm OK hoặc mũi tên trên remote'
            : !seen.video ? 'Lỗi 2: script đã chạy nhưng chưa thấy video phát (' + host + ')'
            : 'Lỗi 3: video đang phát nhưng chưa dựng được thanh điều khiển');
    }

    // Khung phát luôn phủ hết vùng web
    function balance() {
        window.scrollTo(0, 0);
        mine.style.setProperty('height', '100%', 'important');
    }

    function episode(url) {
        var name = url.split('?')[0].split('#')[0].split('/').pop();
        if (name.indexOf('tap-') !== 0 || name.slice(-5) !== '.html') return null;
        var body = name.slice(4, -5), i = body.lastIndexOf('-sv');
        if (i < 1) return null;
        var ep = body.slice(0, i);
        return { url: url, ep: ep, sv: body.slice(i + 3), order: parseFloat(ep) || 0 };
    }

    var episodes = [], known = {}, current = BAKED.cur, asked = false, switching = null;

    function addEpisodes(list) {
        list.forEach(function (x) {
            if (x && x.url.indexOf('/watch-') !== -1 && !known[x.url]) { known[x.url] = true; episodes.push(x); }
        });
        episodes.sort(function (a, b) { return a.order - b.order; });
    }
    function collect(doc) {
        addEpisodes(Array.prototype.map.call(doc.querySelectorAll('a[href]'), function (a) {
            return episode(new URL(a.getAttribute('href'), location.href).href);
        }));
    }
    addEpisodes(BAKED.eps);

    function sendList(target) {
        collect(document);
        current = episode(location.href) || current;
        var reply = function () { target.postMessage('hh3d:list ' + JSON.stringify({ eps: episodes, cur: current }), '*'); };
        reply();
        // Trang tập không có danh sách thì đọc ở trang phim
        var same = episodes.filter(function (x) { return current && x.sv === current.sv; });
        var parts = location.pathname.split('/');
        if (asked || same.length > 1 || parts.length < 2 || parts[1].indexOf('watch-') !== 0) return;
        asked = true;
        fetch('/' + parts[1].slice(6), { credentials: 'include' }).then(function (r) { return r.text(); }).then(function (html) {
            collect(new DOMParser().parseFromString(html, 'text/html'));
            reply();
        }).catch(function (e) { log('Không đọc được trang phim: ' + e.message); });
    }

    // Tải trang tập mới trong khung ẩn, lấy địa chỉ trình phát rồi gắn vào khung đang xem
    function switchTo(url) {
        if (!mine || switching) return;
        var hidden = switching = document.createElement('iframe');
        hidden.style.cssText = 'position:fixed;left:0;top:0;width:640px;height:360px;opacity:0;pointer-events:none;z-index:-1';
        document.documentElement.appendChild(hidden);
        hidden.src = url;
        document.documentElement.appendChild(cover);
        uncoverAfter(30000);

        var count = 0, pressed = false, before = null;
        var wait = setInterval(function () {
            var doc = null, frame = null;
            try { doc = hidden.contentDocument; } catch (e) {}
            if (doc) frame = playerFrame(doc);
            count++;
            if (SERVER && !pressed && doc) {
                var b = doc.querySelector('.get-eps[data-type="' + SERVER + '"]');
                if (b && (frame || count > 10)) { pressed = true; before = frame; count = 0; b.click(); return; }
            }
            var ready = frame && (!SERVER || (pressed && (frame !== before || count > 16)) || count > 30);
            if (!ready && count < 60) return;
            clearInterval(wait);
            switching = null;
            if (ready) {
                mine.src = frame.getAttribute('src');
                tries = {};
                current = episode(url) || current;
                try { history.replaceState(null, '', url); } catch (e) {}
            } else {
                uncover();
                toast('Không tải được tập mới');
            }
            hidden.remove();
        }, 300);
    }

    // Vị trí xem dở, chung cho mọi server của cùng một tập
    var STORE = 'hh3dResume', tries = {};
    function posKey() {
        var path = new URL(current ? current.url : location.href, location.href).pathname;
        var i = path.lastIndexOf('-sv');
        return i > 0 ? path.slice(0, i) : path;
    }
    function positions() {
        try { return JSON.parse(localStorage.getItem(STORE)) || {}; } catch (e) { return {}; }
    }
    function savePosition(t, duration) {
        var all = positions(), key = posKey();
        delete all[key];
        // Xem gần hết thì lần sau phát lại từ đầu
        if (t < duration * 0.95) all[key] = t;
        var keys = Object.keys(all);
        if (keys.length > 200) delete all[keys[0]];
        try { localStorage.setItem(STORE, JSON.stringify(all)); } catch (e) { log('Không lưu được vị trí: ' + e.message); }
    }

    // Mốc intro/outro dùng chung cho mọi tập của một phim
    function movieKey() {
        return new URL(current ? current.url : location.href, location.href).pathname.split('/')[1] || '';
    }
    function skips() {
        try { return JSON.parse(localStorage.getItem('hh3dSkip')) || {}; } catch (e) { return {}; }
    }
    function savePin(kind, value) {
        var all = skips(), key = movieKey();
        all[key] = all[key] || {};
        all[key][kind] = value;
        try { localStorage.setItem('hh3dSkip', JSON.stringify(all)); } catch (e) { log('Không lưu được mốc: ' + e.message); }
    }

    window.addEventListener('message', function (e) {
        if (typeof e.data !== 'string' || !e.source) return;
        var words = e.data.split(' ');
        if (words[0] === 'hh3d:hello') e.source.postMessage('hh3d:ok', '*');
        if (words[0] === 'hh3d:at?') e.source.postMessage('hh3d:at ' + (positions()[posKey()] || 0) + ' ' + ((tries[posKey()] || 0) < 1 ? 1 : 0) +
            ' ' + ((skips()[movieKey()] || {}).intro || 0) + ' ' + ((skips()[movieKey()] || {}).outro || 0), '*');
        if (words[0] === 'hh3d:pin' && (words[1] === 'intro' || words[1] === 'outro')) savePin(words[1], Number(words[2]) || 0);
        if (words[0] === 'hh3d:tried') tries[posKey()] = (tries[posKey()] || 0) + 1;
        if (words[0] === 'hh3d:save' && !switching) savePosition(Number(words[1]), Number(words[2]));
        if (e.data === 'hh3d:eps?') sendList(e.source);
        else if (e.data.indexOf('hh3d:go ') === 0 && known[e.data.slice(8)]) switchTo(e.data.slice(8));
    });

    function removeBoxes() {
        var boxes = document.querySelectorAll(BOX);
        for (var i = 0; i < boxes.length; i++) {
            if (boxes[i].parentNode) { boxes[i].parentNode.removeChild(boxes[i]); blocked++; }
        }
    }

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
        if (!document.body) return;
        ticks++;
        var frame = playerFrame();

        // Nguồn khác mặc định: bấm nút server một lần rồi chờ khung mới
        if (SERVER && !clicked) {
            var button = document.querySelector('.get-eps[data-type="' + SERVER + '"]');
            if (button && (frame || ticks > 10)) {
                clicked = true;
                old = frame;
                ticks = 0;
                button.click();
                return;
            }
            if (ticks < 30) return;
        }

        // Quá 5s mà web không đổi khung thì dùng khung đang có
        if (frame && (frame !== old || ticks > 16)) {
            clearInterval(timer);
            takeOver(frame);
        } else if (ticks >= 100) {
            clearInterval(timer);
            uncover();
            toast('Không tìm thấy trình phát');
        }
    }, 300);
})();`;

function getServerName(apiUrl, datasend) {
    var data = datasend || apiUrl || "";
    var m = data.match(/server=([a-z0-9_]+)/i);
    return m ? m[1] : "pro";
}

function episodeInfo(url) {
    var m = (url || "").match(/\/tap-([^\/?#]+?)-sv(\d+)\.html/);
    return m ? { url: url, ep: m[1], sv: m[2], order: parseFloat(m[1]) || 0 } : null;
}

// Danh sách tập gắn sẵn vào script của WebView (mọi server tiếng)
function episodeData(html, pageUrl) {
    var list = [], seen = {};
    var regex = /href=["']([^"']*\/watch-[^"'\/]+\/tap-[^"'\/]+?-sv\d+\.html)["']/gi;
    var m;
    while ((m = regex.exec(html || "")) !== null) {
        var url = getUtils().absolute(m[1]);
        if (!seen[url]) { seen[url] = true; list.push(episodeInfo(url)); }
    }
    list.sort(function (a, b) { return a.order - b.order; });
    return { eps: list, cur: episodeInfo(pageUrl) };
}

// Kết quả cho trình phát WebView (manifest playerType = "embed")
function webPlayer(url, referer, server, data) {
    return JSON.stringify({
        url: url,
        headers: {
            "Referer": referer,
            "Block-Ads": "false",
            "Block-Redirects": "true",
            "Block-Sniffer": "true",
            "Custom-Js": PLAYER_JS.replace("__SERVER__", JSON.stringify(server))
                .replace("__EPS__", function () { return JSON.stringify(data); })
        },
        subtitles: []
    });
}


// Trình phát chỉ chạy khi nằm trong iframe, nên luôn mở trang xem phim
// để web tự nhúng iframe, Custom-Js chỉ phóng khung đó lên toàn màn hình
function parseDetailResponse(html, apiUrl, datasend) {
    var pageUrl = (apiUrl || "").split("|")[0].split("#")[0];
    if (pageUrl.indexOf("http") !== 0) pageUrl = getBaseUrl() + "/" + pageUrl.replace(/^\//, "");
    var type = getServerName(apiUrl, datasend);
    console.log("Mở trang:", pageUrl, "nguồn:", type);
    // "pro" là nguồn web tự nạp sẵn, không cần bấm lại
    return webPlayer(pageUrl, getBaseUrl() + "/", type === "pro" ? "" : type, episodeData(html, pageUrl));
}

function parseCategoriesResponse(html) {
    var categories = [];
    var seen = {};
    var regex = /<a\b[^>]*href=["'](?:https?:\/\/(?:www\.)?hhpanda\.st)?\/(the-loai\/[a-z0-9-]+)\/?["'][^>]*>([\s\S]*?)<\/a>/gi;
    var m;

    while ((m = regex.exec(html)) !== null) {
        var name = getUtils().cleanText(m[2]);
        if (name && !seen[m[1]]) {
            seen[m[1]] = true;
            categories.push({ name: name, slug: m[1] });
        }
    }
    return JSON.stringify(categories);
}

function parseCountriesResponse(html) { return "[]"; }
function parseYearsResponse(html) { return "[]"; }
