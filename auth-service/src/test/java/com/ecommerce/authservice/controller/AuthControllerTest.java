package com.ecommerce.authservice.controller;

import com.ecommerce.authservice.config.SsoProperties;
import com.ecommerce.authservice.dto.request.RefreshTokenRequest;
import com.ecommerce.authservice.dto.request.RegisterRequest;
import com.ecommerce.authservice.service.SsoSessionStore;
import com.ecommerce.authservice.service.UserService;
import com.ecommerce.commonlib.exception.BusinessException;
import com.ecommerce.commonlib.keycloak.KeycloakAuthClient;
import com.ecommerce.commonlib.keycloak.KeycloakClientProperties;
import com.ecommerce.commonlib.keycloak.KeycloakTokenResponse;
import com.ecommerce.commonlib.viewmodel.ApiResponse;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.mock.web.MockHttpServletRequest;

import java.net.URI;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class AuthControllerTest {

    @Mock
    private UserService userService;

    @Mock
    private KeycloakAuthClient keycloakAuthClient;

    private KeycloakClientProperties keycloakProperties;
    private SsoProperties ssoProperties;
    private SsoSessionStore ssoSessionStore;
    private AuthController authController;

    @BeforeEach
    void setUp() {
        keycloakProperties = new KeycloakClientProperties();
        keycloakProperties.setServerUrl("http://localhost:8080");
        keycloakProperties.setRealm("test");
        keycloakProperties.setClientId("test-client");

        ssoProperties = new SsoProperties();
        ssoSessionStore = new SsoSessionStore(ssoProperties);
        authController = new AuthController(
                userService, keycloakAuthClient, keycloakProperties, ssoProperties, ssoSessionStore);
    }

    @Test
    void registerShouldDelegateToUserService() {
        RegisterRequest request = new RegisterRequest();
        request.setUsername("newuser");
        request.setPassword("Password1!");
        request.setEmail("new@example.com");
        request.setGender("MALE");
        request.setFullName("New User");

        when(userService.register(any(RegisterRequest.class))).thenReturn(null);

        ApiResponse<Void> response = authController.register(request);

        assertNotNull(response);
        assertTrue(response.success());
        assertEquals("User newuser registered successfully", response.message());
        verify(userService).register(request);
    }

    @Test
    void ssoLoginShouldRedirectWithPkceAndSetHttpOnlyStateCookie() {
        MockHttpServletRequest req = new MockHttpServletRequest("GET", "/auth/api/v1/auth/login");
        ResponseEntity<Void> response = authController.ssoLogin(null, req);

        assertEquals(HttpStatus.FOUND, response.getStatusCode());
        URI location = response.getHeaders().getLocation();
        assertNotNull(location);
        String url = location.toString();
        assertTrue(url.startsWith("http://localhost:8080/realms/test/protocol/openid-connect/auth"));
        assertTrue(url.contains("code_challenge="));
        assertTrue(url.contains("code_challenge_method=S256"));
        String setCookie = response.getHeaders().getFirst(HttpHeaders.SET_COOKIE);
        assertNotNull(setCookie);
        assertTrue(setCookie.contains(AuthController.SSO_STATE_COOKIE + "="));
        assertTrue(setCookie.contains("HttpOnly"));
        assertTrue(setCookie.contains("SameSite=Lax"));
    }

    @Test
    void ssoCallbackShouldVerifyBrowserNonceAndExchangeWithPkceVerifier() {
        SsoSessionStore.CreatedLoginState created = ssoSessionStore.createLoginState("http://localhost:3000/auth/callback");
        KeycloakTokenResponse expectedTokens = new KeycloakTokenResponse("acc", "ref", "Bearer", 300L, 1800L, "openid", "id-tok");
        when(keycloakAuthClient.exchangeAuthorizationCode(eq("auth-code"), eq(ssoProperties.getBackendCallbackUrl()), any()))
                .thenReturn(expectedTokens);

        MockHttpServletRequest req = new MockHttpServletRequest("GET", "/auth/api/v1/auth/callback");
        ResponseEntity<Void> callbackRes = authController.ssoCallback("auth-code", created.state(), null, created.browserNonce(), req);

        assertEquals(HttpStatus.FOUND, callbackRes.getStatusCode());
        String loc = callbackRes.getHeaders().getLocation().toString();
        assertTrue(loc.startsWith("http://localhost:3000/auth/callback?ticket="));
        String ticket = loc.substring(loc.indexOf("ticket=") + "ticket=".length());

        ApiResponse<KeycloakTokenResponse> sessionRes = authController.ssoSession(ticket);
        assertEquals("acc", sessionRes.data().accessToken());
        assertEquals("id-tok", sessionRes.data().idToken());
        // Single-use ticket must fail on replay
        assertThrows(BusinessException.class, () -> authController.ssoSession(ticket));
    }

    @Test
    void ssoCallbackShouldRejectMissingOrMismatchedCsrfCookie() {
        SsoSessionStore.CreatedLoginState created = ssoSessionStore.createLoginState("http://localhost:3000/auth/callback");
        MockHttpServletRequest req = new MockHttpServletRequest("GET", "/auth/api/v1/auth/callback");

        assertThrows(BusinessException.class,
                () -> authController.ssoCallback("auth-code", created.state(), null, "wrong-nonce", req));
    }

    @Test
    void ssoCallbackShouldRejectMissingCodeWithBadRequest() {
        MockHttpServletRequest req = new MockHttpServletRequest("GET", "/auth/api/v1/auth/callback");
        BusinessException ex = assertThrows(BusinessException.class,
                () -> authController.ssoCallback(null, "some-state", null, "nonce", req));
        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatus());
    }

    @Test
    void ssoSessionShouldRejectUnknownTicket() {
        assertThrows(BusinessException.class, () -> authController.ssoSession("bogus-ticket"));
    }

    @Test
    void logoutShouldUseKeycloakAuthClient() {
        RefreshTokenRequest request = new RefreshTokenRequest();
        request.setRefreshToken("refresh-token");

        ApiResponse<Void> res = authController.logout(request);

        assertTrue(res.success());
        verify(keycloakAuthClient).logout("refresh-token");
    }
}
