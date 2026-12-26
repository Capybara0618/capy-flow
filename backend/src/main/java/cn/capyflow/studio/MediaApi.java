package cn.capyflow.studio;

import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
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
        String sql = AccessConfig.owner(auth) ? "SELECT * FROM media WHERE id=?" : "SELECT * FROM public_media WHERE id=?";
        var image = db.query(sql, (row, n) -> new Picture(row.getString("mime"), row.getBytes("data")), id)
            .stream().findFirst().orElseThrow(Problem::missing);
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
            .contentType(MediaType.parseMediaType(image.mime())).body(image.data());
    }
}
