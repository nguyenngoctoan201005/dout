package com.ecommerce.authservice.config;

import com.ecommerce.commonlib.constants.ApiPaths;
import com.ecommerce.commonlib.exception.ErrorCode;
import com.ecommerce.commonlib.security.BaseSecurityConfig;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationConverter;
import org.springframework.security.web.SecurityFilterChain;

@Configuration
public class SecurityConfig {

    private static final String[] PUBLIC_ENDPOINTS = {
            "/v3/api-docs/**", "/swagger-ui/**", "/swagger-resources/**",
            "/actuator/health", "/actuator/health/**", "/actuator/info", "/actuator/prometheus",
            ApiPaths.AUTH + "/signup",
            // SSO (backend-mediated Authorization Code + PKCE flow)
            ApiPaths.AUTH + "/login",
            ApiPaths.AUTH + "/callback",
            ApiPaths.AUTH + "/session",
            ApiPaths.AUTH + "/refresh",
            ApiPaths.AUTH + "/logout",
            ApiPaths.AUTH + "/logout-url"
    };

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http,
                                                   JwtAuthenticationConverter jwtAuthenticationConverter) throws Exception {
        http
                .cors(Customizer.withDefaults())
                .csrf(AbstractHttpConfigurer::disable)
                .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .authorizeHttpRequests(auth -> auth
                        .requestMatchers(PUBLIC_ENDPOINTS).permitAll()
                        .anyRequest().authenticated())
                .exceptionHandling(ex -> ex
                        .authenticationEntryPoint((req, res, authEx) ->
                                BaseSecurityConfig.writeError(res, HttpServletResponse.SC_UNAUTHORIZED, ErrorCode.UNAUTHORIZED, req.getRequestURI()))
                        .accessDeniedHandler((req, res, deniedEx) ->
                                BaseSecurityConfig.writeError(res, HttpServletResponse.SC_FORBIDDEN, ErrorCode.FORBIDDEN, req.getRequestURI())))
                .oauth2ResourceServer(oauth2 -> oauth2
                        .jwt(jwt -> jwt.jwtAuthenticationConverter(jwtAuthenticationConverter)));
        return http.build();
    }
}
