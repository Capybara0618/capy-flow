package cn.capyflow.studio;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
class ArticleStore {
    private static final String SELECT = """
        SELECT a.*, r.title, r.category, r.excerpt, l.title public_title, s.title scheduled_title
          FROM articles a JOIN revisions r ON (a.id, a.draft_no) = (r.article_id, r.number)
          LEFT JOIN revisions l ON (a.id, a.live_no) = (l.article_id, l.number)
          LEFT JOIN revisions s ON (a.id, a.scheduled_no) = (s.article_id, s.number)
        """;

    private final JdbcTemplate db;
    ArticleStore(JdbcTemplate db) { this.db = db; }

    static Instant instant(ResultSet row, String field) throws SQLException {
        var time = row.getTimestamp(field);
        return time == null ? null : time.toInstant();
    }

    private static Entry map(ResultSet row, int index) throws SQLException {
        return new Entry(row.getObject("id", UUID.class), row.getString("slug"), row.getLong("stamp"),
            row.getInt("draft_no"), row.getObject("live_no", Integer.class), row.getObject("scheduled_no", Integer.class),
            instant(row, "publish_at"), row.getBoolean("scheduled_pin"), row.getBoolean("pinned"),
            instant(row, "first_published_at"), instant(row, "modified_at"), instant(row, "trashed_at"),
            row.getString("title"), row.getString("category"), row.getString("excerpt"),
            row.getString("public_title"), row.getString("scheduled_title"));
    }

    List<Entry> all() {
        return db.query(SELECT + " ORDER BY a.modified_at DESC, a.id", ArticleStore::map);
    }

    Entry find(UUID id) {
        return db.query(SELECT + " WHERE a.id=?", ArticleStore::map, id).stream().findFirst().orElse(null);
    }

    Entry require(UUID id) {
        Entry entry = find(id);
        if (entry == null) throw Problem.missing();
        return entry;
    }

    Draft version(UUID id, int number) {
        return db.query("""
            SELECT title, body, category, excerpt, tags FROM revisions WHERE article_id=? AND number=?
            """, (r, n) -> new Draft(r.getString("title"), r.getString("body"), r.getString("category"),
            r.getString("excerpt"), r.getString("tags")), id, number).stream().findFirst().orElseThrow(Problem::missing);
    }

    Detail detail(UUID id) {
        var entry = require(id);
        var history = db.query("""
            SELECT number,title,source,created_at FROM revisions WHERE article_id=? ORDER BY number DESC
            """, (row, index) -> new Version(row.getInt("number"), row.getString("title"),
            row.getString("source"), instant(row, "created_at")), id);
        return new Detail(entry, version(id, entry.draftNo()), history);
    }

    int insert(UUID id, Draft content, String source) {
        int number = db.queryForObject("""
            INSERT INTO revisions (article_id, number, title, body, category, excerpt, tags, source)
            VALUES (?, (SELECT coalesce(max(number),0)+1 FROM revisions WHERE article_id=?), ?,?,?,?,?,?)
            RETURNING number
            """, Integer.class, id, id, content.title(), content.body(), content.category(),
            content.excerpt(), content.tags(), source);
        for (var media : MediaApi.references(content.body())) {
            int inserted = db.update("""
                INSERT INTO revision_media (article_id, number, media_id)
                SELECT ?, ?, id FROM media WHERE id=?
                """, id, number, media);
            if (inserted == 0) throw Problem.invalid("正文引用的图片已失效，请重新上传图片");
        }
        return number;
    }
}
