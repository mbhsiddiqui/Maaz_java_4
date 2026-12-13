package ca.trios.aether.api;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.MethodParameter;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpInputMessage;
import org.springframework.http.converter.HttpMessageConverter;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.servlet.HandlerInterceptor;
import org.springframework.web.servlet.mvc.method.annotation.RequestBodyAdviceAdapter;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.lang.reflect.Type;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;

@RestControllerAdvice(assignableTypes = ArenaController.class)
public class RequestLimits extends RequestBodyAdviceAdapter implements HandlerInterceptor {
    static final int MAX_BODY_BYTES = 4096;
    private static final Duration WINDOW = Duration.ofMinutes(1);

    abstract static sealed class LimitExceeded extends RuntimeException permits BodyTooLarge, RateExceeded {}

    static final class BodyTooLarge extends LimitExceeded {}

    static final class RateExceeded extends LimitExceeded {
        private final long retryAfterSeconds;

        RateExceeded(long retryAfterSeconds) {
            this.retryAfterSeconds = retryAfterSeconds;
        }

        long retryAfterSeconds() {
            return retryAfterSeconds;
        }
    }

    private final Clock clock;
    private final int postsPerMinute;
    private Instant windowEnd = Instant.MIN;
    private int posts;

    public RequestLimits(Clock clock, @Value("${aether.requests.posts-per-minute}") int postsPerMinute) {
        if (postsPerMinute < 1) {
            throw new IllegalArgumentException("Request rate limit must be positive");
        }
        this.clock = clock;
        this.postsPerMinute = postsPerMinute;
    }

    @Override
    public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler) {
        response.setHeader(HttpHeaders.CACHE_CONTROL, "no-store");
        if ("POST".equals(request.getMethod())) {
            countPost();
        }
        return true;
    }

    private synchronized void countPost() {
        Instant now = clock.instant();
        if (!now.isBefore(windowEnd)) {
            posts = 0;
            windowEnd = now.plus(WINDOW);
        }
        if (posts == postsPerMinute) {
            throw new RateExceeded(Math.ceilDiv(Duration.between(now, windowEnd).toNanos(),
                    Duration.ofSeconds(1).toNanos()));
        }
        posts++;
    }

    @Override
    public boolean supports(MethodParameter parameter, Type type, Class<? extends HttpMessageConverter<?>> converter) {
        return true;
    }

    @Override
    public HttpInputMessage beforeBodyRead(HttpInputMessage input, MethodParameter parameter, Type type,
                                           Class<? extends HttpMessageConverter<?>> converter) throws IOException {
        if (input.getHeaders().getContentLength() > MAX_BODY_BYTES) {
            throw new BodyTooLarge();
        }
        byte[] bytes = input.getBody().readNBytes(MAX_BODY_BYTES + 1);
        if (bytes.length > MAX_BODY_BYTES) {
            throw new BodyTooLarge();
        }
        return new HttpInputMessage() {
            @Override
            public InputStream getBody() {
                return new ByteArrayInputStream(bytes);
            }

            @Override
            public HttpHeaders getHeaders() {
                return input.getHeaders();
            }
        };
    }
}
