package com.ecommerce.promotionservice.service;

import jakarta.validation.constraints.*;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Locale;

@Service
public class VoucherService {

    private final JdbcTemplate jdbc;

    public VoucherService(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public record Voucher(String code, String discountType, BigDecimal discountValue,
                          BigDecimal minOrderAmount, BigDecimal maxDiscount,
                          Integer maxUses, int usedCount, boolean active,
                          OffsetDateTime expiresAt, OffsetDateTime createdAt) {}

    public record CreateVoucherRequest(
            @NotBlank @Size(min = 3, max = 40) @Pattern(regexp = "^[A-Za-z0-9_-]+$") String code,
            @NotBlank @Pattern(regexp = "PERCENT|FIXED") String discountType,
            @NotNull @Positive BigDecimal discountValue,
            @PositiveOrZero BigDecimal minOrderAmount,
            @Positive BigDecimal maxDiscount,
            @Positive Integer maxUses,
            OffsetDateTime expiresAt) {}

    public record ValidationResult(String code, boolean valid, BigDecimal discountAmount, String message) {}
    public record RedeemRequest(@NotBlank String code,
                                @NotNull @PositiveOrZero BigDecimal subtotal,
                                @Positive Integer orderId) {
        public RedeemRequest(String code, BigDecimal subtotal) {
            this(code, subtotal, null);
        }
    }
    public record RedeemResponse(String code, BigDecimal discountAmount) {}

    private static final RowMapper<Voucher> MAPPER = (rs, n) -> new Voucher(
            rs.getString("code"),
            rs.getString("discount_type"),
            rs.getBigDecimal("discount_value"),
            rs.getBigDecimal("min_order_amount"),
            rs.getBigDecimal("max_discount"),
            rs.getObject("max_uses", Integer.class),
            rs.getInt("used_count"),
            rs.getBoolean("active"),
            rs.getObject("expires_at", OffsetDateTime.class),
            rs.getObject("created_at", OffsetDateTime.class)
    );

    public List<Voucher> listAll() {
        return jdbc.query("select * from vouchers order by created_at desc", MAPPER);
    }

    @Transactional
    public Voucher create(CreateVoucherRequest req) {
        String code = normalize(req.code());
        if ("PERCENT".equals(req.discountType()) && req.discountValue().compareTo(BigDecimal.valueOf(100)) > 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Percentage discount cannot exceed 100");
        }
        BigDecimal minOrder = req.minOrderAmount() == null ? BigDecimal.ZERO : req.minOrderAmount();
        int inserted = jdbc.update("""
                insert into vouchers (code, discount_type, discount_value, min_order_amount, max_discount, max_uses, expires_at)
                values (?, ?, ?, ?, ?, ?, ?)
                on conflict (code) do nothing
                """, code, req.discountType(), req.discountValue(), minOrder, req.maxDiscount(), req.maxUses(), req.expiresAt());
        if (inserted == 0) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Voucher code already exists");
        }
        return findByCode(code);
    }

    @Transactional
    public Voucher toggle(String rawCode) {
        String code = normalize(rawCode);
        int updated = jdbc.update("update vouchers set active = not active where code = ?", code);
        if (updated == 0) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Voucher not found");
        }
        return findByCode(code);
    }

    public ValidationResult validate(String rawCode, BigDecimal subtotal) {
        if (!StringUtils.hasText(rawCode)) {
            return new ValidationResult("", false, BigDecimal.ZERO, "Voucher code is required");
        }
        String code = normalize(rawCode);
        BigDecimal safeSubtotal = subtotal == null ? BigDecimal.ZERO : subtotal;
        if (safeSubtotal.signum() < 0) {
            return new ValidationResult(code, false, BigDecimal.ZERO, "Subtotal must be non-negative");
        }
        List<Voucher> found = jdbc.query("select * from vouchers where code = ?", MAPPER, code);
        if (found.isEmpty()) {
            return new ValidationResult(code, false, BigDecimal.ZERO, "Voucher not found");
        }
        Voucher v = found.getFirst();
        String reason = checkEligibility(v, safeSubtotal);
        if (reason != null) {
            return new ValidationResult(code, false, BigDecimal.ZERO, reason);
        }
        return new ValidationResult(code, true, computeDiscount(v, safeSubtotal), "Applied");
    }

    @Transactional
    public RedeemResponse redeem(String rawCode, BigDecimal subtotal) {
        return redeem(rawCode, subtotal, null);
    }

    @Transactional
    public RedeemResponse redeem(String rawCode, BigDecimal subtotal, Integer orderId) {
        if (!StringUtils.hasText(rawCode)) {
            return new RedeemResponse("", BigDecimal.ZERO);
        }
        String code = normalize(rawCode);
        if (orderId != null) {
            List<RedeemResponse> existing = jdbc.query(
                    "select code, discount_amount from voucher_redemptions where order_id = ? for update",
                    (rs, n) -> new RedeemResponse(rs.getString("code"), rs.getBigDecimal("discount_amount")),
                    orderId);
            if (!existing.isEmpty()) {
                return existing.getFirst();
            }
        }
        List<Voucher> found = jdbc.query("select * from vouchers where code = ? for update", MAPPER, code);
        if (found.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid voucher code");
        }
        Voucher v = found.getFirst();
        String reason = checkEligibility(v, subtotal);
        if (reason != null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, reason);
        }
        int updated = jdbc.update("""
                update vouchers set used_count = used_count + 1
                where code = ? and active = true
                  and (max_uses is null or used_count < max_uses)
                  and (expires_at is null or expires_at > now())
                """, code);
        if (updated != 1) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Voucher usage limit reached");
        }
        BigDecimal discount = computeDiscount(v, subtotal);
        if (orderId != null) {
            jdbc.update("""
                    insert into voucher_redemptions (order_id, code, discount_amount, released)
                    values (?, ?, ?, false)
                    on conflict (order_id) do nothing
                    """, orderId, code, discount);
        }
        return new RedeemResponse(code, discount);
    }

    @Transactional
    public void release(String rawCode) {
        release(rawCode, null);
    }

    @Transactional
    public void release(String rawCode, Integer orderId) {
        if (!StringUtils.hasText(rawCode)) {
            return;
        }
        String code = normalize(rawCode);
        if (orderId != null) {
            int marked = jdbc.update(
                    "update voucher_redemptions set released = true where order_id = ? and released = false",
                    orderId);
            if (marked == 0) {
                return;
            }
        }
        jdbc.update("update vouchers set used_count = greatest(used_count - 1, 0) where code = ?", code);
    }

    public static BigDecimal computeDiscount(Voucher v, BigDecimal subtotal) {
        BigDecimal raw;
        if ("PERCENT".equals(v.discountType())) {
            raw = subtotal.multiply(v.discountValue())
                    .divide(BigDecimal.valueOf(100), 0, RoundingMode.DOWN);
            if (v.maxDiscount() != null && raw.compareTo(v.maxDiscount()) > 0) {
                raw = v.maxDiscount();
            }
        } else {
            raw = v.discountValue();
        }
        return raw.min(subtotal).max(BigDecimal.ZERO);
    }

    private static String checkEligibility(Voucher v, BigDecimal subtotal) {
        if (!v.active()) return "Voucher is inactive";
        if (v.expiresAt() != null && v.expiresAt().isBefore(OffsetDateTime.now())) return "Voucher has expired";
        if (v.maxUses() != null && v.usedCount() >= v.maxUses()) return "Voucher usage limit reached";
        if (v.minOrderAmount() != null && subtotal.compareTo(v.minOrderAmount()) < 0) {
            return "Minimum order amount not met";
        }
        return null;
    }

    private Voucher findByCode(String code) {
        return jdbc.query("select * from vouchers where code = ?", MAPPER, code)
                .stream().findFirst()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Voucher not found"));
    }

    public static String normalize(String code) {
        return code == null ? "" : code.trim().toUpperCase(Locale.ROOT);
    }
}
