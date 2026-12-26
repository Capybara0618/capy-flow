package cn.capyflow.studio;

import java.util.List;
import java.util.UUID;
import org.commonmark.parser.Parser;
import org.commonmark.renderer.text.TextContentRenderer;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/public")
class SearchApi implements ApplicationRunner {
    private final JdbcTemplate db;
    private static final Parser MARKDOWN = Parser.builder().build();
    private static final TextContentRenderer TEXT = TextContentRenderer.builder().build();
    private static final String CURRENT = """
        FROM article_search i JOIN public_articles p USING(slug)
        JOIN articles a ON a.slug=i.slug AND a.live_no=i.revision
        """;

    SearchApi(JdbcTemplate db) { this.db = db; }

    record Hit(String id, String title, String detail, String label) {}
    private record Document(String slug, int revision, String plain, String searchable) {}

    // Backfill once at startup. Subsequent reads only process newly published
    // revisions, in small batches. A racing withdrawal cannot reinsert a row.
    @Override public void run(ApplicationArguments args) { refresh(); }

    private void refresh() {
        while (true) {
            var batch = db.query("""
                SELECT i.slug,i.revision,p.title,p.category,p.excerpt,p.body,p.tags
                """ + CURRENT + " WHERE i.plain IS NULL ORDER BY i.slug LIMIT 8", (r,n) -> {
                String body = TEXT.render(MARKDOWN.parse(r.getString("body"))).replaceAll("\\s+", " ").strip();
                String plain = String.join(" ",r.getString("excerpt"),body,r.getString("tags")).strip();
                return new Document(r.getString("slug"),r.getInt("revision"),plain,
                    String.join(" ",r.getString("title"),PublicApi.CATEGORIES.get(r.getString("category")),plain));
            });
            for (var item : batch) {
                db.update("""
                    UPDATE article_search SET plain=?,terms=discovery_terms(?)
                    WHERE slug=? AND revision=? AND plain IS NULL
                    """, item.plain(),item.searchable(),item.slug(),item.revision());
            }
            if (batch.size()<8) return;
        }
    }

    // Compatibility with existing feed consumers. Interactive search never
    // downloads this unabridged version.
    @GetMapping("/search")
    public List<SearchItem> all() {
        refresh();
        return db.query("SELECT i.slug,p.title,p.category,p.first_published_at,p.excerpt,i.plain " + CURRENT
            + " WHERE i.plain IS NOT NULL ORDER BY p.first_published_at DESC,i.slug DESC", (r,n) -> {
            var s = PublicApi.map(r,n);
            return new SearchItem(s.slug(),s.title(),s.category(),s.date(),s.excerpt(),r.getString("plain"));
        });
    }

    private static String query(String q) {
        if (q.isBlank() || q.length()>64 || q.chars().anyMatch(Character::isISOControl))
            throw Problem.invalid("请输入 1 至 64 个字符");
        return q.strip();
    }

    @GetMapping("/lookup/articles")
    @Transactional(timeout = 4)
    public List<Hit> articles(@RequestParam String q) {
        String term = query(q);
        refresh();
        return db.query("""
            WITH candidates AS (
                SELECT i.slug,p.title,i.plain,p.first_published_at,
                    CASE p.category WHEN 'tech' THEN '技术学习' WHEN 'project' THEN '项目记录'
                         WHEN 'essay' THEN '生活随笔' WHEN 'review' THEN '乐评豚' END AS label
            """ + CURRENT + """
                WHERE i.terms @> discovery_terms(?)
            ), hits AS (
                SELECT *,strpos(lower(title),lower(?)) AS heading,
                    strpos(lower(plain),lower(?)) AS pos FROM candidates
            )
            SELECT slug,title,label,
                (CASE WHEN pos>15 THEN '…' ELSE '' END) ||
                substr(plain,greatest(1,pos-14),96) ||
                (CASE WHEN length(plain)>=greatest(1,pos-14)+96 THEN '…' ELSE '' END) AS snippet
            FROM hits WHERE heading>0 OR pos>0 OR strpos(label,?)>0
            ORDER BY (heading>0) DESC,(pos>0) DESC,first_published_at DESC,slug DESC LIMIT 12
            """, (r,n) -> new Hit(r.getString("slug"),r.getString("title"),r.getString("snippet"),
                r.getString("label")),term,term,term,term);
    }

    @GetMapping("/lookup/moments")
    @Transactional(readOnly = true, timeout = 2)
    public List<Hit> moments(@RequestParam String q) {
        String term = query(q);
        return db.query("""
            WITH candidates AS (
                SELECT id,published_at,coalesce(nullif(body,''),'图文碎片') AS title
                FROM moments WHERE published_at IS NOT NULL AND search_terms @> discovery_terms(?)
            )
            SELECT id,substr(title,greatest(1,strpos(lower(title),lower(?))-14),96) AS snippet,
                (published_at AT TIME ZONE 'Asia/Shanghai')::date AS day
            FROM candidates WHERE strpos(lower('碎片 ' || title),lower(?))>0
            ORDER BY published_at DESC,id LIMIT 12
            """, (r,n) -> new Hit(r.getString("id"),r.getString("snippet"),r.getString("day"),"碎片"),
                term,term,term);
    }

    @GetMapping("/lookup/tracks")
    @Transactional(readOnly = true, timeout = 2)
    public List<Hit> tracks(@RequestParam String q) {
        String term = query(q);
        return db.query("""
            SELECT id,title,artist FROM listening_tracks
            WHERE NOT removed AND search_terms @> discovery_terms(?)
              AND strpos(lower('听歌房 ' || title || ' ' || artist),lower(?))>0
            ORDER BY edited_at DESC,id DESC LIMIT 12
            """, (r,n) -> new Hit(r.getString("id"),r.getString("title"),r.getString("artist"),"听歌房"),
                term,term);
    }

    @GetMapping("/lookup/random")
    public List<String> random() {
        // Public slugs have a random UUID suffix. Seek forward and wrap once.
        return db.queryForList("""
            (SELECT slug FROM public_articles WHERE slug>=? ORDER BY slug LIMIT 1)
            UNION ALL (SELECT slug FROM public_articles ORDER BY slug LIMIT 1) LIMIT 1
            """, String.class,"p-"+UUID.randomUUID());
    }
}
