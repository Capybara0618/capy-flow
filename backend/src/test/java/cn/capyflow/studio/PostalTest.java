package cn.capyflow.studio;

import org.junit.jupiter.api.Test;
import org.springframework.mock.env.MockEnvironment;
import static org.junit.jupiter.api.Assertions.*;

class PostalTest {
    @Test void retriesRequireTheSameSessionAndMessageAndKeepAccessKeysSeparate() {
        var card = new PostalApi.Card("树", "河", "早上好", "听歌");
        String nonce = "A".repeat(43);
        var original = PostalApi.Attempt.of(nonce, "session1", card, null, false);
        var retry = PostalApi.Attempt.of(nonce, "session1", card, null, false);
        assertEquals(43, original.open().length());
        assertEquals(43, original.receipt().length());
        assertNotEquals(original.open(), original.receipt());
        assertEquals(original.open(), retry.open());
        assertEquals(original.receipt(), retry.receipt());
        assertArrayEquals(original.binding(), retry.binding());
        var other = PostalApi.Attempt.of(nonce, "session2", card, null, false);
        assertNotEquals(original.receipt(), other.receipt());
        var edited = new PostalApi.Card("树", "河", "晚安", "听歌");
        for (var changed : new PostalApi.Attempt[]{other,
                PostalApi.Attempt.of(nonce, "session1", edited, null, false),
                PostalApi.Attempt.of(nonce, "session1", card, "a@example.invalid", false),
                PostalApi.Attempt.of(nonce, "session1", card, null, true)}) {
            assertArrayEquals(original.request(), changed.request());
            assertFalse(java.util.Arrays.equals(original.binding(), changed.binding()));
        }
        assertThrows(Problem.class, () -> PostalApi.Attempt.of("bad", "session1", card, null, false));
    }

    @Test void textLimitsCountCodePointsAndPreserveLineBreaks() {
        var card = new PostalApi.Card(" 小树 ", "河", "🌞".repeat(34) + "\n好", "拍照");
        var clean = PostalApi.Card.clean(card);
        assertEquals("小树", clean.sender());
        assertEquals(card.message(), clean.message());
        for (String invalid : new String[]{" ", "早\n安\n晚\n安", "好".repeat(37), "好\t吗"}) {
            assertThrows(Problem.class, () -> PostalApi.Card.clean(new PostalApi.Card("树","河",invalid,"看书")));
        }
        assertThrows(Problem.class, () -> PostalApi.Card.clean(new PostalApi.Card("树","河","好","游泳")));
    }

    @Test void localAndTestDeliveryNeverContactTheRelay() {
        var env = new MockEnvironment().withProperty("CAPY_ORIGIN", "http://127.0.0.1:3350");
        var local = new PostalDelivery(env, null);
        assertFalse(local.enabled());
        assertEquals("disabled", local.deliver("a@example.invalid", "test"));
        assertNull(local.address(" "));
        assertThrows(Problem.class, () -> local.address("a@example.invalid\r\nBcc:x@example.invalid"));
        env.setProperty("CAPY_ORIGIN", "https://example.invalid");
        env.setProperty("CAPY_POST_GATEWAY", "https://relay.example.invalid");
        env.setProperty("CAPY_POST_SECRET", "fixture");
        env.setProperty("CAPY_QA", "1");
        var qa = new PostalDelivery(env, null);
        assertFalse(qa.enabled());
        assertEquals("failed", qa.deliver("a@example.invalid", "test"));
        assertEquals("none", qa.deliver(null, null));
    }
}
