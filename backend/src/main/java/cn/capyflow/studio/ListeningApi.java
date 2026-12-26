package cn.capyflow.studio;

import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.regex.Pattern;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

@RestController
class ListeningApi {
    record Track(String id, String title, String artist, String album, String note, String url, boolean local) {}
    record Tape(String id, String title, String sky, Boolean light, List<String> items) {}
    private final JdbcTemplate db;
    private static final Pattern OUTSIDE = Pattern.compile(
        "https://music\\.163\\.com/(?:#/)?(song|playlist)\\?id=([1-9][0-9]{0,18})(?:&[A-Za-z0-9_=%-]+)*");
    private static final Set<String> SKIES = Set.of("room", "dusk", "rain", "sun");

    ListeningApi(JdbcTemplate db) { this.db = db; }

    static final String PUBLIC_TRACK = """
        SELECT id,title,artist,album,note,url,local_audio FROM listening_tracks WHERE NOT removed
        """;
    static final org.springframework.jdbc.core.RowMapper<Track> TRACK = (r,n) ->
        new Track(r.getString("id"), r.getString("title"), r.getString("artist"),
            r.getString("album"), r.getString("note"), r.getString("url"), r.getBoolean("local_audio"));

    @GetMapping("/api/public/tracks")
    List<Track> tracks() {
        return db.query(PUBLIC_TRACK + " ORDER BY edited_at DESC, id DESC", TRACK);
    }

    @GetMapping("/api/public/tapes")
    List<Tape> tapes() {
        return db.query("""
            SELECT t.*, coalesce(array_agg(i.track::text ORDER BY i.position)
              FILTER (WHERE a.removed = false), ARRAY[]::text[]) AS items
            FROM listening_tapes t LEFT JOIN listening_items i ON t.id=i.tape
            LEFT JOIN listening_tracks a ON i.track=a.id
            GROUP BY t.id ORDER BY t.edited_at DESC, t.id
            """, (r,n) -> new Tape(r.getString("id"), r.getString("title"), r.getString("sky"),
                r.getBoolean("light"), List.of((String[])r.getArray("items").getArray())));
    }

    private String clean(String text, int max, boolean required) {
        String value = text == null ? "" : text.strip();
        if (value.length() > max || (required && value.isEmpty()) || value.indexOf(0) >= 0)
            throw Problem.invalid("请检查必填信息和字数");
        return value;
    }

    // Never fetch a supplied URL. Keep only the public type and ID, discarding tracking parameters.
    @PostMapping("/api/owner/tracks")
    @Transactional
    public List<Track> saveTrack(@RequestBody Track t) {
        db.execute("LOCK TABLE listening_tracks IN SHARE ROW EXCLUSIVE MODE");
        String title = clean(t.title(),90,true), artist = clean(t.artist(),90,true);
        String album = clean(t.album(),90,false), note = clean(t.note(),320,false);
        String url = clean(t.url(),1024,false);
        if (!url.isEmpty()) {
            var match = OUTSIDE.matcher(url);
            if (!match.matches()) throw Problem.invalid("请填写网易云音乐的单曲或歌单链接");
            url = "https://music.163.com/" + match.group(1) + "?id=" + match.group(2);
        }
        if (t.id() == null || t.id().isEmpty()) {
            db.update("INSERT INTO listening_tracks(id,title,artist,album,note,url) VALUES (?,?,?,?,?,?)",
                UUID.randomUUID().toString(), title,artist,album,note,url);
        } else if (db.update("""
            UPDATE listening_tracks SET title=?,artist=?,album=?,note=?,url=?,edited_at=now()
            WHERE id=? AND NOT local_audio AND NOT removed
            """,title,artist,album,note,url,t.id()) == 0) throw Problem.missing();
        return tracks();
    }

    @DeleteMapping("/api/owner/tracks/{id}")
    @Transactional
    public List<Track> removeTrack(@PathVariable String id) {
        db.execute("LOCK TABLE listening_tracks IN SHARE ROW EXCLUSIVE MODE");
        if (db.update("UPDATE listening_tracks SET removed=true WHERE id=? AND NOT local_audio AND NOT removed",id)==0)
            throw Problem.missing();
        db.update("DELETE FROM listening_items WHERE track=?",id);
        return tracks();
    }

    @PostMapping("/api/owner/tapes")
    @Transactional
    public List<Tape> saveTape(@RequestBody Tape t) {
        if (t.sky()==null || !SKIES.contains(t.sky()) || t.light()==null || t.items()==null
            || t.items().isEmpty() || t.items().size()>100 || t.items().stream().distinct().count()!=t.items().size())
            throw Problem.invalid("请选择窗景和 1 至 100 首不重复的曲目");
        String title = clean(t.title(),60,true);
        db.execute("LOCK TABLE listening_tracks IN SHARE ROW EXCLUSIVE MODE");
        String id = t.id();
        if (id == null || id.isEmpty()) {
            id = UUID.randomUUID().toString();
            db.update("INSERT INTO listening_tapes(id,title,sky,light) VALUES (?,?,?,?)",id,title,t.sky(),t.light());
        } else {
            if (db.update("UPDATE listening_tapes SET title=?,sky=?,light=?,edited_at=now() WHERE id=?",
                title,t.sky(),t.light(),id)==0) throw Problem.missing();
            db.update("DELETE FROM listening_items WHERE tape=?",id);
        }
        for (int i=0;i<t.items().size();i++) {
            if (db.update("""
                INSERT INTO listening_items(tape,track,position)
                SELECT ?,id,? FROM listening_tracks WHERE id=? AND NOT removed
                """,id,i,t.items().get(i))==0) throw Problem.invalid("曲目已撤下，请重新选择");
        }
        return tapes();
    }

    @DeleteMapping("/api/owner/tapes/{id}")
    @Transactional
    public List<Tape> removeTape(@PathVariable String id) {
        if (db.update("DELETE FROM listening_tapes WHERE id=?",id)==0) throw Problem.missing();
        return tapes();
    }
}
