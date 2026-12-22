package com.ecommerce.inventoryservice.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.transaction.support.TransactionCallback;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.client.RestClient;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class InventoryServiceTest {

    @Mock
    private JdbcTemplate jdbc;

    @Mock
    private TransactionTemplate transactions;

    private MockRestServiceServer mockServer;
    private InventoryService service;

    @BeforeEach
    void setUp() {
        when(transactions.execute(any())).thenAnswer(inv -> ((TransactionCallback<?>) inv.getArgument(0)).doInTransaction(null));
        RestClient.Builder builder = RestClient.builder();
        mockServer = MockRestServiceServer.bindTo(builder).build();
        service = new InventoryService(jdbc, transactions, builder, "http://product-service:8086/product", "test-key");
    }

    @Test
    @SuppressWarnings("unchecked")
    void reserveFetchesProductSnapshotDecrementsInventoryAndSyncsCatalog() {
        UUID resId = UUID.randomUUID();
        when(jdbc.query(contains("from stock_reservation_lines where reservation_id = ? and released = false"), any(RowMapper.class), eq(resId)))
                .thenReturn(List.of());
        when(jdbc.queryForObject(contains("released = true"), eq(Integer.class), eq(resId))).thenReturn(0);
        when(jdbc.query(contains("update inventory_items"), any(RowMapper.class), eq(2), eq(2), eq(10), eq(2)))
                .thenReturn(List.of(8));

        mockServer.expect(requestTo("http://product-service:8086/product/internal/products/batch?ids=10"))
                .andExpect(method(HttpMethod.GET))
                .andRespond(withSuccess(
                        "[{\"productId\":10,\"productTitle\":\"ThinkPad E14\",\"priceUnit\":20990000,\"quantity\":10,\"active\":true}]",
                        MediaType.APPLICATION_JSON));
        mockServer.expect(requestTo("http://product-service:8086/product/internal/products/stock-sync"))
                .andExpect(method(HttpMethod.PUT))
                .andRespond(withSuccess());

        List<InventoryService.Line> lines = service.reserve(resId, List.of(new InventoryService.Item(10, 2)));
        assertThat(lines).hasSize(1);
        assertThat(lines.getFirst().productTitle()).isEqualTo("ThinkPad E14");
        assertThat(lines.getFirst().unitPrice()).isEqualByComparingTo("20990000");
        mockServer.verify();
    }

    @Test
    void upsertStockRejectsNegativeQuantity() {
        assertThatThrownBy(() -> service.upsertStock(1, -5, false))
                .isInstanceOf(ResponseStatusException.class)
                .extracting(ex -> ((ResponseStatusException) ex).getStatusCode())
                .isEqualTo(HttpStatus.BAD_REQUEST);
    }

    @Test
    @SuppressWarnings("unchecked")
    void reservePublishesStockChangedEventToKafkaWhenEnabled() {
        KafkaTemplate<String, String> kafkaTemplate = mock(KafkaTemplate.class);
        RestClient.Builder builder = RestClient.builder();
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
        var kafkaService = new InventoryService(
                jdbc, transactions, builder, new ObjectMapper(), kafkaTemplate, true,
                "http://product-service:8086/product", "test-key"
        );

        UUID resId = UUID.randomUUID();
        when(jdbc.query(contains("from stock_reservation_lines where reservation_id = ? and released = false"), any(RowMapper.class), eq(resId)))
                .thenReturn(List.of());
        when(jdbc.queryForObject(contains("released = true"), eq(Integer.class), eq(resId))).thenReturn(0);
        when(jdbc.query(contains("update inventory_items"), any(RowMapper.class), eq(1), eq(1), eq(20), eq(1)))
                .thenReturn(List.of(4));

        server.expect(requestTo("http://product-service:8086/product/internal/products/batch?ids=20"))
                .andExpect(method(HttpMethod.GET))
                .andRespond(withSuccess(
                        "[{\"productId\":20,\"productTitle\":\"ASUS Zenbook\",\"priceUnit\":22990000,\"quantity\":5,\"active\":true}]",
                        MediaType.APPLICATION_JSON));

        List<InventoryService.Line> lines = kafkaService.reserve(resId, List.of(new InventoryService.Item(20, 1)));
        assertThat(lines).hasSize(1);
        verify(kafkaTemplate).send(eq(InventoryService.STOCK_CHANGED_TOPIC), eq("20"), contains("\"productId\":20"));
        server.verify();
    }
}
