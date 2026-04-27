package com.myapps.healthcare.config;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.lang.NonNull;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;

/**
 * Simple in-memory rate limiter for sensitive auth endpoints.
 * Uses a fixed-window counter per client IP, resetting every 60 seconds.
 */
@Component
public class RateLimitingFilter extends OncePerRequestFilter {

    private static final int LOGIN_LIMIT = 10;          // 10 attempts per minute
    private static final int REGISTER_LIMIT = 5;        // 5 per minute
    private static final int FORGOT_PASSWORD_LIMIT = 3; // 3 per minute
    private static final long WINDOW_MS = 60_000L;      // 1-minute window

    private final Map<String, WindowCounter> counters = new ConcurrentHashMap<>();

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        String path = request.getServletPath();
        // NOTE: context-path=/api is stripped before filter
        return !path.equals("/auth/login")
            && !path.startsWith("/auth/register")
            && !path.equals("/auth/forgot-password");
    }

    @Override
    protected void doFilterInternal(
            @NonNull HttpServletRequest request,
            @NonNull HttpServletResponse response,
            @NonNull FilterChain filterChain
    ) throws ServletException, IOException {

        String clientIp = getClientIp(request);
        String path = request.getServletPath();
        int limit = getLimit(path);

        String key = clientIp + ":" + path;
        WindowCounter counter = counters.compute(key, (k, existing) -> {
            long now = System.currentTimeMillis();
            if (existing == null || now - existing.windowStart > WINDOW_MS) {
                return new WindowCounter(now);
            }
            return existing;
        });

        int current = counter.count.incrementAndGet();
        if (current > limit) {
            response.setStatus(429);
            response.setContentType("application/json");
            response.setHeader("Retry-After", "60");
            response.getWriter().write("{\"status\":\"TOO_MANY_REQUESTS\",\"message\":\"Rate limit exceeded. Try again later.\"}");
            return;
        }

        filterChain.doFilter(request, response);
    }

    private int getLimit(String path) {
        if (path.equals("/auth/login")) return LOGIN_LIMIT;
        if (path.startsWith("/auth/register")) return REGISTER_LIMIT;
        return FORGOT_PASSWORD_LIMIT; // forgot-password
    }

    private String getClientIp(HttpServletRequest request) {
        String xff = request.getHeader("X-Forwarded-For");
        if (xff != null && !xff.isBlank()) {
            return xff.split(",")[0].trim();
        }
        return request.getRemoteAddr();
    }

    private static class WindowCounter {
        final long windowStart;
        final AtomicInteger count = new AtomicInteger(0);

        WindowCounter(long windowStart) {
            this.windowStart = windowStart;
        }
    }
}
