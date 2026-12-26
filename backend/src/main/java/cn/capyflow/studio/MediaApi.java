package cn.capyflow.studio;

import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.time.Instant;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.LinkedHashSet;
import java.util.UUID;
import java.util.regex.Pattern;
import javax.imageio.ImageIO;
import javax.imageio.stream.MemoryCacheImageInputStream;
import jakarta.servlet.http.HttpServletRequest;
import org.commonmark.node.AbstractVisitor;
import org.commonmark.node.Image;
import org.commonmark.parser.Parser;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

@RestController
class MediaApi {
    private static final int LIMIT = 4 * 1024 * 1024;
    private static final Parser MARKDOWN = Parser.builder().build();
    private static final Pattern LOCAL = Pattern.compile(
        "^/api/media/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$");
    private final JdbcTemplate db;
    MediaApi(JdbcTemplate db) { this.db = db; }

    static Set<UUID> references(String markdown) {
        var ids = new LinkedHashSet<UUID>();
        MARKDOWN.parse(markdown).accept(new AbstractVisitor() {
            @Override public void visit(Image image) {
                var match = LOCAL.matcher(image.getDestination());
                if (match.matches()) ids.add(UUID.fromString(match.group(1)));
            }
        });
        return ids;
    }

    record Picture(String mime, byte[] data) {}

    // Re-encode raster uploads to drop camera location data and ignore any trailing file content.
    static Picture clean(byte[] bytes) {
        if (bytes.length > LIMIT) throw new Problem(413, "请使用 4 MB 以内的图片");
        try (var stream = new MemoryCacheImageInputStream(new ByteArrayInputStream(bytes))) {
            var readers = ImageIO.getImageReaders(stream);
            if (!readers.hasNext()) throw Problem.invalid("图片无法读取，请使用 PNG 或 JPEG");
            var reader = readers.next();
            try {
                String format = reader.getFormatName().toLowerCase(Locale.ROOT);
                if (!Set.of("png", "jpeg").contains(format)) throw Problem.invalid("仅支持 PNG 或 JPEG");
                reader.setInput(stream, true, true);
                int width = reader.getWidth(0), height = reader.getHeight(0);
                if (width < 1 || height < 1 || width > 8192 || height > 8192 || (long) width * height > 16000000)
                    throw Problem.invalid("图片尺寸过大，请缩小后再试");
                BufferedImage source = reader.read(0);
                var output = new ByteArrayOutputStream();
                if (!ImageIO.write(source, format, output)) throw Problem.invalid("图片编码不受支持");
                if (output.size() > LIMIT) throw new Problem(413, "处理后的图片超过 4 MB，请压缩后再试");
                return new Picture("image/" + format, output.toByteArray());
            } finally {
                reader.dispose();
            }
        } catch (IOException | IllegalArgumentException ex) {
            throw Problem.invalid("图片无法读取，请更换一张");
        }
    }

    @PostMapping("/api/owner/media")
    Map<String, String> upload(HttpServletRequest request) throws IOException {
        if (request.getContentLengthLong() > LIMIT) throw new Problem(413, "请使用 4 MB 以内的图片");
        var image = clean(request.getInputStream().readNBytes(LIMIT + 1));
        var id = UUID.randomUUID();
        db.update("INSERT INTO media (id, mime, data) VALUES (?,?,?)", id, image.mime(), image.data());
        return Map.of("url", "/api/media/" + id);
    }

    @GetMapping("/api/media/{id}")
    ResponseEntity<byte[]> image(@PathVariable UUID id, Authentication auth) {
        String sql = AccessConfig.owner(auth) ? """
            SELECT * FROM (SELECT id,mime,data FROM media UNION ALL
                           SELECT id,mime,data FROM recycled_media) files WHERE id=?
            """ : "SELECT * FROM public_media WHERE id=?";
        var image = db.query(sql, (row, n) -> new Picture(row.getString("mime"), row.getBytes("data")), id)
            .stream().findFirst().orElseThrow(Problem::missing);
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
            .contentType(MediaType.parseMediaType(image.mime())).body(image.data());
    }

    record FileInfo(UUID id, String mime, int size, Instant createdAt, boolean recycled, List<String> refs) {}
    record Move(boolean recycled) {}

    @GetMapping("/api/owner/media")
    List<FileInfo> library() {
        return db.query("""
            SELECT f.*,ARRAY(
              SELECT '文章 · '||coalesce(nullif(r.title,''),'未命名')||' · 第 '||r.number||' 版'
              FROM revision_media rm JOIN revisions r USING(article_id,number) WHERE rm.media_id=f.id
              UNION ALL
              SELECT CASE WHEN p.published_at IS NULL THEN '碎片草稿 · ' ELSE '公开碎片 · ' END
                || coalesce(nullif(left(p.body,36),''),left(p.id::text,8))
              FROM moment_media mm JOIN moments p ON p.id=mm.moment_id WHERE mm.media_id=f.id
            ) AS refs FROM (
              SELECT id,mime,octet_length(data) bytes,created_at,false recycled FROM media
              UNION ALL SELECT id,mime,octet_length(data),created_at,true FROM recycled_media
            ) f ORDER BY created_at DESC
            """,(r,n) -> new FileInfo(r.getObject("id",UUID.class),r.getString("mime"),r.getInt("bytes"),
                ArticleStore.instant(r,"created_at"),r.getBoolean("recycled"),List.of((String[])r.getArray("refs").getArray())));
    }

    @PostMapping("/api/owner/media/{id}")
    @Transactional
    Map<String,Boolean> move(@PathVariable UUID id,@RequestBody Move move) {
        if (move.recycled()) {
            if (db.queryForList("SELECT id FROM media WHERE id=? FOR UPDATE",id).isEmpty()) throw Problem.missing();
            if (!db.queryForList("""
                SELECT media_id FROM revision_media WHERE media_id=?
                UNION ALL SELECT media_id FROM moment_media WHERE media_id=?
                """,id,id).isEmpty()) throw new Problem(409,"图片仍被引用，请先查看使用位置");
            db.update("""
                WITH moved AS (DELETE FROM media WHERE id=? RETURNING id,mime,data,created_at)
                INSERT INTO recycled_media(id,mime,data,created_at) SELECT * FROM moved
                """,id);
        } else {
            int count=db.update("""
                WITH moved AS (DELETE FROM recycled_media WHERE id=? RETURNING id,mime,data,created_at)
                INSERT INTO media(id,mime,data,created_at) SELECT * FROM moved
                """,id);
            if (count==0) throw Problem.missing();
        }
        return Map.of("recycled",move.recycled());
    }
}
