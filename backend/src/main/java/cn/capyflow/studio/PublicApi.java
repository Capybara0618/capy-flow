package cn.capyflow.studio;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Map;
import org.commonmark.parser.Parser;
import org.commonmark.renderer.text.TextContentRenderer;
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
    private static final Parser MARKDOWN = Parser.builder().build();
    private static final TextContentRenderer TEXT = TextContentRenderer.builder().build();
    private static final String SUMMARY = "SELECT slug,title,category,first_published_at,excerpt FROM public_articles ";
    private static final String ORDER = " ORDER BY first_published_at DESC, slug DESC";
    private static final Map<String, String> CATEGORIES = Map.of(
        "tech","技术学习", "project","项目记录", "essay","生活随笔", "review","乐评豚");
    private final String origin;
    private final JdbcTemplate db;

    PublicApi(JdbcTemplate db, Environment env) {
        this.db = db;
        this.origin = env.getRequiredProperty("CAPY_ORIGIN");
    }

    private static Summary map(ResultSet rs, int n) throws SQLException {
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

    @GetMapping("/search")
    List<SearchItem> search() {
        return db.query("SELECT * FROM public_articles" + ORDER, (r, n) -> {
            var s = map(r, n);
            String text = TEXT.render(MARKDOWN.parse(r.getString("body"))).replaceAll("\\s+", " ").strip();
            return new SearchItem(s.slug(), s.title(), s.category(), s.date(), s.excerpt(),
                String.join(" ", s.excerpt(), text, r.getString("tags")).strip());
        });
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
