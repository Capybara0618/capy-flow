package cn.capyflow.studio;

import jakarta.servlet.http.HttpSession;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Instant;
import java.util.Base64;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

@RestController
class PostalApi {
    private static final String PUBLIC = "/api/public/post";
    private static final String OWNER = "/api/owner/post/reports";
    private static final Set<String> POSES = Set.of("看书","敲代码","拍照","听歌","喝椰汁");
    private static final SecureRandom RANDOM = new SecureRandom();
    private final JdbcTemplate db;
    private final PostalDelivery delivery;

    PostalApi(JdbcTemplate db, PostalDelivery delivery) {
        this.db = db;
        this.delivery = delivery;
    }

    record Card(String sender, String recipient, String message, String pose) {
        static Card read(ResultSet r, String prefix) throws SQLException {
            String message = r.getString(prefix + "message");
            return message == null ? null : new Card(r.getString(prefix+"sender"),
                r.getString(prefix+"recipient"), message, r.getString(prefix+"pose"));
        }
        static Card clean(Card c) {
            if (c == null || c.pose == null || !POSES.contains(c.pose)) throw Problem.invalid("请选择水豚造型");
            return new Card(text(c.sender, 6), text(c.recipient, 6), text(c.message, 36), c.pose);
        }
        private static String text(String raw, int limit) {
            String value = raw == null ? "" : raw.strip();
            if (value.isEmpty() || value.codePointCount(0, value.length()) > limit ||
                value.codePoints().anyMatch(n -> Character.isISOControl(n) && !(n == '\n' && limit == 36))
                || value.lines().count() > 3) throw Problem.invalid("昵称和署名限 6 字，祝福限 36 字、3 行");
            return value;
        }
    }
    record Create(Card card, String notification, Boolean shortTest, String retryKey) {}
    record Ticket(String open, String receipt, Instant expires) {}
    record Key(String key) {}
    record Reply(String key, Card card) {}
    record Mail(String receipt, String open, String address) {}
    record Letter(Card card, boolean replied, Instant expires) {}
    record Report(UUID id, boolean reply, Card card, Instant reported) {}
    record Review(UUID id, boolean reply, boolean remove) {}

    static byte[] digest(String value) {
        try {
            return MessageDigest.getInstance("SHA-256").digest(value.getBytes(StandardCharsets.UTF_8));
        } catch (NoSuchAlgorithmException e) { throw new IllegalStateException(e); }
    }
    private static String token() {
        byte[] bytes = new byte[32];
        RANDOM.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }
    // A random 32-byte client nonce stays in the originating page. Each use
    // has a separate digest and only the original session can recover a ticket.
    record Attempt(byte[] request, byte[] binding, String open, String receipt) {
        static Attempt of(String nonce, String session, Card card, String notification, boolean shortTest) {
            if (nonce == null || !nonce.matches("[A-Za-z0-9_-]{43}"))
                throw Problem.invalid("请重新生成寄信请求");
            String seed = nonce + "\0" + session;
            String payload = String.join("\0", card.sender, card.recipient, card.message, card.pose,
                notification == null ? "" : notification, Boolean.toString(shortTest));
            var encode = Base64.getUrlEncoder().withoutPadding();
            return new Attempt(digest("request\0" + nonce), digest("binding\0" + seed + "\0" + payload),
                encode.encodeToString(digest("open\0" + seed)), encode.encodeToString(digest("receipt\0" + seed)));
        }
    }
    private static byte[] key(String key) {
        if (key == null || !key.matches("[A-Za-z0-9_-]{43}")) throw gone();
        return digest(key);
    }
    private static Problem gone() { return new Problem(410, "这封信已失效或被撤回"); }

    @GetMapping(PUBLIC + "/options")
    Map<String,Boolean> options() { return Map.of("mail", delivery.enabled() || delivery.qa); }

    @PostMapping(PUBLIC + "/create")
    @Transactional
    public Ticket create(@RequestBody Create input, HttpSession session) {
        Card c = Card.clean(input.card);
        String notify = delivery.address(input.notification);
        boolean shortTest = delivery.qa && Boolean.TRUE.equals(input.shortTest);
        var attempt = input.retryKey == null ? null : Attempt.of(input.retryKey, session.getId(), c, notify, shortTest);
        // A concurrent retry waits for the first submission to commit or roll
        // back. Only the winning insert consumes the creation allowance.
        if (attempt != null && db.update("""
                INSERT INTO postal_requests(request_hash,binding_hash) VALUES (?,?)
                ON CONFLICT (request_hash) DO NOTHING
                """, attempt.request, attempt.binding) == 0) {
            Instant expires = db.query("""
                SELECT p.expires_at FROM postcards p
                WHERE p.open_hash=? AND p.receipt_hash=? AND p.expires_at>now()
                AND EXISTS (SELECT 1 FROM postal_requests
                            WHERE request_hash=? AND binding_hash=? AND expires_at>now())
                """, (r,n) -> r.getTimestamp(1).toInstant(), digest(attempt.open), digest(attempt.receipt),
                attempt.request, attempt.binding).stream().findFirst().orElseThrow(PostalApi::gone);
            return new Ticket(attempt.open, attempt.receipt, expires);
        }
        if (notify != null && !delivery.enabled() && !delivery.qa) throw Problem.invalid("邮件服务未开启，请留空通知邮箱");
        if (!delivery.allow("create", 600) || !delivery.allow("session:" + session.getId(), 20))
            throw new Problem(429, "写得太快了，请稍后再试。仍可保存图片");
        String open = attempt == null ? token() : attempt.open;
        String receipt = attempt == null ? token() : attempt.receipt;
        Instant expires = db.queryForObject("""
            INSERT INTO postcards(id,open_hash,receipt_hash,sender,recipient,message,pose,notify_email,expires_at)
            VALUES (?,?,?,?,?,?,?,?,now()+CASE WHEN ? THEN interval '1 second' ELSE interval '2160 hours' END)
            RETURNING expires_at
            """, (r,n) -> r.getTimestamp(1).toInstant(), UUID.randomUUID(), digest(open), digest(receipt),
            c.sender, c.recipient, c.message, c.pose, notify, shortTest);
        return new Ticket(open, receipt, expires);
    }

    @PostMapping(PUBLIC + "/mail")
    Map<String,String> mail(@RequestBody Mail input) {
        String address = delivery.address(input.address);
        if (address == null) throw Problem.invalid("请填写收件邮箱");
        if (db.update("""
            UPDATE postcards SET mail_attempts=mail_attempts+1, last_attempt=now()
            WHERE receipt_hash=? AND open_hash=? AND expires_at>now() AND mail_attempts<3
              AND (last_attempt IS NULL OR last_attempt<now()-interval '30 seconds')
            """, key(input.receipt), key(input.open)) != 1) return Map.of("status","limited");
        return Map.of("status", delivery.deliver(address, input.open));
    }

    @PostMapping(PUBLIC + "/open")
    Letter open(@RequestBody Key input) { return lookup(input.key, false); }

    @PostMapping(PUBLIC + "/inbox")
    Letter inbox(@RequestBody Key input) { return lookup(input.key, true); }

    private Letter lookup(String token, boolean inbox) {
        String column = inbox ? "receipt_hash" : "open_hash";
        return db.query("SELECT * FROM postcards WHERE "+column+"=? AND expires_at>now()",
            (r,n) -> new Letter(Card.read(r, inbox ? "reply_" : ""), r.getString("reply_message") != null,
                r.getTimestamp("expires_at").toInstant()), key(token)).stream().findFirst().orElseThrow(PostalApi::gone);
    }

    @PostMapping(PUBLIC + "/reply")
    Map<String,Boolean> reply(@RequestBody Reply input) {
        Card c = Card.clean(input.card);
        // The conditional update chooses one reply, even if several tabs submit at once.
        var rows = db.query("""
            WITH claimed AS (
              SELECT id,notify_email FROM postcards WHERE open_hash=? AND expires_at>now()
              AND reply_message IS NULL FOR UPDATE
            )
            UPDATE postcards p SET reply_sender=?,reply_recipient=?,reply_message=?,reply_pose=?,notify_email=NULL
            FROM claimed WHERE p.id=claimed.id RETURNING claimed.notify_email
            """, (r,n) -> r.getString(1), key(input.key), c.sender, c.recipient, c.message, c.pose);
        if (rows.isEmpty()) {
            lookup(input.key, false);
            throw new Problem(409, "这封信已有回信");
        }
        delivery.deliver(rows.getFirst(), null);
        return Map.of("replied", true);
    }

    @PostMapping(PUBLIC + "/withdraw")
    Map<String,Boolean> withdraw(@RequestBody Key input) {
        if (db.update("DELETE FROM postcards WHERE receipt_hash=? AND expires_at>now()", key(input.key)) == 0) throw gone();
        return Map.of("withdrawn", true);
    }

    @PostMapping(PUBLIC + "/report")
    Map<String,Boolean> report(@RequestBody Key input) {
        byte[] hash = key(input.key);
        if (db.update("""
            UPDATE postcards SET
              reported_at=CASE WHEN open_hash=? THEN coalesce(reported_at,now()) ELSE reported_at END,
              reply_reported_at=CASE WHEN receipt_hash=? THEN coalesce(reply_reported_at,now()) ELSE reply_reported_at END
            WHERE expires_at>now() AND (open_hash=? OR (receipt_hash=? AND reply_message IS NOT NULL))
            """, hash, hash, hash, hash) == 0) throw gone();
        return Map.of("reported",true);
    }

    @GetMapping(OWNER)
    List<Report> reports() {
        return db.query("""
            SELECT p.*,q.* FROM postcards p CROSS JOIN LATERAL
            (VALUES(false,reported_at),(true,reply_reported_at)) AS q(is_reply,reported)
            WHERE expires_at>now() AND reported IS NOT NULL ORDER BY reported LIMIT 100
            """, (r,n) -> new Report(r.getObject("id", UUID.class), r.getBoolean("is_reply"),
                Card.read(r,r.getBoolean("is_reply") ? "reply_" : ""),r.getTimestamp("reported").toInstant()));
    }

    @PostMapping(OWNER)
    Map<String,Boolean> review(@RequestBody Review input) {
        String column = input.reply ? "reply_reported_at" : "reported_at";
        String action = input.remove ? "DELETE FROM postcards" : "UPDATE postcards SET "+column+"=NULL";
        if (db.update(action + " WHERE id=? AND "+column+" IS NOT NULL AND expires_at>now()", input.id)==0) throw gone();
        return Map.of("reviewed",true);
    }

    @Scheduled(fixedDelay = 3600000)
    public void purge() {
        db.update("DELETE FROM postcards WHERE expires_at<=now()");
        db.update("DELETE FROM postal_requests WHERE expires_at<=now()");
        db.update("DELETE FROM postal_limits WHERE resets_at<=now()");
    }
}
