package com.ecommerce.warrantyservice.service;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;
import org.springframework.web.server.ResponseStatusException;

import java.time.OffsetDateTime;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

@ExtendWith(MockitoExtension.class)
class WarrantyServiceTest {

    @Mock
    private JdbcTemplate jdbc;

    private MockRestServiceServer mockServer;
    private WarrantyService service;

    @BeforeEach
    void setUp() {
        RestClient.Builder builder = RestClient.builder();
        mockServer = MockRestServiceServer.bindTo(builder).build();
        service = new WarrantyService(jdbc, builder,
                "http://order-service:8084/order",
                "http://notification-service:8091/notification",
                "internal-key");
    }

    @Test
    @SuppressWarnings("unchecked")
    void createVerifiesOrderViaOrderServiceAndCreatesClaim() {
        mockServer.expect(requestTo("http://order-service:8084/order/internal/orders/10/verify-item?owner=u1&productId=2"))
                .andExpect(method(HttpMethod.GET))
                .andRespond(withSuccess(
                        "{\"productTitle\":\"ThinkPad E14\",\"completedAt\":\"2026-12-01T10:00:00Z\",\"customerName\":\"Alice\",\"phone\":\"0900000000\"}",
                        MediaType.APPLICATION_JSON));
        mockServer.expect(requestTo("http://notification-service:8091/notification/internal/notifications/send"))
                .andExpect(method(HttpMethod.POST))
                .andRespond(withSuccess());

        var created = new WarrantyService.Claim(5, 10, 2, "ThinkPad E14", "Fan noise", "SUBMITTED",
                null, "Alice", "0900000000", OffsetDateTime.now(), "SN-123");
        when(jdbc.query(contains("insert into laptop_warranties"), any(RowMapper.class),
                eq("u1"), eq(10), eq(2), eq("ThinkPad E14"), eq("Alice"), eq("0900000000"), eq("Fan noise"), eq("SN-123")))
                .thenReturn(List.of(5));
        when(jdbc.query(contains("where id = ?"), any(RowMapper.class), eq(5))).thenReturn(List.of(created));

        WarrantyService.Claim result = service.create("u1", 10, 2, "Fan noise", "SN-123");
        assertThat(result.id()).isEqualTo(5);
        assertThat(result.serialNumber()).isEqualTo("SN-123");
        mockServer.verify();
    }

    @Test
    @SuppressWarnings("unchecked")
    void updateRejectsInvalidTransitionJump() {
        var existing = new WarrantyService.Claim(1, 10, 2, "ThinkPad", "Fan noise", "SUBMITTED",
                "old", "Alice", "0900000000", OffsetDateTime.now(), null);
        when(jdbc.query(contains("where id = ?"), any(RowMapper.class), eq(1))).thenReturn(List.of(existing));

        assertThatThrownBy(() -> service.update(1, "RESOLVED", "skip"))
                .isInstanceOf(ResponseStatusException.class)
                .extracting(ex -> ((ResponseStatusException) ex).getStatusCode())
                .isEqualTo(HttpStatus.CONFLICT);
    }
}
