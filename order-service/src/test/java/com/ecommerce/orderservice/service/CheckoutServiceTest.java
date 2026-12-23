package com.ecommerce.orderservice.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import io.github.resilience4j.circuitbreaker.CircuitBreakerRegistry;
import io.github.resilience4j.retry.RetryRegistry;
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
import org.springframework.transaction.support.TransactionCallback;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.client.RestClient;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withStatus;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

@ExtendWith(MockitoExtension.class)
class CheckoutServiceTest {

    @Mock
    private JdbcTemplate jdbc;

    @Mock
    private TransactionTemplate transactions;

    private MockRestServiceServer mockServer;
    private CheckoutService service;
    private ObjectMapper objectMapper;

    @BeforeEach
    void setUp() {
        objectMapper = new ObjectMapper();
        RestClient.Builder builder = RestClient.builder();
        mockServer = MockRestServiceServer.bindTo(builder).build();
        service = new CheckoutService(
                jdbc, transactions, objectMapper, builder,
                CircuitBreakerRegistry.ofDefaults(),
                RetryRegistry.ofDefaults(),
                "http://inventory-service:8085/inventory",
                "http://promotion-service:8087/promotion",
                "http://payment-service:8089/payment",
                "http://notification-service:8091/notification",
                "test-internal-key"
        );
    }

    @Test
    void placeRejectsDuplicateProductIdsBeforeTouchingDb() {
        var req = new CheckoutService.Request("Alice", "0900000000", "Hanoi", null,
                List.of(new CheckoutService.Item(1, 1), new CheckoutService.Item(1, 2)));

        assertThatThrownBy(() -> service.place("user-1", UUID.randomUUID(), req))
                .isInstanceOf(ResponseStatusException.class)
                .extracting(ex -> ((ResponseStatusException) ex).getStatusCode())
                .isEqualTo(HttpStatus.BAD_REQUEST);

        verifyNoInteractions(jdbc);
    }

    @Test
    void placeRejectsUnsupportedPaymentMethod() {
        var req = new CheckoutService.Request("Alice", "0900000000", "Hanoi", null,
                List.of(new CheckoutService.Item(1, 1)), "CRYPTO", null);

        assertThatThrownBy(() -> service.place("user-1", UUID.randomUUID(), req))
                .isInstanceOf(ResponseStatusException.class)
                .extracting(ex -> ((ResponseStatusException) ex).getStatusCode())
                .isEqualTo(HttpStatus.BAD_REQUEST);
    }

    @Test
    @SuppressWarnings("unchecked")
    void placeOrchestratesInventoryPromotionPaymentAndNotificationServices() throws Exception {
        UUID reqId = UUID.randomUUID();
        UUID resId = UUID.randomUUID();
        var req = new CheckoutService.Request("Alice", "0900000000", "Hanoi", "note",
                List.of(new CheckoutService.Item(10, 2)), "COD", "DUOT10");
        String payload = objectMapper.writeValueAsString(req);

        when(transactions.execute(any())).thenAnswer(inv -> ((TransactionCallback<?>) inv.getArgument(0)).doInTransaction(null));
        when(jdbc.queryForObject(contains("select id from laptop_orders"), eq(Integer.class), eq("u1"), eq(reqId)))
                .thenReturn(7);

        var placedOrder = new CheckoutService.Order(7, OffsetDateTime.now(), "note",
                BigDecimal.valueOf(19_000_000), "PLACED", "Alice", "0900000000", "Hanoi",
                List.of(new CheckoutService.Line(10, 2, "ThinkPad", BigDecimal.valueOf(10_000_000))),
                "COD", "UNPAID", "DUOT10", BigDecimal.valueOf(1_000_000), BigDecimal.ZERO, null);

        when(jdbc.query(contains("for update"), any(RowMapper.class), eq(7)))
                .thenAnswer(inv -> List.of(createPendingRow(inv.getArgument(1), 7, "u1", resId, "RESERVING", payload, "COD", "DUOT10")));
        when(jdbc.queryForObject(contains("select * from laptop_orders where id = ?"), any(RowMapper.class), eq(7)))
                .thenReturn(placedOrder);

        mockServer.expect(requestTo("http://inventory-service:8085/inventory/internal/stock/" + resId))
                .andExpect(method(HttpMethod.PUT))
                .andRespond(withSuccess(
                        "[{\"productId\":10,\"quantity\":2,\"productTitle\":\"ThinkPad\",\"unitPrice\":10000000}]",
                        MediaType.APPLICATION_JSON));
        mockServer.expect(requestTo("http://promotion-service:8087/promotion/internal/vouchers/redeem"))
                .andExpect(method(HttpMethod.POST))
                .andRespond(withSuccess("{\"code\":\"DUOT10\",\"discountAmount\":1000000}", MediaType.APPLICATION_JSON));
        mockServer.expect(requestTo("http://payment-service:8089/payment/internal/payments"))
                .andExpect(method(HttpMethod.POST))
                .andRespond(withSuccess());
        mockServer.expect(requestTo("http://notification-service:8091/notification/internal/notifications/send"))
                .andExpect(method(HttpMethod.POST))
                .andRespond(withSuccess());

        CheckoutService.Order result = service.place("u1", reqId, req);

        assertThat(result.status()).isEqualTo("PLACED");
        assertThat(result.orderFee()).isEqualByComparingTo("19000000");
        verify(transactions, times(2)).execute(any());
        mockServer.verify();
    }

    @Test
    @SuppressWarnings("unchecked")
    void placeMarksOrderDeclinedOnStockConflict409WithoutRetrying() throws Exception {
        UUID reqId = UUID.randomUUID();
        UUID resId = UUID.randomUUID();
        var req = new CheckoutService.Request("Alice", "0900000000", "Hanoi", null,
                List.of(new CheckoutService.Item(10, 5)));
        String payload = objectMapper.writeValueAsString(req);

        when(transactions.execute(any())).thenAnswer(inv -> ((TransactionCallback<?>) inv.getArgument(0)).doInTransaction(null));
        when(jdbc.queryForObject(contains("select id from laptop_orders"), eq(Integer.class), eq("u1"), eq(reqId)))
                .thenReturn(8);
        when(jdbc.query(contains("for update"), any(RowMapper.class), eq(8)))
                .thenAnswer(inv -> List.of(createPendingRow(inv.getArgument(1), 8, "u1", resId, "RESERVING", payload, "COD", null)));

        var declined = new CheckoutService.Order(8, OffsetDateTime.now(), null, null,
                "DECLINED", "Alice", "0900000000", "Hanoi", List.of());
        when(jdbc.queryForObject(contains("select * from laptop_orders where id = ?"), any(RowMapper.class), eq(8)))
                .thenReturn(declined);

        mockServer.expect(requestTo("http://inventory-service:8085/inventory/internal/stock/" + resId))
                .andExpect(method(HttpMethod.PUT))
                .andRespond(withStatus(HttpStatus.CONFLICT));

        assertThatThrownBy(() -> service.place("u1", reqId, req))
                .isInstanceOf(ResponseStatusException.class)
                .extracting(ex -> ((ResponseStatusException) ex).getStatusCode())
                .isEqualTo(HttpStatus.CONFLICT);

        verify(jdbc).update(contains("set status = 'DECLINED'"), eq(8));
        mockServer.verify();
    }

    @Test
    @SuppressWarnings("unchecked")
    void applyPaymentOutcomeTransitionsPendingPaymentToPlaced() throws Exception {
        UUID resId = UUID.randomUUID();
        when(transactions.execute(any())).thenAnswer(inv -> ((TransactionCallback<?>) inv.getArgument(0)).doInTransaction(null));
        when(jdbc.query(contains("for update"), any(RowMapper.class), eq(12)))
                .thenAnswer(inv -> List.of(createPendingRow(inv.getArgument(1), 12, "u1", resId, "PENDING_PAYMENT", "{}", "VNPAY", null)));

        var paidOrder = new CheckoutService.Order(12, OffsetDateTime.now(), null, BigDecimal.TEN,
                "PLACED", "Alice", "0900000000", "Hanoi", List.of(),
                "VNPAY", "PAID", null, BigDecimal.ZERO, BigDecimal.ZERO, null);
        when(jdbc.queryForObject(contains("select * from laptop_orders where id = ?"), any(RowMapper.class), eq(12)))
                .thenReturn(paidOrder);

        CheckoutService.Order result = service.applyPaymentOutcome(12, "VNP-999", true, "payment-gateway");
        assertThat(result.status()).isEqualTo("PLACED");
        assertThat(result.paymentStatus()).isEqualTo("PAID");
    }

    @Test
    @SuppressWarnings("unchecked")
    void updateStatusRejectsInvalidJump() throws Exception {
        UUID resId = UUID.randomUUID();
        when(transactions.execute(any())).thenAnswer(inv -> ((TransactionCallback<?>) inv.getArgument(0)).doInTransaction(null));
        when(jdbc.query(contains("for update"), any(RowMapper.class), eq(5)))
                .thenAnswer(inv -> List.of(createPendingRow(inv.getArgument(1), 5, "u1", resId, "PLACED", "{}", "COD", null)));

        assertThatThrownBy(() -> service.updateStatus(5, "COMPLETED"))
                .isInstanceOf(ResponseStatusException.class)
                .extracting(ex -> ((ResponseStatusException) ex).getStatusCode())
                .isEqualTo(HttpStatus.CONFLICT);
    }

    @Test
    void lineAndItemRecordsPreserveSelectedColorAcrossJsonRoundTrip() throws Exception {
        var req = new CheckoutService.Request(
                "Minh", "0912345678", "Hanoi", null,
                List.of(new CheckoutService.Item(41, 1, "Bạc Ánh Kim")),
                "COD", null
        );
        String raw = objectMapper.writeValueAsString(req);
        CheckoutService.Request parsed = objectMapper.readValue(raw, CheckoutService.Request.class);
        assertThat(parsed.items().getFirst().color()).isEqualTo("Bạc Ánh Kim");

        var line = new CheckoutService.Line(41, 1, "Apple MacBook Air 13 inch M1", BigDecimal.valueOf(18_990_000), "Bạc Ánh Kim");
        String lineJson = objectMapper.writeValueAsString(line);
        CheckoutService.Line parsedLine = objectMapper.readValue(lineJson, CheckoutService.Line.class);
        assertThat(parsedLine.color()).isEqualTo("Bạc Ánh Kim");
    }

    private static Object createPendingRow(RowMapper<?> mapper, int id, String owner, UUID reservation, String status,
                                           String payload, String paymentMethod, String voucherCode) throws Exception {
        var rs = mock(java.sql.ResultSet.class);
        when(rs.getInt(1)).thenReturn(id);
        when(rs.getString(2)).thenReturn(owner);
        when(rs.getObject(3, UUID.class)).thenReturn(reservation);
        when(rs.getString(4)).thenReturn(status);
        when(rs.getString(5)).thenReturn(payload);
        when(rs.getString(6)).thenReturn(paymentMethod);
        when(rs.getString(7)).thenReturn(voucherCode);
        return mapper.mapRow(rs, 0);
    }
}
