import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  calculateShippingFee,
  FREE_SHIPPING_THRESHOLD,
  hasAdminRole,
  isSafeInternalPath,
  isTokenExpired,
  parseJwtPayload,
  formatDate,
  SHIPPING_FEE,
} from "../utils.ts";
import { useCartStore } from "../store/cartStore.ts";
import type { Product } from "../types.ts";

function makeJwt(claims: Record<string, unknown>): string {
  const header = Buffer.from(JSON.stringify({ alg: "RS256", typ: "JWT" })).toString("base64url");
  const payload = Buffer.from(JSON.stringify(claims)).toString("base64url");
  return `${header}.${payload}.sig`;
}

describe("@ecommerce/lib security & utility helpers", () => {
  it("detects ADMIN role from JWT realm_access and rejects normal USER", () => {
    const adminToken = makeJwt({
      sub: "admin-1",
      exp: Math.floor(Date.now() / 1000) + 300,
      realm_access: { roles: ["ADMIN", "MANAGER"] },
    });
    const userToken = makeJwt({
      sub: "user-1",
      exp: Math.floor(Date.now() / 1000) + 300,
      realm_access: { roles: ["USER"] },
    });

    assert.equal(hasAdminRole(adminToken), true);
    assert.equal(hasAdminRole(userToken), false);
    assert.equal(hasAdminRole(null), false);
    assert.equal(parseJwtPayload(adminToken)?.sub, "admin-1");
  });

  it("checks JWT expiration with clock skew", () => {
    const expired = makeJwt({ exp: Math.floor(Date.now() / 1000) - 10 });
    const valid = makeJwt({ exp: Math.floor(Date.now() / 1000) + 600 });

    assert.equal(isTokenExpired(expired), true);
    assert.equal(isTokenExpired(valid), false);
    assert.equal(isTokenExpired("not-a-jwt"), true);
  });

  it("validates safe internal redirect paths to prevent open redirects", () => {
    assert.equal(isSafeInternalPath("/admin/dashboard", ["/admin"]), true);
    assert.equal(isSafeInternalPath("/admin/orders", ["/admin"]), true);
    assert.equal(isSafeInternalPath("https://evil.example/phish", ["/admin"]), false);
    assert.equal(isSafeInternalPath("//evil.example/admin", ["/admin"]), false);
    assert.equal(isSafeInternalPath("/products", ["/admin"]), false);
  });

  it("formats dates with locale and calculates dynamic shipping fee", () => {
    assert.equal(SHIPPING_FEE, 30000);
    assert.equal(calculateShippingFee(5_000_000), 30000);
    assert.equal(calculateShippingFee(FREE_SHIPPING_THRESHOLD), 0);
    assert.equal(calculateShippingFee(20_000_000), 0);
    assert.ok(formatDate("2026-01-15T10:30:00Z", "vi").length > 0);
    assert.ok(formatDate("2026-01-15T10:30:00Z", "en").length > 0);
  });
});

describe("@ecommerce/lib cartStore stock capping", () => {
  const sampleLaptop: Product = {
    productId: 101,
    productTitle: "ThinkPad E14",
    priceUnit: 20_000_000,
    quantity: 3,
  };

  it("caps added and updated quantities at available product stock", () => {
    useCartStore.getState().clearCart();
    useCartStore.getState().addItem(sampleLaptop, 2);
    useCartStore.getState().addItem(sampleLaptop, 5);

    assert.equal(useCartStore.getState().totalItems(), 3);
    assert.equal(useCartStore.getState().totalPrice(), 60_000_000);

    useCartStore.getState().updateQuantity(101, 99);
    assert.equal(useCartStore.getState().totalItems(), 3);

    useCartStore.getState().updateQuantity(101, 0);
    assert.equal(useCartStore.getState().totalItems(), 0);
  });

  it("refuses to add out-of-stock products", () => {
    useCartStore.getState().clearCart();
    useCartStore.getState().addItem({ ...sampleLaptop, productId: 102, quantity: 0 }, 1);
    assert.equal(useCartStore.getState().totalItems(), 0);
  });
});
