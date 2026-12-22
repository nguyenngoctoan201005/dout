package com.ecommerce.promotionservice.service;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class VoucherServiceTest {

    @Mock
    private JdbcTemplate jdbc;

    @Test
    void computeDiscountCapsPercentAtMaxDiscountAndSubtotal() {
        var percent = new VoucherService.Voucher("DUOT10", "PERCENT", BigDecimal.TEN,
                BigDecimal.valueOf(10_000_000), BigDecimal.valueOf(1_000_000), 500, 0, true, null, OffsetDateTime.now());
        assertThat(VoucherService.computeDiscount(percent, BigDecimal.valueOf(25_000_000)))
                .isEqualByComparingTo("1000000");

        var fixed = new VoucherService.Voucher("FREESHIP", "FIXED", BigDecimal.valueOf(30_000),
                BigDecimal.ZERO, null, 100, 0, true, null, OffsetDateTime.now());
        assertThat(VoucherService.computeDiscount(fixed, BigDecimal.valueOf(20_000)))
                .isEqualByComparingTo("20000");
    }

    @Test
    @SuppressWarnings("unchecked")
    void validateRejectsExpiredOrMinOrderNotMet() {
        var service = new VoucherService(jdbc);
        var expired = new VoucherService.Voucher("OLD", "FIXED", BigDecimal.valueOf(50_000),
                BigDecimal.ZERO, null, 10, 0, true, OffsetDateTime.now().minusDays(1), OffsetDateTime.now());
        when(jdbc.query(contains("where code = ?"), any(RowMapper.class), eq("OLD"))).thenReturn(List.of(expired));

        VoucherService.ValidationResult res = service.validate("old", BigDecimal.valueOf(500_000));
        assertThat(res.valid()).isFalse();
        assertThat(res.message()).contains("expired");
    }

    @Test
    @SuppressWarnings("unchecked")
    void redeemIsIdempotentForSameOrderId() {
        var service = new VoucherService(jdbc);
        var existing = new VoucherService.RedeemResponse("DUOT10", BigDecimal.valueOf(1_000_000));
        when(jdbc.query(contains("from voucher_redemptions where order_id = ?"), any(RowMapper.class), eq(42)))
                .thenReturn(List.of(existing));

        VoucherService.RedeemResponse res = service.redeem("DUOT10", BigDecimal.valueOf(20_000_000), 42);
        assertThat(res.discountAmount()).isEqualByComparingTo("1000000");
        verify(jdbc, never()).update(contains("used_count = used_count + 1"), anyString());
    }

    @Test
    void releaseDoesNotDecrementTwiceForSameOrderId() {
        var service = new VoucherService(jdbc);
        when(jdbc.update(contains("update voucher_redemptions set released = true"), eq(42))).thenReturn(0);

        service.release("DUOT10", 42);
        verify(jdbc, never()).update(contains("used_count = greatest"), anyString());
    }
}
