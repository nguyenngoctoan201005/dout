package com.ecommerce.commonlib.web.filter;

import com.ecommerce.commonlib.constants.MdcKey;
import com.ecommerce.commonlib.web.util.RequestUtils;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.slf4j.MDC;
import org.springframework.core.Ordered;
import org.springframework.lang.NonNull;
import org.springframework.util.AntPathMatcher;
import org.springframework.web.filter.OncePerRequestFilter;
import org.springframework.web.util.ContentCachingRequestWrapper;
import org.springframework.web.util.ContentCachingResponseWrapper;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Pattern;

/**
 * Logs every HTTP request/response for servlet-stack services (virtual thread compatible).
 *
 * <p>Sensitive query parameters (such as OIDC {@code code}, {@code state}, {@code ticket}, tokens)
 * and sensitive JSON body fields ({@code password}, {@code refreshToken}, PII) are redacted, and
 * control characters are stripped to prevent log injection.</p>
 */
@RequiredArgsConstructor
public class HttpLoggingFilter extends OncePerRequestFilter implements Ordered {

    private static final Logger log = LoggerFactory.getLogger(HttpLoggingFilter.class);

    private static final AntPathMatcher PATH_MATCHER = new AntPathMatcher();
    private static final List<String> SKIP_PATHS = List.of(
            "/actuator/health/**", "/actuator/health",
            "/actuator/info", "/actuator/prometheus"
    );
    private static final Set<String> SENSITIVE_QUERY_KEYS = Set.of(
            "code", "state", "ticket", "token", "access_token", "refresh_token",
            "id_token", "password", "secret", "key"
    );
    private static final Pattern SENSITIVE_JSON_FIELD = Pattern.compile(
            "(\"(?:password|oldPassword|newPassword|confirmPassword|refreshToken|accessToken|idToken|token|secret|phone|phoneNumber|address|email)\"\\s*:\\s*\")([^\"]*)(\")",
            Pattern.CASE_INSENSITIVE
    );
    private static final int MAX_HEADER_LOG_LENGTH = 200;

    private final HttpLogProperties props;

    @Override
    public int getOrder() {
        return Ordered.HIGHEST_PRECEDENCE + 1;
    }

    @Override
    protected boolean shouldNotFilter(@NonNull HttpServletRequest request) {
        String servletPath = request.getServletPath();
        String path = (servletPath != null && !servletPath.isEmpty()) ? servletPath : request.getRequestURI();
        return SKIP_PATHS.stream().anyMatch(p -> PATH_MATCHER.match(p, path));
    }

    @Override
    protected void doFilterInternal(@NonNull HttpServletRequest request,
                                    @NonNull HttpServletResponse response,
                                    @NonNull FilterChain chain) throws ServletException, IOException {
        boolean captureReqBody = props.getRequest().isEnabled() && props.getRequest().isIncludeBody();
        boolean captureResBody = props.getResponse().isEnabled() && props.getResponse().isIncludeBody();

        ContentCachingRequestWrapper reqWrapper = captureReqBody
                ? new ContentCachingRequestWrapper(request, props.getRequest().getMaxBodyBytes())
                : null;
        ContentCachingResponseWrapper resWrapper = captureResBody
                ? new ContentCachingResponseWrapper(response)
                : null;

        HttpServletRequest reqToPass = reqWrapper != null ? reqWrapper : request;
        HttpServletResponse resToPass = resWrapper != null ? resWrapper : response;

        long startNanos = System.nanoTime();
        try {
            chain.doFilter(reqToPass, resToPass);
        } finally {
            long durationMs = (System.nanoTime() - startNanos) / 1_000_000L;
            writeLine(request, resToPass.getStatus(), durationMs,
                    reqWrapper != null ? reqWrapper.getContentAsByteArray() : null,
                    resWrapper != null ? resWrapper.getContentAsByteArray() : null);
            if (resWrapper != null) {
                resWrapper.copyBodyToResponse();
            }
        }
    }

    private void writeLine(HttpServletRequest req,
                           int status,
                           long durationMs,
                           byte[] requestBody,
                           byte[] responseBody) {
        String ip      = sanitize(RequestUtils.getClientIp(req), 64);
        String corrId  = sanitize(MDC.get(MdcKey.CORRELATION_ID), 128);
        String ua      = sanitize(req.getHeader("User-Agent"), MAX_HEADER_LOG_LENGTH);
        String referer = sanitize(req.getHeader("Referer"), MAX_HEADER_LOG_LENGTH);

        StringBuilder sb = new StringBuilder()
                .append(buildPath(req))
                .append(" | ").append(req.getMethod())
                .append(" | ").append(status)
                .append(" | ").append(durationMs).append("ms")
                .append(" | ip=").append(ip != null ? ip : "-")
                .append(" | ua=").append(ua != null ? ua : "-")
                .append(" | corrId=").append(corrId != null ? corrId : "-");

        if (referer != null && !referer.isBlank()) {
            sb.append(" | referer=").append(referer);
        }

        if (requestBody != null && requestBody.length > 0) {
            appendBody(sb, "req", requestBody, props.getRequest().getMaxBodyBytes());
        }
        if (responseBody != null && responseBody.length > 0) {
            appendBody(sb, "res", responseBody, props.getResponse().getMaxBodyBytes());
        }

        String line = sb.toString();
        if (status >= 500) {
            log.error(line);
        } else if (status >= 400) {
            log.warn(line);
        } else {
            log.info(line);
        }
    }

    static String buildPath(HttpServletRequest req) {
        String uri = sanitize(req.getRequestURI(), 512);
        if (uri == null) {
            uri = "";
        }
        String path = uri.startsWith("/") ? uri.substring(1) : uri;
        String query = req.getQueryString();
        return query != null ? path + "?" + redactQuery(query) : path;
    }

    static String redactQuery(String query) {
        String[] pairs = query.split("&");
        StringBuilder out = new StringBuilder(query.length());
        for (int i = 0; i < pairs.length; i++) {
            if (i > 0) {
                out.append('&');
            }
            String pair = pairs[i];
            int eq = pair.indexOf('=');
            String key = eq >= 0 ? pair.substring(0, eq) : pair;
            String safeKey = sanitize(key, 64);
            if (safeKey != null && SENSITIVE_QUERY_KEYS.contains(safeKey.toLowerCase(Locale.ROOT))) {
                out.append(safeKey).append("=[REDACTED]");
            } else {
                out.append(sanitize(pair, 256));
            }
        }
        return out.toString();
    }

    static String redactBody(String content) {
        return SENSITIVE_JSON_FIELD.matcher(content).replaceAll("$1[REDACTED]$3");
    }

    private static void appendBody(StringBuilder sb, String label, byte[] body, int maxBytes) {
        int len = Math.min(body.length, maxBytes);
        String content = new String(body, 0, len, StandardCharsets.UTF_8)
                .replaceAll("[\\r\\n\\p{Cntrl}]+", " ")
                .replaceAll("\\s+", " ")
                .trim();
        sb.append(" | ").append(label).append("=").append(redactBody(content));
        if (body.length > maxBytes) {
            sb.append("...[truncated]");
        }
    }

    private static String sanitize(String raw, int maxLen) {
        if (raw == null) {
            return null;
        }
        String cleaned = raw.replaceAll("[\\r\\n\\p{Cntrl}]+", " ").trim();
        return cleaned.length() > maxLen ? cleaned.substring(0, maxLen) : cleaned;
    }
}
