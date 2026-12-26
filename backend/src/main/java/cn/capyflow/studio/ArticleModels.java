package cn.capyflow.studio;

import java.time.Instant;
import java.util.List;
import java.util.Set;
import java.util.UUID;

record Draft(String title, String body, String category, String excerpt, String tags) {
    void check() {
        checkField(title, 120, "标题");
        checkField(body, 150000, "正文");
        checkField(excerpt, 300, "摘要");
        checkField(tags, 160, "标签");
        if (category == null || !Set.of("tech", "project", "essay", "review").contains(category)) {
            throw Problem.invalid("请选择文章分类");
        }
    }

    private static void checkField(String value, int max, String label) {
        if (value == null || value.codePointCount(0, value.length()) > max)
            throw Problem.invalid(label + "不能超过 " + max + " 个字");
        if (value.codePoints().anyMatch(c -> (c < 32 && c != 9 && c != 10 && c != 13) ||
                c == 0xfffe || c == 0xffff || c >= 0xd800 && c <= 0xdfff))
            throw Problem.invalid(label + "含有无法保存的字符");
    }

    void checkPublication() {
        check();
        if (title.isBlank() || body.isBlank()) throw Problem.invalid("请填写标题和正文再发布");
    }
}

record SaveRequest(long stamp, UUID requestId, Draft draft, Boolean imported) {
    boolean isImport() { return Boolean.TRUE.equals(imported); }
}
record Command(long stamp, String action, Integer number, Instant at, Boolean pin) {
    boolean wantsPin() { return Boolean.TRUE.equals(pin); }
}
record Entry(UUID id, String slug, long stamp, int draftNo, Integer liveNo, Integer scheduledNo,
             Instant publishAt, boolean scheduledPin, boolean pinned, Instant firstPublishedAt,
             Instant modifiedAt, Instant trashedAt, String title, String category, String excerpt,
             String publicTitle, String scheduledTitle) {}
record Version(int number, String title, String source, Instant createdAt) {}
record Detail(Entry entry, Draft draft, List<Version> history) {}
record Saved(Detail current, Integer alternative) {}
record Summary(String slug, String title, String category, String date, String excerpt) {}
record SearchItem(String slug, String title, String category, String date, String excerpt, String text) {}
record PublicStory(Summary story, String body, String tags, Summary newer, Summary older) {}
