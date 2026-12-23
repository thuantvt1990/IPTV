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
        id: "hoathinh3d", name: "HoatHinh3D (Danh mục)", version: "1.1.0",
        description: "Danh sách và thông tin phim, không phát video",
        baseUrl: BASE, referrer: BASE + "/",
        iconUrl: BASE + "/wp-content/uploads/2025/02/cropped-favicon_hh-400x400.png",
        isEnabled: true, isAdult: false, type: "MOVIE",
        layoutType: "VERTICAL", playerType: "exoplayer", debug: true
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
    // "Mới cập nhật" chính là trang chủ, phân trang /page/N
    var path = cat ? "/category/" + cat : (slug === "moi-cap-nhat" ? "" : "/" + slug);
    return BASE + path + pageSuffix(filtersJson);
}

function getUrlSearch(keyword, filtersJson) {
    return BASE + pageSuffix(filtersJson) + "/?s=" + encodeURIComponent(keyword);
}

function getUrlDetail(slug) {
    return slug.indexOf("http") === 0 ? slug : BASE + "/" + slug;
}
function getUrlCategories() { return BASE; }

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

function absolute(url) {
    if (!url) return "";
    if (url.indexOf("//") === 0) return "https:" + url;
    return url.charAt(0) === "/" ? BASE + url : url;
}

function parseListResponse(html, apiUrl) {
    var items = [], bySlug = {}, m, max = 1;
    var re = /<a\b[^>]*>[\s\S]*?<\/a>/gi;
    while ((m = re.exec(html)) !== null) {
        var block = m[0];
        var open = block.slice(0, block.indexOf('>') + 1);
        var link = attr(open, 'href').match(/^(?:https?:\/\/(?:www\.)?hoathinh3d\.[a-z]+)?\/([a-z0-9-]+)\/?$/);
        var title = attr(open, 'title');
        if (!link || !title || NOT_MOVIE.indexOf(link[1]) >= 0) continue;
        var poster = absolute(imageOf(block));
        var text = block.replace(/<[^>]*>/g, " ");
        var ep = text.match(/Tập\s*[\d+]+(\s*\/\s*\d+)?/);
        var item = bySlug[link[1]];
        if (!item) {
            item = bySlug[link[1]] = { id: link[1], title: title, posterUrl: "",
                backdropUrl: "", year: 0, quality: "", episode_current: "", lang: "" };
            items.push(item);
        }
        // Một phim có thể xuất hiện nhiều lần: gộp phần còn thiếu
        if (!item.posterUrl) item.posterUrl = item.backdropUrl = poster;
        if (!item.episode_current && ep) item.episode_current = ep[0];
        if (/4K/.test(text)) item.quality = "4K";
    }
    var pr = /\/page\/(\d+)/g;
    while ((m = pr.exec(html)) !== null) max = Math.max(max, +m[1]);
    var cur = ((apiUrl || "").match(/\/page\/(\d+)/) || [0, 1])[1];
    console.log("URL: " + apiUrl + " | HTML: " + html.length + " | phim: " + items.length);
    return JSON.stringify({
        items: items,
        pagination: { currentPage: +cur, totalPages: max,
            totalItems: items.length * max, itemsPerPage: items.length || 24 }
    });
}

function parseSearchResponse(html, apiUrl) { return parseListResponse(html, apiUrl); }

function meta(html, prop) {
    var tags = html.match(/<meta\b[^>]*>/gi) || [];
    for (var i = 0; i < tags.length; i++) {
        if (attr(tags[i], 'property') === prop) return attr(tags[i], 'content');
    }
    return "";
}

function parseMovieDetail(html, apiUrl) {
    var url = meta(html, 'og:url') || (apiUrl || "").split("|")[0];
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
