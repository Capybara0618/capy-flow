package cn.capyflow.studio;

import java.util.List;
import java.util.UUID;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/owner/articles")
class AuthorApi {
    private final ArticleStore store;
    private final Publishing publishing;

    AuthorApi(ArticleStore store, Publishing publishing) { this.store = store; this.publishing = publishing; }

    @GetMapping
    List<Entry> list() { return store.all(); }

    @GetMapping("/{id}")
    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    public Detail detail(@PathVariable UUID id) { return store.detail(id); }

    @GetMapping("/{id}/versions/{number}")
    Draft version(@PathVariable UUID id, @PathVariable int number) { return store.version(id, number); }

    @PutMapping("/{id}")
    ResponseEntity<Saved> save(@PathVariable UUID id, @RequestBody SaveRequest request) {
        var result = publishing.save(id, request);
        return ResponseEntity.status(result.alternative() == null ? 200 : 409).body(result);
    }

    @PostMapping("/{id}/actions")
    Detail action(@PathVariable UUID id, @RequestBody Command command) {
        return publishing.action(id, command);
    }
}
