package com.ecommerce.inventoryservice.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.client.RestClient;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.*;
import java.util.stream.Collectors;

@Service
public class InventoryService {
    private static final Logger log = LoggerFactory.getLogger(InventoryService.class);
    public static final String STOCK_CHANGED_TOPIC = "inventory.stock.changed";

    private final JdbcTemplate jdbc;
    private final TransactionTemplate transactions;
    private final RestClient productClient;
    private final ObjectMapper objectMapper;
    private final KafkaTemplate<String, String> kafkaTemplate;
    private final boolean kafkaEnabled;

    public InventoryService(JdbcTemplate jdbc,
                            TransactionTemplate transactions,
                            RestClient.Builder builder,
                            String productUrl,
                            String stockKey) {
        this(jdbc, transactions, builder, new ObjectMapper(), null, false, productUrl, stockKey);
    }

    @Autowired
    public InventoryService(JdbcTemplate jdbc,
                            TransactionTemplate transactions,
                            RestClient.Builder builder,
                            ObjectMapper objectMapper,
                            @Autowired(required = false) KafkaTemplate<String, String> kafkaTemplate,
                            @Value("${duot.store.kafka.enabled:false}") boolean kafkaEnabled,
                            @Value("${duot.store.product.url:http://product-service:8086/product}") String productUrl,
                            @Value("${duot.store.stock.key:}") String stockKey) {
        this.jdbc = jdbc;
        this.transactions = transactions;
        this.objectMapper = objectMapper;
        this.kafkaTemplate = kafkaTemplate;
        this.kafkaEnabled = kafkaEnabled;
        this.productClient = builder.baseUrl(productUrl).defaultHeader("X-Stock-Key", stockKey).build();
    }

    public record Item(@NotNull @Positive Integer productId, @NotNull @Positive Integer quantity) {}
    public record Reservation(@NotEmpty @Size(max = 50) List<@NotNull @Valid Item> items) {}
    public record Line(int productId, int quantity, String productTitle, BigDecimal unitPrice) {}
    public record StockItem(int productId, int availableQuantity, int reservedQuantity, long version, OffsetDateTime updatedAt) {}
    public record ProductSnapshot(int productId, String productTitle, BigDecimal priceUnit, int quantity, boolean active) {}
    public record StockSyncEntry(int productId, int quantity) {}
    private record ReserveTxOutcome(List<Line> lines, List<StockSyncEntry> syncEntries) {}

    public List<StockItem> listAll() {
        return jdbc.query("""
                select product_id, available_quantity, reserved_quantity, version, updated_at
                from inventory_items order by product_id
                """, (rs, n) -> new StockItem(
                rs.getInt("product_id"),
                rs.getInt("available_quantity"),
                rs.getInt("reserved_quantity"),
                rs.getLong("version"),
                rs.getObject("updated_at", OffsetDateTime.class)));
    }

    public StockItem getByProductId(int productId) {
        return jdbc.query("""
                select product_id, available_quantity, reserved_quantity, version, updated_at
                from inventory_items where product_id = ?
                """, (rs, n) -> new StockItem(
                rs.getInt("product_id"),
                rs.getInt("available_quantity"),
                rs.getInt("reserved_quantity"),
                rs.getLong("version"),
                rs.getObject("updated_at", OffsetDateTime.class)), productId)
                .stream().findFirst()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Inventory item not found: " + productId));
    }

    public StockItem upsertStock(int productId, int quantity, boolean syncToCatalog) {
        if (quantity < 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Stock quantity must be >= 0");
        }
        StockItem saved = transactions.execute(tx -> {
            jdbc.update("""
                    insert into inventory_items (product_id, available_quantity, reserved_quantity, version, updated_at)
                    values (?, ?, 0, 0, now())
                    on conflict (product_id) do update
                      set available_quantity = excluded.available_quantity,
                          version = inventory_items.version + 1,
                          updated_at = now()
                    """, productId, quantity);
            return getByProductId(productId);
        });
        if (syncToCatalog) {
            syncCatalogReadModel(List.of(new StockSyncEntry(productId, quantity)));
        }
        return saved;
    }

    public List<Line> reserve(UUID reservationId, List<Item> rawItems) {
        List<Item> items = rawItems.stream().sorted(Comparator.comparing(Item::productId)).toList();
        if (items.stream().map(Item::productId).distinct().count() != items.size()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Duplicate products");
        }

        // Fast-path idempotency check outside TX to avoid unnecessary HTTP calls on retries.
        List<Line> alreadyReserved = findActiveReservationLines(reservationId);
        if (!alreadyReserved.isEmpty()) {
            return alreadyReserved;
        }

        // Fetch product snapshots BEFORE acquiring DB locks/Hikari connection.
        Map<Integer, ProductSnapshot> snapshots = fetchSnapshots(items.stream().map(Item::productId).toList());

        ReserveTxOutcome outcome = transactions.execute(tx -> {
            lockReservation(reservationId);
            List<Line> existing = findActiveReservationLines(reservationId);
            if (!existing.isEmpty()) {
                return new ReserveTxOutcome(existing, List.of());
            }
            Integer releasedCount = jdbc.queryForObject(
                    "select count(*) from stock_reservation_lines where reservation_id = ? and released = true",
                    Integer.class, reservationId);
            if (releasedCount != null && releasedCount > 0) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Reservation already released");
            }

            List<Line> reservedLines = new ArrayList<>();
            List<StockSyncEntry> syncEntries = new ArrayList<>();

            for (Item item : items) {
                ProductSnapshot snap = snapshots.get(item.productId());
                if (snap == null || !snap.active() || snap.priceUnit() == null || snap.priceUnit().signum() < 0) {
                    throw new ResponseStatusException(HttpStatus.CONFLICT, "Product unavailable: " + item.productId());
                }
                jdbc.update("""
                        insert into inventory_items (product_id, available_quantity, reserved_quantity, version, updated_at)
                        values (?, ?, 0, 0, now()) on conflict (product_id) do nothing
                        """, item.productId(), Math.max(0, snap.quantity()));

                List<Integer> remaining = jdbc.query("""
                        update inventory_items
                        set available_quantity = available_quantity - ?,
                            reserved_quantity = reserved_quantity + ?,
                            version = version + 1,
                            updated_at = now()
                        where product_id = ? and available_quantity >= ?
                        returning available_quantity
                        """, (rs, n) -> rs.getInt(1), item.quantity(), item.quantity(), item.productId(), item.quantity());
                if (remaining.isEmpty()) {
                    throw new ResponseStatusException(HttpStatus.CONFLICT, "Insufficient stock for product: " + item.productId());
                }

                jdbc.update("""
                        insert into stock_reservation_lines (reservation_id, product_id, quantity, product_title, unit_price)
                        values (?, ?, ?, ?, ?)
                        """, reservationId, item.productId(), item.quantity(), snap.productTitle(), snap.priceUnit());

                reservedLines.add(new Line(item.productId(), item.quantity(), snap.productTitle(), snap.priceUnit()));
                syncEntries.add(new StockSyncEntry(item.productId(), remaining.getFirst()));
            }

            log.info("Inventory reserved reservationId={} lines={}", reservationId, reservedLines.size());
            return new ReserveTxOutcome(reservedLines, syncEntries);
        });

        if (outcome == null) {
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Reservation failed");
        }
        // Sync catalog projection strictly AFTER DB commit.
        syncCatalogReadModel(outcome.syncEntries());
        return outcome.lines();
    }

    public void release(UUID reservationId) {
        List<StockSyncEntry> syncEntries = transactions.execute(tx -> {
            lockReservation(reservationId);
            List<Item> lines = jdbc.query("""
                    select product_id, quantity from stock_reservation_lines
                    where reservation_id = ? and released = false order by product_id
                    """, (rs, n) -> new Item(rs.getInt(1), rs.getInt(2)), reservationId);
            if (lines.isEmpty()) {
                return List.<StockSyncEntry>of();
            }
            List<StockSyncEntry> entries = new ArrayList<>();
            for (Item line : lines) {
                List<Integer> updatedQty = jdbc.query("""
                        update inventory_items
                        set available_quantity = available_quantity + ?,
                            reserved_quantity = greatest(reserved_quantity - ?, 0),
                            version = version + 1,
                            updated_at = now()
                        where product_id = ?
                        returning available_quantity
                        """, (rs, n) -> rs.getInt(1), line.quantity(), line.quantity(), line.productId());
                if (!updatedQty.isEmpty()) {
                    entries.add(new StockSyncEntry(line.productId(), updatedQty.getFirst()));
                }
            }
            jdbc.update("update stock_reservation_lines set released = true where reservation_id = ?", reservationId);
            log.info("Inventory released reservationId={} lines={}", reservationId, lines.size());
            return entries;
        });

        if (syncEntries != null && !syncEntries.isEmpty()) {
            syncCatalogReadModel(syncEntries);
        }
    }

    private List<Line> findActiveReservationLines(UUID reservationId) {
        return jdbc.query("""
                select product_id, quantity, product_title, unit_price
                from stock_reservation_lines where reservation_id = ? and released = false
                order by product_id
                """, (rs, n) -> new Line(rs.getInt(1), rs.getInt(2), rs.getString(3), rs.getBigDecimal(4)), reservationId);
    }

    private Map<Integer, ProductSnapshot> fetchSnapshots(List<Integer> productIds) {
        String joined = productIds.stream().map(String::valueOf).collect(Collectors.joining(","));
        ProductSnapshot[] body = productClient.get()
                .uri("/internal/products/batch?ids={ids}", joined)
                .retrieve()
                .body(ProductSnapshot[].class);
        Map<Integer, ProductSnapshot> map = new HashMap<>();
        if (body != null) {
            for (ProductSnapshot snap : body) {
                map.put(snap.productId(), snap);
            }
        }
        return map;
    }

    private void syncCatalogReadModel(List<StockSyncEntry> entries) {
        if (entries.isEmpty()) return;
        if (kafkaEnabled && kafkaTemplate != null) {
            try {
                String key = String.valueOf(entries.getFirst().productId());
                String payload = objectMapper.writeValueAsString(Map.of(
                        "eventId", UUID.randomUUID().toString(),
                        "entries", entries,
                        "occurredAt", OffsetDateTime.now().toString()
                ));
                kafkaTemplate.send(STOCK_CHANGED_TOPIC, key, payload);
                return;
            } catch (Exception ex) {
                log.warn("Kafka stock-changed publish failed, falling back to REST: {}", ex.getMessage());
            }
        }
        try {
            productClient.put()
                    .uri("/internal/products/stock-sync")
                    .body(entries)
                    .retrieve()
                    .toBodilessEntity();
        } catch (Exception ex) {
            log.warn("Best-effort catalog stock projection sync failed: {}", ex.getMessage());
        }
    }

    private void lockReservation(UUID id) {
        jdbc.query("select pg_advisory_xact_lock(hashtextextended(?, 0))", rs -> null, id.toString());
    }
}
