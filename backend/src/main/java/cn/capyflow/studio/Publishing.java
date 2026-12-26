package cn.capyflow.studio;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
class Publishing {
    private final ArticleStore store;
    private final JdbcTemplate db;
    Publishing(ArticleStore store, JdbcTemplate db) { this.store = store; this.db = db; }

    // One author, possibly multiple tabs and a scheduler. Readers never need to wait for this lock.
    private void serialise() {
        db.execute("LOCK TABLE articles IN SHARE ROW EXCLUSIVE MODE");
    }

    private record Receipt(UUID article, int number, long stamp) {}

    @Transactional
    public Saved save(UUID id, SaveRequest req) {
        if (req.requestId() == null || req.draft() == null || req.stamp() < 0)
            throw Problem.invalid("保存请求不完整");
        req.draft().check();
        serialise();
        var receipt = db.query("SELECT * FROM save_receipts WHERE request_id=?",
            (r, n) -> new Receipt(r.getObject("article_id", UUID.class), r.getInt("number"), r.getLong("stamp")),
            req.requestId()).stream().findFirst();
        if (receipt.isPresent()) {
            var r = receipt.get();
            if (!id.equals(r.article()) || !store.version(id, r.number()).equals(req.draft()))
                throw Problem.changed();
            var current = store.detail(id);
            return new Saved(current, r.stamp() == current.entry().stamp() ? null : r.number());
        }

        var entry = store.find(id);
        boolean conflict = false;
        String source = req.isImport() ? "import" : "write";
        int number;
        if (entry == null) {
            if (req.stamp() != 0) throw Problem.missing();
            db.update("INSERT INTO articles (id, slug) VALUES (?,?)", id, "p-" + UUID.randomUUID());
            number = store.insert(id, req.draft(), source);
        } else if (entry.trashedAt() != null) {
            throw new Problem(409, "文章已移入回收站，可将本页内容另存为新草稿");
        } else if (store.version(id, entry.draftNo()).equals(req.draft())) {
            number = entry.draftNo();
        } else if (req.stamp() != entry.stamp()) {
            // Keep the incoming text without moving any of the three active pointers.
            number = store.insert(id, req.draft(), "conflict");
            conflict = true;
        } else {
            number = store.insert(id, req.draft(), source);
            setDraft(id, number);
        }
        var current = store.detail(id);
        db.update("INSERT INTO save_receipts (request_id, article_id, number, stamp) VALUES (?,?,?,?)",
            req.requestId(), id, number, conflict ? -1 : current.entry().stamp());
        return new Saved(current, conflict ? number : null);
    }

    private void setDraft(UUID id, int number) {
        db.update("UPDATE articles SET draft_no=?, stamp=stamp+1, modified_at=now() WHERE id=?", number, id);
    }

    @Transactional
    public Detail action(UUID id, Command cmd) {
        serialise();
        var a = store.require(id);
        if (cmd.stamp() != a.stamp()) throw Problem.changed();
        String op = cmd.action() == null ? "" : cmd.action();
        if (a.trashedAt() != null) {
            if (!op.equals("undelete")) throw Problem.invalid("请先从回收站恢复");
            db.update("UPDATE articles SET trashed_at=NULL, stamp=stamp+1, modified_at=now() WHERE id=?", id);
            return store.detail(id);
        }
        switch (op) {
            case "restore" -> {
                if (cmd.number() == null) throw Problem.invalid("请选择要恢复的版本");
                int newNumber = store.insert(id, store.version(id, cmd.number()), "restore");
                setDraft(id, newNumber);
            }
            case "publish", "schedule" -> {
                if (a.scheduledNo() != null) throw Problem.invalid("请先取消原来的定时安排");
                if (cmd.number() == null || cmd.number() != a.draftNo()) throw Problem.changed();
                store.version(id, a.draftNo()).checkPublication();
                if (op.equals("publish")) publish(id, a.draftNo(), cmd.wantsPin());
                else {
                    validateTime(cmd.at());
                    db.update("""
                        UPDATE articles SET scheduled_no=draft_no,publish_at=?,scheduled_pin=?,stamp=stamp+1
                        WHERE id=?
                        """, Timestamp.from(cmd.at()), cmd.wantsPin(), id);
                }
            }
            case "reschedule" -> {
                if (a.scheduledNo() == null) throw Problem.changed();
                validateTime(cmd.at());
                db.update("UPDATE articles SET publish_at=?,stamp=stamp+1 WHERE id=?", Timestamp.from(cmd.at()), id);
            }
            case "cancel" -> {
                if (a.scheduledNo() == null) throw Problem.changed();
                db.update("""
                    UPDATE articles SET scheduled_no=NULL,publish_at=NULL,scheduled_pin=false,stamp=stamp+1 WHERE id=?
                    """, id);
            }
            case "withdraw" -> {
                if (a.liveNo() == null) throw Problem.changed();
                db.update("""
                    UPDATE articles SET live_no=NULL,pinned=false,scheduled_no=NULL,publish_at=NULL,
                        scheduled_pin=false,stamp=stamp+1,modified_at=now() WHERE id=?
                    """, id);
            }
            case "pin" -> {
                if (a.liveNo() == null) throw Problem.invalid("只能置顶已发布的版本");
                if (cmd.wantsPin()) clearOtherPick(id);
                db.update("UPDATE articles SET pinned=?,stamp=stamp+1 WHERE id=?", cmd.wantsPin(), id);
            }
            case "trash" -> {
                if (a.liveNo() != null || a.scheduledNo() != null)
                    throw Problem.invalid("请先撤回发布或取消定时安排");
                db.update("UPDATE articles SET trashed_at=now(),stamp=stamp+1 WHERE id=?", id);
            }
            default -> throw Problem.invalid("不支持这项操作");
        }
        return store.detail(id);
    }

    private void validateTime(Instant at) {
        var now = Instant.now();
        if (at == null || !at.isAfter(now) || at.isAfter(now.plusSeconds(366L * 86400 * 20)))
            throw Problem.invalid("请填写未来 20 年内的发布时间");
    }

    private void clearOtherPick(UUID id) {
        db.update("UPDATE articles SET pinned=false,stamp=stamp+1 WHERE pinned AND id<>?", id);
    }

    private void publish(UUID id, int number, boolean pin) {
        if (pin) clearOtherPick(id);
        db.update("""
            UPDATE articles SET live_no=?,first_published_at=coalesce(first_published_at,now()),
                last_published_at=now(),pinned=?,scheduled_no=NULL,publish_at=NULL,scheduled_pin=false,stamp=stamp+1
            WHERE id=?
            """, number, pin, id);
    }

    @Scheduled(fixedDelay = 5000)
    @Transactional
    public void runDue() {
        if (!Boolean.TRUE.equals(db.queryForObject(
                "SELECT EXISTS(SELECT 1 FROM articles WHERE publish_at<=now())", Boolean.class))) return;
        serialise();
        var due = db.query("""
            SELECT id, scheduled_no, scheduled_pin FROM articles
            WHERE publish_at<=now() AND trashed_at IS NULL ORDER BY publish_at,id
            """, (r, n) -> new Due(r.getObject(1, UUID.class), r.getInt(2), r.getBoolean(3)));
        for (var d : due) publish(d.article(), d.number(), d.pin());
    }

    private record Due(UUID article, int number, boolean pin) {}
}
