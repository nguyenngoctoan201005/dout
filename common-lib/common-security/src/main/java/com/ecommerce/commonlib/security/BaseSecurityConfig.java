package com.ecommerce.commonlib.security;

import com.ecommerce.commonlib.exception.ErrorCode;
import com.ecommerce.commonlib.i18n.Messages;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.boot.autoconfigure.condition.ConditionalOnMissingBean;
import org.springframework.context.annotation.Bean;
import org.springframework.http.MediaType;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationConverter;
import org.springframework.security.web.SecurityFilterChain;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.time.Instant;

/**
 * Default {@link SecurityFilterChain} for every resource-server in the platform.
 *
 * <p>Behavior:</p>
 * <ul>
 *   <li>CORS enabled via {@link Customizer#withDefaults()} so Spring Security honors MVC/CORS configuration</li>
 *   <li>CSRF disabled (stateless JWT auth)</li>
 *   <li>{@code SessionCreationPolicy.STATELESS}</li>
 *   <li>{@link SecurityProperties#resolvedPublicPaths()} permitted</li>
 *   <li>Everything else requires authentication, verified by OAuth2 resource server</li>
 *   <li>Authorities mapped via {@link KeycloakRealmRoleConverter}</li>
 *   <li>Canonical JSON envelopes returned on filter-chain 401/403 responses</li>
 * </ul>
 */
public class BaseSecurityConfig {

    private final SecurityProperties properties;

    public BaseSecurityConfig(SecurityProperties properties) {
        this.properties = properties;
    }

    @Bean
    @ConditionalOnMissingBean(SecurityFilterChain.class)
    public SecurityFilterChain securityFilterChain(HttpSecurity http,
                                                   JwtAuthenticationConverter converter) throws Exception {
        http.cors(Customizer.withDefaults());
        if (properties.csrfDisabled()) {
            http.csrf(AbstractHttpConfigurer::disable);
        }
        if (properties.statelessSession()) {
            http.sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS));
        }
        http.authorizeHttpRequests(auth -> auth
                        .requestMatchers(properties.resolvedPublicPaths().toArray(new String[0])).permitAll()
                        .anyRequest().authenticated())
                .exceptionHandling(ex -> ex
                        .authenticationEntryPoint((req, res, authEx) ->
                                writeError(res, HttpServletResponse.SC_UNAUTHORIZED, ErrorCode.UNAUTHORIZED, req.getRequestURI()))
                        .accessDeniedHandler((req, res, deniedEx) ->
                                writeError(res, HttpServletResponse.SC_FORBIDDEN, ErrorCode.FORBIDDEN, req.getRequestURI())))
                .oauth2ResourceServer(oauth2 -> oauth2.jwt(jwt -> jwt.jwtAuthenticationConverter(converter)));
        return http.build();
    }

    @Bean
    @ConditionalOnMissingBean(JwtAuthenticationConverter.class)
    public JwtAuthenticationConverter jwtAuthenticationConverter() {
        JwtAuthenticationConverter converter = new JwtAuthenticationConverter();
        converter.setJwtGrantedAuthoritiesConverter(new KeycloakRealmRoleConverter());
        return converter;
    }

    public static void writeError(HttpServletResponse response, int status, ErrorCode errorCode, String path) throws IOException {
        if (response.isCommitted()) {
            return;
        }
        response.setStatus(status);
        response.setCharacterEncoding(StandardCharsets.UTF_8.name());
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        String message = Messages.get(errorCode.getMessageKey());
        String json = "{\"success\":false,\"code\":\"" + escapeJson(errorCode.getCode())
                + "\",\"message\":\"" + escapeJson(message)
                + "\",\"path\":\"" + escapeJson(path)
                + "\",\"timestamp\":\"" + Instant.now() + "\"}";
        response.getWriter().write(json);
    }

    private static String escapeJson(String value) {
        if (value == null) {
            return "";
        }
        StringBuilder out = new StringBuilder(value.length());
        for (int i = 0; i < value.length(); i++) {
            char c = value.charAt(i);
            switch (c) {
                case '"' -> out.append("\\\"");
                case '\\' -> out.append("\\\\");
                case '\b' -> out.append("\\b");
                case '\f' -> out.append("\\f");
                case '\n' -> out.append("\\n");
                case '\r' -> out.append("\\r");
                case '\t' -> out.append("\\t");
                default -> {
                    if (c < 0x20) {
                        out.append(String.format("\\u%04x", (int) c));
                    } else {
                        out.append(c);
                    }
                }
            }
        }
        return out.toString();
    }
}
