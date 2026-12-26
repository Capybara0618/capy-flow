package cn.capyflow.studio;

import java.time.Instant;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import jakarta.servlet.http.HttpSession;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

@RestController
class MomentApi {
    private final JdbcTemplate db;
    MomentApi(JdbcTemplate db) { this.db = db; }
    record Moment(UUID id, String body, List<UUID> media, Map<UUID,String> descriptions,
                  String songId, boolean home, Instant publishedAt,
                  int likes, int comments, long stamp) {}
    record Edit(long stamp, String action, String body, List<UUID> media,
                Map<UUID,String> descriptions, String songId, Boolean home) {}
    record Reaction(boolean liked) {}

    private List<Moment> list(boolean owner) {
        String where = owner ? " ORDER BY p.modified_at DESC" :
            " WHERE p.published_at IS NOT NULL ORDER BY p.published_at DESC, p.id";
        return db.query("""
            SELECT p.id,p.body,p.song_id,p.home,p.published_at,p.stamp,
                ARRAY(SELECT media_id FROM moment_media WHERE moment_id=p.id ORDER BY position) AS pictures,
                ARRAY(SELECT alt_text FROM moment_media WHERE moment_id=p.id ORDER BY position) AS descriptions,
                (SELECT count(*) FROM moment_likes WHERE moment_id=p.id) AS hearts,
                coalesce(c.total,0) AS replies
            FROM moments p LEFT JOIN (
                SELECT subject, count(*) total FROM public_comments GROUP BY subject
            ) c ON c.subject=p.id::text
            """ + where, (r,i) -> {
                var ids = List.of((UUID[])r.getArray("pictures").getArray());
                var descriptions = new HashMap<UUID,String>();
                var text = (String[])r.getArray("descriptions").getArray();
                for (int n=0;n<ids.size();n++) if (!text[n].isEmpty()) descriptions.put(ids.get(n),text[n]);
                return new Moment(r.getObject("id",UUID.class),r.getString("body"),ids,descriptions,
                    r.getString("song_id"),r.getBoolean("home"),ArticleStore.instant(r,"published_at"),
                    r.getInt("hearts"),r.getInt("replies"),r.getLong("stamp"));
            });
    }

    @GetMapping("/api/public/moments")
    List<Moment> moments() { return list(false); }

    @GetMapping("/api/owner/moments")
    List<Moment> manage() { return list(true); }

    @PostMapping("/api/owner/moments/{id}")
    @Transactional
    Map<String,UUID> save(@PathVariable UUID id, @RequestBody Edit edit) {
        if ("withdraw".equals(edit.action())) {
            int changed = db.update("""
                UPDATE moments SET published_at=NULL, home=false, stamp=stamp+1, modified_at=now()
                WHERE id=? AND stamp=? AND published_at IS NOT NULL
                """, id, edit.stamp());
            if (changed != 1) throw conflict();
            return Map.of("id",id);
        }
        boolean publish = "publish".equals(edit.action());
        if (!publish && !"draft".equals(edit.action())) throw Problem.invalid("请选择存草稿或发表");
        var ids = edit.media();
        if (ids == null || ids.size()>9 || ids.stream().anyMatch(java.util.Objects::isNull)
            || new HashSet<>(ids).size()!=ids.size()) throw Problem.invalid("最多选择 9 张不同的图片");
        var descriptions = new HashMap<UUID,String>();
        if (edit.descriptions()!=null) {
            edit.descriptions().forEach((mediaId,text) -> {
                if (!ids.contains(mediaId) || text==null || text.codePointCount(0,text.length())>160
                    || text.codePoints().anyMatch(Character::isISOControl))
                    throw Problem.invalid("请为已选照片填写 160 字以内的单行描述");
                descriptions.put(mediaId,text.strip());
            });
        }
        String body = edit.body()==null ? "" : edit.body().strip();
        if ((body.isEmpty() && ids.isEmpty()) || body.length()>3000 || body.indexOf(0)>=0)
            throw Problem.invalid("写一段 3000 字以内的文字或选一张照片");
        if (edit.songId()!=null && !edit.songId().matches("[a-zA-Z0-9_-]{1,64}"))
            throw Problem.invalid("请重新选择配歌");
        if (edit.stamp()==0) {
            int added = db.update("""
                INSERT INTO moments(id,body,home,song_id,published_at)
                VALUES (?,?,?,?,CASE WHEN ? THEN now() END) ON CONFLICT DO NOTHING
                """, id, body, Boolean.TRUE.equals(edit.home()), edit.songId(), publish);
            if (added != 1) throw conflict();
        } else {
            int changed = db.update("""
                UPDATE moments SET body=?, home=?, song_id=?, modified_at=now(), stamp=stamp+1,
                    published_at=CASE WHEN ? THEN coalesce(published_at,now()) END
                WHERE id=? AND stamp=? AND (published_at IS NULL OR ?)
                """, body, Boolean.TRUE.equals(edit.home()), edit.songId(), publish, id, edit.stamp(), publish);
            if (changed != 1) throw conflict();
            // Older editors omit descriptions. Preserve texts by media id, never by position.
            db.query("DELETE FROM moment_media WHERE moment_id=? RETURNING media_id,alt_text", r -> {
                if (edit.descriptions()==null) descriptions.put(r.getObject("media_id",UUID.class),r.getString("alt_text"));
            }, id);
        }
        for (int i=0; i<ids.size(); i++) {
            int linked = db.update("""
                INSERT INTO moment_media(moment_id,media_id,position,alt_text)
                SELECT ?,id,?,? FROM media WHERE id=? FOR KEY SHARE
                """, id, i, descriptions.getOrDefault(ids.get(i),""), ids.get(i));
            if (linked!=1) throw Problem.invalid("图片已移入回收区，请先恢复后再试");
        }
        return Map.of("id",id);
    }

    private Problem conflict() { return new Problem(409,"碎片已更新，请重新打开后再操作"); }

    @GetMapping("/api/public/moments/likes")
    List<UUID> liked(HttpSession session) {
        UUID visitor = (UUID)session.getAttribute("momentVisitor");
        if (visitor==null) return List.of();
        return db.queryForList("""
            SELECT p.id FROM moments p JOIN moment_likes l ON p.id=l.moment_id
            WHERE p.published_at IS NOT NULL AND l.visitor=?
            """, UUID.class, visitor);
    }

    @PostMapping("/api/public/moments/{id}/like")
    @Transactional
    Map<String,Object> react(@PathVariable UUID id, @RequestBody Reaction reaction, HttpSession session) {
        if (db.queryForList("SELECT id FROM moments WHERE id=? AND published_at IS NOT NULL FOR SHARE",id).isEmpty())
            throw Problem.missing();
        UUID visitor = (UUID)session.getAttribute("momentVisitor");
        if (visitor==null) {
            visitor = UUID.randomUUID();
            session.setAttribute("momentVisitor",visitor);
        }
        if (reaction.liked()) db.update("INSERT INTO moment_likes VALUES (?,?) ON CONFLICT DO NOTHING",id,visitor);
        else db.update("DELETE FROM moment_likes WHERE moment_id=? AND visitor=?",id,visitor);
        return Map.of("liked",reaction.liked(),"likes",
            db.queryForObject("SELECT count(*) FROM moment_likes WHERE moment_id=?", Integer.class, id));
    }
}
