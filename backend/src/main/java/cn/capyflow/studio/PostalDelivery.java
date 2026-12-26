package cn.capyflow.studio;

import java.io.IOException;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.Locale;
import java.util.regex.Pattern;
import org.springframework.core.env.Environment;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

/** A trusted, explicitly configured relay accepts two fixed templates. Never forward user-authored text. */
@Component
final class PostalDelivery {
    private static final Pattern ADDRESS = Pattern.compile(
        "[A-Za-z0-9_+.-]{1,64}@[A-Za-z0-9-]{1,63}(?:\\.[A-Za-z0-9-]{1,63})+");
    private final JdbcTemplate db;
    private final String endpoint, secret, origin;
    final boolean qa;
    private final HttpClient client = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(3)).build();

    PostalDelivery(Environment env, JdbcTemplate db) {
        this.db = db;
        qa = "1".equals(env.getProperty("CAPY_QA"));
        endpoint = env.getProperty("CAPY_POST_GATEWAY", "");
        secret = env.getProperty("CAPY_POST_SECRET", "");
        origin = env.getRequiredProperty("CAPY_ORIGIN");
    }

    boolean enabled() {
        return !qa && endpoint.startsWith("https://") && origin.startsWith("https://") && !secret.isBlank();
    }

    String address(String raw) {
        if (raw == null || raw.isBlank()) return null;
        String address = raw.strip();
        if (address.length() > 254 || !ADDRESS.matcher(address).matches() || address.contains(".."))
            throw Problem.invalid("请检查邮箱地址");
        return address;
    }

    boolean allow(String bucket, int limit) {
        return !db.query("""
            INSERT INTO postal_limits (bucket,attempts,resets_at) VALUES (?,1,now()+interval '1 hour')
            ON CONFLICT(bucket) DO UPDATE SET
              attempts=CASE WHEN postal_limits.resets_at<=now() THEN 1 ELSE postal_limits.attempts+1 END,
              resets_at=CASE WHEN postal_limits.resets_at<=now() THEN excluded.resets_at ELSE postal_limits.resets_at END
            WHERE postal_limits.resets_at<=now() OR postal_limits.attempts<?
            RETURNING attempts
            """, (r,n) -> r.getInt(1), PostalApi.digest(bucket), limit).isEmpty();
    }

    String deliver(String to, String openKey) {
        if (to == null) return "none";
        if (qa) return "failed"; // Exercise fallback without constructing an outbound request.
        if (!enabled()) return "disabled";
        if (!allow("relay", 40) || !allow("mail:" + to.toLowerCase(Locale.ROOT), 3)) return "limited";
        String body = "to=" + encode(to) + (openKey == null ? "&template=reply" :
            "&template=card&link=" + encode(origin + "/post/open/#" + openKey));
        try {
            var request = HttpRequest.newBuilder(URI.create(endpoint)).timeout(Duration.ofSeconds(6))
                .header("Authorization", "Bearer " + secret)
                .header("Content-Type", "application/x-www-form-urlencoded;charset=UTF-8")
                .POST(HttpRequest.BodyPublishers.ofString(body)).build();
            int status = client.send(request, HttpResponse.BodyHandlers.discarding()).statusCode();
            return status >= 200 && status < 300 ? "accepted" : "failed";
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            return "failed";
        } catch (IOException | IllegalArgumentException e) {
            return "failed";
        }
    }

    private static String encode(String s) { return URLEncoder.encode(s, StandardCharsets.UTF_8); }
}
