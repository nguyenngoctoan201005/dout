package com.ecommerce.authservice.controller;

import com.ecommerce.authservice.config.SsoProperties;
import com.ecommerce.authservice.dto.request.RefreshTokenRequest;
import com.ecommerce.authservice.dto.request.RegisterRequest;
import com.ecommerce.authservice.service.SsoSessionStore;
import com.ecommerce.authservice.service.UserService;
import com.ecommerce.commonlib.constants.ApiPaths;
import com.ecommerce.commonlib.exception.BusinessException;
import com.ecommerce.commonlib.keycloak.KeycloakAuthClient;
import com.ecommerce.commonlib.keycloak.KeycloakClientProperties;
import com.ecommerce.commonlib.keycloak.KeycloakTokenResponse;
import com.ecommerce.commonlib.viewmodel.ApiResponse;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseCookie;
import org.springframework.http.ResponseEntity;
import org.springframework.util.StringUtils;
import org.springframework.web.bind.annotation.CookieValue;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.util.UriComponentsBuilder;

import java.net.URI;
import java.time.Duration;
import java.util.Map;

@RestController
@RequestMapping(ApiPaths.AUTH)
@RequiredArgsConstructor
public class AuthController {

    public static final String SSO_STATE_COOKIE = "DUOT_SSO_STATE";

    private final UserService userService;
    private final KeycloakAuthClient keycloakAuthClient;
    private final KeycloakClientProperties keycloakProperties;
    private final SsoProperties ssoProperties;
    private final SsoSessionStore ssoSessionStore;

    @PostMapping("/signup")
    public ApiResponse<Void> register(@Valid @RequestBody RegisterRequest request) {
        userService.register(request);
        return ApiResponse.message("User " + request.getUsername() + " registered successfully");
    }

    /**
     * Step 1. Browser hits this; we mint a PKCE S256 challenge + browser-bound
     * HttpOnly SameSite=Lax state cookie and 302 to Keycloak.
     */
    @GetMapping("/login")
    public ResponseEntity<Void> ssoLogin(
            @RequestParam(value = "redirect_uri", required = false) String redirectUri,
            HttpServletRequest request) {
        String frontendRedirect = resolveFrontendRedirect(redirectUri);
        SsoSessionStore.CreatedLoginState created = ssoSessionStore.createLoginState(frontendRedirect);

        String authorizeUrl = UriComponentsBuilder.fromUriString(keycloakProperties.authorizationEndpoint())
                .queryParam("client_id", keycloakProperties.getClientId())
                .queryParam("response_type", "code")
                .queryParam("scope", ssoProperties.getScope())
                .queryParam("redirect_uri", ssoProperties.getBackendCallbackUrl())
                .queryParam("state", created.state())
                .queryParam("code_challenge", created.codeChallenge())
                .queryParam("code_challenge_method", "S256")
                .build()
                .encode()
                .toUriString();

        ResponseCookie cookie = ResponseCookie.from(SSO_STATE_COOKIE, created.browserNonce())
                .httpOnly(true)
                .secure(isSecureRequest(request))
                .sameSite("Lax")
                .path("/")
                .maxAge(Duration.ofSeconds(ssoProperties.getStateTtlSeconds()))
                .build();

        return ResponseEntity.status(HttpStatus.FOUND)
                .header(HttpHeaders.SET_COOKIE, cookie.toString())
                .location(URI.create(authorizeUrl))
                .build();
    }

    /**
     * Step 2. Keycloak redirects here with {@code code}. We verify both {@code state}
     * and the browser-bound CSRF cookie, exchange {@code code} + PKCE {@code code_verifier},
     * stash tokens behind a single-use ticket, and redirect back to the frontend.
     */
    @GetMapping("/callback")
    public ResponseEntity<Void> ssoCallback(
            @RequestParam(value = "code", required = false) String code,
            @RequestParam(value = "state", required = false) String state,
            @RequestParam(value = "error", required = false) String error,
            @CookieValue(value = SSO_STATE_COOKIE, required = false) String browserNonce,
            HttpServletRequest request) {

        ResponseCookie clearCookie = ResponseCookie.from(SSO_STATE_COOKIE, "")
                .httpOnly(true)
                .secure(isSecureRequest(request))
                .sameSite("Lax")
                .path("/")
                .maxAge(Duration.ZERO)
                .build();

        if (StringUtils.hasText(error)) {
            String target = ssoSessionStore.consumeFrontendRedirectOnError(state);
            if (!StringUtils.hasText(target)) {
                target = ssoProperties.getDefaultFrontendRedirect();
            }
            String safeError = sanitizeErrorCode(error);
            return redirectTo(appendQuery(target, "error", safeError), clearCookie);
        }

        if (!StringUtils.hasText(code)) {
            throw BusinessException.badRequest("sso.code.missing");
        }

        SsoSessionStore.LoginState loginState = ssoSessionStore.consumeLoginState(state, browserNonce);
        KeycloakTokenResponse tokens = keycloakAuthClient.exchangeAuthorizationCode(
                code, ssoProperties.getBackendCallbackUrl(), loginState.codeVerifier());
        String ticket = ssoSessionStore.storeTokens(tokens);

        return redirectTo(appendQuery(loginState.frontendRedirect(), "ticket", ticket), clearCookie);
    }

    /** Step 3. Frontend swaps the single-use ticket for tokens. */
    @GetMapping("/session")
    public ApiResponse<KeycloakTokenResponse> ssoSession(@RequestParam("ticket") String ticket) {
        return ApiResponse.ok(ssoSessionStore.consumeTokens(ticket));
    }

    @PostMapping("/refresh")
    public ApiResponse<KeycloakTokenResponse> refreshToken(@Valid @RequestBody RefreshTokenRequest request) {
        return ApiResponse.ok(keycloakAuthClient.refreshToken(request.getRefreshToken()));
    }

    @PostMapping("/logout")
    public ApiResponse<Void> logout(@Valid @RequestBody RefreshTokenRequest request) {
        keycloakAuthClient.logout(request.getRefreshToken());
        return ApiResponse.message("Logout successful");
    }

    /** Returns an allow-listed RP-initiated Keycloak end-session URL for browser logout. */
    @GetMapping("/logout-url")
    public ApiResponse<Map<String, String>> logoutUrl(
            @RequestParam(value = "post_logout_redirect_uri", required = false) String postLogoutRedirectUri,
            @RequestParam(value = "id_token_hint", required = false) String idTokenHint) {
        String safeRedirect = resolvePostLogoutRedirect(postLogoutRedirectUri);
        UriComponentsBuilder builder = UriComponentsBuilder.fromUriString(keycloakProperties.endSessionEndpoint())
                .queryParam("client_id", keycloakProperties.getClientId())
                .queryParam("post_logout_redirect_uri", safeRedirect);
        if (StringUtils.hasText(idTokenHint)) {
            builder.queryParam("id_token_hint", idTokenHint);
        }
        return ApiResponse.ok(Map.of("url", builder.build().encode().toUriString()));
    }

    private String resolveFrontendRedirect(String requested) {
        if (StringUtils.hasText(requested) && ssoProperties.getAllowedRedirectUris().contains(requested)) {
            return requested;
        }
        return ssoProperties.getDefaultFrontendRedirect();
    }

    private String resolvePostLogoutRedirect(String requested) {
        if (StringUtils.hasText(requested)) {
            for (String allowed : ssoProperties.getAllowedRedirectUris()) {
                URI allowedUri = URI.create(allowed);
                String origin = allowedUri.getScheme() + "://" + allowedUri.getAuthority();
                if (requested.equals(origin) || requested.startsWith(origin + "/")) {
                    return requested;
                }
            }
        }
        URI defaultUri = URI.create(ssoProperties.getDefaultFrontendRedirect());
        return defaultUri.getScheme() + "://" + defaultUri.getAuthority();
    }

    private static boolean isSecureRequest(HttpServletRequest request) {
        if (request == null) {
            return false;
        }
        if (request.isSecure()) {
            return true;
        }
        String proto = request.getHeader("X-Forwarded-Proto");
        return "https".equalsIgnoreCase(proto);
    }

    private static String sanitizeErrorCode(String error) {
        String cleaned = error.replaceAll("[^a-zA-Z0-9._-]", "");
        return cleaned.isEmpty() ? "sso_failed" : cleaned.substring(0, Math.min(cleaned.length(), 64));
    }

    private static ResponseEntity<Void> redirectTo(String url, ResponseCookie cookie) {
        return ResponseEntity.status(HttpStatus.FOUND)
                .header(HttpHeaders.SET_COOKIE, cookie.toString())
                .location(URI.create(url))
                .build();
    }

    private static String appendQuery(String url, String key, String value) {
        return UriComponentsBuilder.fromUriString(url).queryParam(key, value).build().encode().toUriString();
    }
}
