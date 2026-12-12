package com.ecommerce.authservice.service;

import com.ecommerce.authservice.config.SsoProperties;
import com.ecommerce.commonlib.exception.BusinessException;
import com.ecommerce.commonlib.keycloak.KeycloakTokenResponse;
import org.springframework.stereotype.Component;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.Base64;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Bounded in-memory store for the short-lived secrets of the backend-mediated
 * SSO handshake (PKCE S256 + browser-bound state cookie + single-use ticket).
 */
@Component
public class SsoSessionStore {

    private static final int MAX_ENTRIES = 10_000;
    private static final SecureRandom RANDOM = new SecureRandom();
    private static final Base64.Encoder URL_ENCODER = Base64.getUrlEncoder().withoutPadding();

    private final SsoProperties properties;
    private final ConcurrentHashMap<String, Entry<LoginState>> loginStates = new ConcurrentHashMap<>();
    private final ConcurrentHashMap<String, Entry<KeycloakTokenResponse>> tickets = new ConcurrentHashMap<>();

    public record LoginState(String frontendRedirect, String codeVerifier, String browserNonce) {}

    public record CreatedLoginState(String state, String codeChallenge, String browserNonce) {}

    public SsoSessionStore(SsoProperties properties) {
        this.properties = properties;
    }

    /** Mints a PKCE-enabled {@code state} and browser CSRF binding nonce. */
    public CreatedLoginState createLoginState(String frontendRedirect) {
        purgeExpired();
        enforceCapacity(loginStates);
        String state = randomToken(32);
        String codeVerifier = randomToken(32);
        String browserNonce = randomToken(24);
        String codeChallenge = sha256Base64Url(codeVerifier);
        loginStates.put(state, new Entry<>(
                new LoginState(frontendRedirect, codeVerifier, browserNonce),
                expiry(properties.getStateTtlSeconds())
        ));
        return new CreatedLoginState(state, codeChallenge, browserNonce);
    }

    /** Validates + consumes a {@code state}, verifying browser CSRF binding nonce when present. */
    public LoginState consumeLoginState(String state, String browserNonce) {
        Entry<LoginState> entry = state == null ? null : loginStates.remove(state);
        if (entry == null || entry.expired()) {
            throw BusinessException.unauthorized("sso.state.invalid");
        }
        String expectedNonce = entry.value().browserNonce();
        if (browserNonce == null || !constantTimeEquals(expectedNonce, browserNonce)) {
            throw BusinessException.unauthorized("sso.state.invalid");
        }
        return entry.value();
    }

    /** Best-effort consumption on error redirect without failing hard if already gone. */
    public String consumeFrontendRedirectOnError(String state) {
        Entry<LoginState> entry = state == null ? null : loginStates.remove(state);
        if (entry == null || entry.expired()) {
            return null;
        }
        return entry.value().frontendRedirect();
    }

    /** Stores freshly-minted tokens behind a single-use ticket. */
    public String storeTokens(KeycloakTokenResponse tokens) {
        purgeExpired();
        enforceCapacity(tickets);
        String ticket = randomToken(32);
        tickets.put(ticket, new Entry<>(tokens, expiry(properties.getTicketTtlSeconds())));
        return ticket;
    }

    /** Validates + consumes a ticket, returning the tokens exactly once. */
    public KeycloakTokenResponse consumeTokens(String ticket) {
        Entry<KeycloakTokenResponse> entry = ticket == null ? null : tickets.remove(ticket);
        if (entry == null || entry.expired()) {
            throw BusinessException.unauthorized("sso.ticket.invalid");
        }
        return entry.value();
    }

    private static String randomToken(int byteLength) {
        byte[] buf = new byte[byteLength];
        RANDOM.nextBytes(buf);
        return URL_ENCODER.encodeToString(buf);
    }

    private static String sha256Base64Url(String verifier) {
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256")
                    .digest(verifier.getBytes(StandardCharsets.US_ASCII));
            return URL_ENCODER.encodeToString(digest);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("SHA-256 unavailable", e);
        }
    }

    private static boolean constantTimeEquals(String a, String b) {
        return MessageDigest.isEqual(
                a.getBytes(StandardCharsets.UTF_8),
                b.getBytes(StandardCharsets.UTF_8));
    }

    private static Instant expiry(long seconds) {
        return Instant.now().plusSeconds(seconds);
    }

    private void purgeExpired() {
        Instant now = Instant.now();
        loginStates.values().removeIf(e -> e.expiresAt().isBefore(now));
        tickets.values().removeIf(e -> e.expiresAt().isBefore(now));
    }

    private static void enforceCapacity(ConcurrentHashMap<String, ?> map) {
        if (map.size() >= MAX_ENTRIES) {
            throw BusinessException.serviceUnavailable("error.too.many.requests");
        }
    }

    private record Entry<T>(T value, Instant expiresAt) {
        boolean expired() {
            return expiresAt.isBefore(Instant.now());
        }
    }
}
