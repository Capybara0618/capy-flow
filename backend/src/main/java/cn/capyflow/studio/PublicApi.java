package cn.capyflow.studio;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Map;
import org.springframework.core.env.Environment;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.util.HtmlUtils;

@RestController
@RequestMapping("/api/public")
class PublicApi {
    private static final ZoneId ZONE = ZoneId.of("Asia/Shanghai");
    private static final String SUMMARY = "SELECT slug,title,category,first_published_at,excerpt FROM public_articles ";
    private static final String ORDER = " ORDER BY first_published_at DESC, slug DESC";
    static final Map<String, String> CATEGORIES = Map.of(
        "tech","技术学习", "project","项目记录", "essay","生活随笔", "review","乐评豚");
    private final String origin;
    private final JdbcTemplate db;

    PublicApi(JdbcTemplate db, Environment env) {
        this.db = db;
        this.origin = env.getRequiredProperty("CAPY_ORIGIN");
    }

    static Summary map(ResultSet rs, int n) throws SQLException {
        var date = ArticleStore.instant(rs, "first_published_at").atZone(ZONE).toLocalDate();
        return new Summary(rs.getString("slug"), rs.getString("title"), rs.getString("category"),
            date.toString(), rs.getString("excerpt"));
    }

    @GetMapping("/articles")
    List<Summary> list() { return db.query(SUMMARY + ORDER, PublicApi::map); }

    @GetMapping("/pick")
    List<Summary> pick() { return db.query(SUMMARY + "WHERE pinned", PublicApi::map); }

    @GetMapping("/articles/{slug}")
    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    public PublicStory story(@PathVariable String slug) {
        var story = db.query("SELECT * FROM public_articles WHERE slug=?",
            (r, n) -> new PublicStory(map(r, n), r.getString("body"), r.getString("tags"), null, null), slug)
            .stream().findFirst().orElseThrow(Problem::missing);
        return new PublicStory(story.story(), story.body(), story.tags(),
            neighbour(slug, true), neighbour(slug, false));
    }

    private Summary neighbour(String slug, boolean newer) {
        String sql = SUMMARY + "WHERE (first_published_at, slug) " + (newer ? ">" : "<")
            + " (SELECT first_published_at,slug FROM public_articles WHERE slug=?)"
            + (newer ? " ORDER BY first_published_at,slug" : ORDER) + " LIMIT 1";
        return db.query(sql, PublicApi::map, slug).stream().findFirst().orElse(null);
    }

    record SongMoment(String id, String text, java.time.Instant publishedAt) {}

    @GetMapping("/tracks/{id}/moments")
    List<SongMoment> songMoments(@PathVariable String id) {
        return db.query("""
            SELECT m.id, left(m.body, 65) AS excerpt, m.published_at
            FROM moments m JOIN listening_tracks t ON m.song_id=t.id
            WHERE t.id=? AND NOT t.removed AND m.published_at IS NOT NULL
            ORDER BY m.published_at DESC,m.id LIMIT 3
            """, (r,n) -> new SongMoment(r.getString("id"),r.getString("excerpt"),
                ArticleStore.instant(r,"published_at")), id);
    }

    record Home(List<Summary> stories, String pinned, HomeMoment moment, ListeningApi.Track record) {}
    record HomeMoment(String id, String body, List<String> media, String songId, java.time.Instant publishedAt, String altText) {}

    @GetMapping("/home")
    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ, timeout = 2)
    public Home home() {
        // The story list and its pin, cover and paired song share a single publication snapshot.
        var picks = db.query("""
            SELECT slug,title,category,first_published_at,excerpt,pinned FROM public_articles
            ORDER BY pinned DESC, first_published_at DESC, slug DESC LIMIT 3
            """, (r,n) -> Map.entry(map(r,n), r.getBoolean("pinned")));
        var moment = db.query("""
            SELECT p.id, p.body, p.song_id, p.published_at, photo.media_id cover, photo.alt_text
            FROM moments p LEFT JOIN LATERAL (
                SELECT media_id, alt_text FROM moment_media WHERE moment_id=p.id ORDER BY position LIMIT 1
            ) photo ON true
            WHERE home AND published_at IS NOT NULL
            ORDER BY published_at DESC, id LIMIT 1
            """, (r,n) -> new HomeMoment(r.getString("id"),r.getString("body"),
                r.getString("cover")==null ? List.of() : List.of(r.getString("cover")),
                r.getString("song_id"),ArticleStore.instant(r,"published_at"),r.getString("alt_text"))).stream().findFirst().orElse(null);
        String song = moment==null ? null : moment.songId();
        var track = db.query(ListeningApi.PUBLIC_TRACK + """
            AND (local_audio OR id=?)
            ORDER BY (id=?) DESC NULLS LAST, edited_at DESC, id DESC LIMIT 1
            """, ListeningApi.TRACK, song, song).stream().findFirst().orElse(null);
        return new Home(picks.stream().map(Map.Entry::getKey).toList(),
            picks.stream().filter(Map.Entry::getValue).map(e->e.getKey().slug()).findFirst().orElse(null),
            moment, track);
    }

    @GetMapping(value = "/feed", produces = "application/rss+xml;charset=UTF-8")
    String rss() {
        String base = HtmlUtils.htmlEscape(origin + "/writing/");
        var xml = new StringBuilder("<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n<rss version=\"2.0\"><channel>")
            .append("<title>椰猪之家 · 写作</title><link>").append(base)
            .append("</link><language>zh-CN</language><description>黄金椰猪的写作</description>");
        for (String item : db.query(SUMMARY + ORDER + " LIMIT 50", (r,n) -> {
            var s = map(r,n);
            String link = base + s.slug() + "/";
            String date = DateTimeFormatter.RFC_1123_DATE_TIME.format(
                ArticleStore.instant(r, "first_published_at").atZone(ZONE));
            return "<item><title>" + HtmlUtils.htmlEscape(s.title()) + "</title><link>" + link
                + "</link><guid>" + link + "</guid><pubDate>" + date + "</pubDate><category>"
                + CATEGORIES.get(s.category()) + "</category><description>" + HtmlUtils.htmlEscape(s.excerpt())
                + "</description></item>";
        })) xml.append(item);
        return xml.append("</channel></rss>").toString();
    }
}
