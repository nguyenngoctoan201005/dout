package com.ecommerce.paymentservice.service;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

@ExtendWith(MockitoExtension.class)
class PaymentServiceTest {

    @Mock
    private JdbcTemplate jdbc;

    private MockRestServiceServer mockServer;
    private PaymentService service;

    @BeforeEach
    void setUp() {
        RestClient.Builder builder = RestClient.builder();
        mockServer = MockRestServiceServer.bindTo(builder).build();
        service = new PaymentService(jdbc, builder,
                "http://order-service:8084/order",
                "http://notification-service:8091/notification",
                "internal-key",
                "secret-key");
    }

    @Test
    void webhookRejectsInvalidHmacSignature() {
        var webhook = new PaymentService.PaymentWebhook(10, "VNP-123", "PAID");
        assertThatThrownBy(() -> service.handleWebhook(webhook, "bad-sig"))
                .isInstanceOf(ResponseStatusException.class)
                .extracting(ex -> ((ResponseStatusException) ex).getStatusCode())
                .isEqualTo(HttpStatus.FORBIDDEN);
    }

    @Test
    @SuppressWarnings("unchecked")
    void webhookWithValidSignatureUpdatesPaymentAndNotifiesOrderService() {
        var webhook = new PaymentService.PaymentWebhook(10, "VNP-123", "PAID");
        String sig = service.computeWebhookSignature(webhook);

        var pending = new PaymentService.Payment(1L, 10, "testuser", "VNPAY", BigDecimal.valueOf(15_000_000),
                "PENDING", null, OffsetDateTime.now(), OffsetDateTime.now());
        var paid = new PaymentService.Payment(1L, 10, "testuser", "VNPAY", BigDecimal.valueOf(15_000_000),
                "PAID", "VNP-123", OffsetDateTime.now(), OffsetDateTime.now());

        when(jdbc.query(contains("where order_id = ?"), any(RowMapper.class), eq(10)))
                .thenReturn(List.of(pending))
                .thenReturn(List.of(paid));

        mockServer.expect(requestTo("http://order-service:8084/order/internal/orders/10/payment-callback"))
                .andExpect(method(HttpMethod.POST))
                .andRespond(withSuccess());
        mockServer.expect(requestTo("http://notification-service:8091/notification/internal/notifications/send"))
                .andExpect(method(HttpMethod.POST))
                .andRespond(withSuccess());

        PaymentService.Payment result = service.handleWebhook(webhook, sig);
        assertThat(result.status()).isEqualTo("PAID");
        assertThat(result.paymentRef()).isEqualTo("VNP-123");
        mockServer.verify();
    }
}
