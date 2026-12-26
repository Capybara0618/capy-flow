package cn.capyflow.studio;

import java.util.Map;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;

final class Problem extends RuntimeException {
    final int status;
    Problem(int status, String message) { super(message); this.status = status; }
    static Problem invalid(String message) { return new Problem(422, message); }
    static Problem missing() { return new Problem(404, "内容不存在或已撤下"); }
    static Problem changed() { return new Problem(409, "这篇文章已有变化，请核对最新版本"); }
}

@RestControllerAdvice
class Problems {
    @ExceptionHandler(Problem.class)
    ResponseEntity<?> handle(Problem error) {
        return ResponseEntity.status(error.status).body(Map.of("message", error.getMessage()));
    }

    @ExceptionHandler({HttpMessageNotReadableException.class, MethodArgumentTypeMismatchException.class})
    ResponseEntity<?> invalidRequest() {
        return ResponseEntity.badRequest().body(Map.of("message", "请检查提交的内容和时间"));
    }
}
