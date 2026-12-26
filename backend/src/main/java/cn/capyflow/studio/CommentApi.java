package cn.capyflow.studio;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.regex.Pattern;
import jakarta.servlet.http.HttpSession;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

@RestController
class CommentApi {
    private final JdbcTemplate db;
    CommentApi(JdbcTemplate db) { this.db = db; }
    record Comment(UUID id, String subject, UUID parentId, String nickname, String body, boolean author,
                   Instant createdAt, String state, boolean visible) {}
    record Input(String nickname, String body, UUID parentId, String website) {}
    record Review(String state) {}

    private static final Pattern REVIEW = Pattern.compile(
        "(?i)https?://|www\\.|\\.com\\b|加微|返利|私聊|兼职|代购|微信|免费领|[0-9]{8}|<[^>]+>|(.)\\1{9}");
    private static final Pattern CONTROL = Pattern.compile("[\\p{Cc}&&[^\\r\\n\\t]]|[\\u202a-\\u202e\\u2066-\\u2069]");

    private void requireSubject(String subject) {
        if (db.queryForList("SELECT subject FROM public_subjects WHERE subject=?",subject).isEmpty())
            throw Problem.missing();
    }

    private List<Comment> read(String sql, Object... args) {
        return db.query(sql, (r,n) -> new Comment(r.getObject("id",UUID.class),r.getString("subject"),
            r.getObject("parent_id",UUID.class),r.getString("nickname"),r.getString("body"),
            r.getBoolean("author"),ArticleStore.instant(r,"created_at"),r.getString("state"),
            r.getBoolean("visible")),args);
    }

    @GetMapping("/api/public/comments/{subject}")
    List<Comment> comments(@PathVariable String subject) {
        requireSubject(subject);
        return read("SELECT *,true visible FROM public_comments WHERE subject=? ORDER BY created_at DESC,id",subject);
    }

    @GetMapping("/api/owner/comments")
    List<Comment> all() {
        return read("""
            SELECT c.*, v.id IS NOT NULL visible FROM comments c LEFT JOIN public_comments v ON c.id=v.id
            ORDER BY c.created_at DESC,c.id
            """);
    }

    private static void checkRate(HttpSession session) {
        synchronized (session) {
            long now = System.currentTimeMillis();
            Long start = (Long)session.getAttribute("commentStart");
            if (start==null || now-start>60000) {
                session.setAttribute("commentStart",now);
                session.setAttribute("commentCount",0);
            }
            int count = (int)session.getAttribute("commentCount");
            if (count>=6) throw new Problem(429,"发得有点快，一分钟后再试试");
            session.setAttribute("commentCount",count+1);
        }
    }

    @PostMapping("/api/public/comments/{subject}")
    @Transactional
    Map<String,String> submit(@PathVariable String subject, @RequestBody Input input,
                              Authentication auth, HttpSession session) {
        boolean owner=AccessConfig.owner(auth);
        String name=owner?"黄金椰猪":input.nickname()==null?"":input.nickname().strip();
        String body=input.body()==null?"":input.body().strip();
        if (name.isEmpty() || name.length()>24 || name.contains("\n") || name.contains("\r") ||
            body.isEmpty() || body.length()>500 || CONTROL.matcher(name+body).find())
            throw Problem.invalid("请填写 24 字以内的昵称和 500 字以内的评论");
        requireSubject(subject);
        if (input.parentId()!=null && db.queryForList(
            "SELECT id FROM public_comments WHERE subject=? AND id=?",subject,input.parentId()).isEmpty())
            throw Problem.invalid("原评论已不可见，请取消回复或刷新");
        String state="public";
        if (!owner) {
            checkRate(session);
            if (input.website()!=null && !input.website().isBlank()) throw Problem.invalid("请检查留言内容");
            int count=db.queryForObject("""
                SELECT count(*) FROM comments WHERE subject=? AND NOT author
                  AND created_at>now()-interval '1 minute'
                """,Integer.class,subject);
            if (count>=30) throw new Problem(429,"留言过于频繁，请稍后重试");
            if (!db.queryForList("""
                SELECT id FROM comments WHERE subject=? AND nickname=? AND body=?
                  AND created_at>now()-interval '1 minute' AND NOT author
                """,subject,name,body).isEmpty()) throw new Problem(409,"刚刚已收到这条评论，请勿重复提交");
            if (REVIEW.matcher(name+" "+body).find() || name.equals("黄金椰猪") || name.equals("作者"))
                state="pending";
        }
        db.update("""
            INSERT INTO comments (id,subject,parent_id,nickname,body,author,state)
            VALUES (?,?,?,?,?,?,?)
            """,UUID.randomUUID(),subject,input.parentId(),name,body,owner,state);
        return Map.of("state",state);
    }

    @PostMapping("/api/owner/comments/{id}")
    Map<String,String> review(@PathVariable UUID id, @RequestBody Review change) {
        String state=change.state();
        if (!"public".equals(state) && !"hidden".equals(state)) throw Problem.invalid("请选择公开或隐藏");
        if (db.update("UPDATE comments SET state=? WHERE id=?",state,id)==0) throw Problem.missing();
        return Map.of("state",state);
    }
}
