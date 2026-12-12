package com.ecommerce.commonlib.security;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

import java.util.List;

/**
 * Per-service security configuration bound from {@code ecommerce.security.*}.
 *
 * <p>Endpoint allow-lists live here (not hardcoded inside {@code BaseSecurityConfig})
 * so each service decides which routes are public. The defaults open the actuator
 * health/info endpoints and OpenAPI documentation only — everything else is denied.</p>
 */
@ConfigurationProperties(prefix = "ecommerce.security")
public record SecurityProperties(
        @DefaultValue("true") boolean enabled,
        List<String> publicPaths,
        @DefaultValue("true") boolean csrfDisabled,
        @DefaultValue("true") boolean statelessSession
) {

    private static final List<String> ALWAYS_PUBLIC = List.of(
            "/actuator/health",
            "/actuator/health/**",
            "/actuator/info",
            "/actuator/prometheus",
            "/v3/api-docs/**",
            "/swagger-ui/**",
            "/swagger-resources/**"
    );

    public SecurityProperties {
        if (publicPaths == null) {
            publicPaths = List.of();
        }
    }

    /**
     * Effective allow-list = service-provided paths ∪ platform-wide unconditionally public paths.
     */
    public List<String> resolvedPublicPaths() {
        return java.util.stream.Stream
                .concat(ALWAYS_PUBLIC.stream(), publicPaths.stream())
                .distinct()
                .toList();
    }
}
