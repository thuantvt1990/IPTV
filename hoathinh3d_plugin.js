// Plugin danh mục HoatHinh3D: danh sách, tìm kiếm, thông tin phim.
// Không trích xuất link video.
var BASE = "https://hoathinh3d.ee";

var CATEGORIES = [
    ['tu-tien', 'Tu Tiên'], ['tien-hiep', 'Tiên Hiệp'], ['huyen-huyen', 'Huyền Huyễn'],
    ['do-thi', 'Đô Thị'], ['trung-sinh', 'Trùng Sinh'], ['hai-huoc', 'Hài Hước'],
    ['kiem-hiep', 'Kiếm Hiệp'], ['co-trang', 'Cổ Trang'], ['xuyen-khong', 'Xuyên Không']
];
var PAGES = ['moi-cap-nhat', 'top-xem-nhieu', 'hoan-thanh'];
// Đường dẫn một cấp nhưng không phải phim
var NOT_MOVIE = PAGES.concat(['lich-su', 'bookmark', 'lich-chieu', 'dang-ky',
    'vong-quay-may-man', 'diem-danh-hang-ngay', 'doi-he-thong-tu-luyen',
    'cai-dat-phap-bao', 'bi-canh', 'khung-avatar', 'bach-bao-cac', 'phap-tuong']);

function getManifest() {
    return JSON.stringify({
        id: "hoathinh3d", name: "HoatHinh3D", version: "1.0.0", baseUrl: BASE,
        iconUrl: BASE + "/wp-content/uploads/2025/02/cropped-favicon_hh-400x400.png",
        isEnabled: true, type: "MOVIE"
    });
}

function getHomeSections() {
    return JSON.stringify([
        { slug: 'moi-cap-nhat', title: 'Mới Cập Nhật', type: 'Grid', path: '' },
        { slug: 'top-xem-nhieu', title: 'Xem Nhiều', type: 'Horizontal', path: '' },
        { slug: 'hoan-thanh', title: 'Hoàn Thành', type: 'Horizontal', path: '' }
    ]);
}

function getPrimaryCategories() {
    return JSON.stringify(CATEGORIES.map(function (c) { return { slug: c[0], name: c[1] }; }));
}

function getFilterConfig() { return JSON.stringify({ sort: [] }); }

function pageSuffix(filtersJson) {
    var page = 1;
    try { page = JSON.parse(filtersJson || "{}").page || 1; } catch (e) {}
    return page > 1 ? "/page/" + page : "";
}

function getUrlList(slug, filtersJson) {
    var filters = {};
    try { filters = JSON.parse(filtersJson || "{}"); } catch (e) {}
    var cat = filters.category || (PAGES.indexOf(slug) < 0 ? slug : "");
    var path = cat ? "/category/" + cat : "/" + slug;
    return BASE + path + pageSuffix(filtersJson);
}

function getUrlSearch(keyword, filtersJson) {
    return BASE + pageSuffix(filtersJson) + "/?s=" + encodeURIComponent(keyword);
}

function getUrlDetail(slug) { return BASE + "/" + slug; }
function getUrlCategories() { return BASE; }
function getUrlCountries() { return ""; }
function getUrlYears() { return ""; }

function decode(s) {
    return (s || "")
        .replace(/&#(\d+);/g, function (m, n) { return String.fromCharCode(+n); })
        .replace(/&quot;/g, '"').replace(/&amp;/g, '&')
        .replace(/&lt;/g, '<').replace(/&gt;/g, '>').trim();
}

function attr(tag, name) {
    var m = tag.match(new RegExp('\\s' + name + '\\s*=\\s*(["\'])([\\s\\S]*?)\\1', 'i'));
    return m ? decode(m[2]) : "";
}

function imageOf(html) {
    var img = (html.match(/<img\b[^>]*>/i) || [""])[0];
    var src = attr(img, 'data-src') || attr(img, 'data-lazy-src') || attr(img, 'src');
    return src.indexOf("data:") === 0 ? "" : src;
}

function parseListResponse(html) {
    var items = [], seen = {}, m, max = 1;
    var re = /<a\b[^>]*>[\s\S]*?<\/a>/gi;
    while ((m = re.exec(html)) !== null) {
        var block = m[0];
        var open = block.slice(0, block.indexOf('>') + 1);
        var link = attr(open, 'href').match(/^https:\/\/hoathinh3d\.ee\/([a-z0-9-]+)\/?$/);
        var title = attr(open, 'title');
        var poster = imageOf(block);
        // Chỉ nhận thẻ có ảnh: loại menu và link quảng cáo
        if (!link || !title || !poster || NOT_MOVIE.indexOf(link[1]) >= 0 || seen[link[1]]) continue;
        seen[link[1]] = true;
        var text = block.replace(/<[^>]*>/g, " ");
        var ep = text.match(/Tập\s*[\d+]+(\s*\/\s*\d+)?/);
        items.push({
            id: link[1], title: title, posterUrl: poster, backdropUrl: poster, year: 0,
            quality: /4K/.test(text) ? "4K" : "",
            episode_current: ep ? ep[0] : "", lang: ""
        });
    }
    var pr = /\/page\/(\d+)/g;
    while ((m = pr.exec(html)) !== null) max = Math.max(max, +m[1]);
    return JSON.stringify({
        items: items,
        pagination: { currentPage: 1, totalPages: max,
            totalItems: items.length * max, itemsPerPage: items.length || 24 }
    });
}

function parseSearchResponse(html) { return parseListResponse(html); }

function meta(html, prop) {
    var tags = html.match(/<meta\b[^>]*>/gi) || [];
    for (var i = 0; i < tags.length; i++) {
        if (attr(tags[i], 'property') === prop) return attr(tags[i], 'content');
    }
    return "";
}

function parseMovieDetail(html) {
    var url = meta(html, 'og:url');
    if (!url) return "null";
    var title = meta(html, 'og:title').split(/\s+[-|]\s+/)[0];
    var image = meta(html, 'og:image');
    return JSON.stringify({
        id: url.replace(/\/+$/, "").split("/").pop(),
        title: title, originName: "", posterUrl: image, backdropUrl: image,
        description: meta(html, 'og:description'), year: 0, rating: 0, quality: "",
        servers: [], episode_current: "", lang: "", category: "",
        country: "Trung Quốc", director: "", casts: "",
        tmdbId: "", tmdbSeason: 0, tmdbType: ""
    });
}

function parseDetailResponse() {
    return JSON.stringify({ url: "", headers: {}, subtitles: [] });
}

function parseCategoriesResponse() {
    return JSON.stringify(CATEGORIES.map(function (c) { return { slug: c[0], name: c[1] }; }));
}
function parseCountriesResponse() { return "[]"; }
function parseYearsResponse() { return "[]"; }
