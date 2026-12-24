import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  buildOptionalAuthHeaders,
  calculateShippingFee,
  executeWithOptionalAuth,
  FREE_SHIPPING_THRESHOLD,
  hasAdminRole,
  isSafeInternalPath,
  isTokenExpired,
  parseJwtPayload,
  formatDate,
  SHIPPING_FEE,
} from "../utils.ts";
import { useCartStore } from "../store/cartStore.ts";
import { useShippingProfileStore, getShippingProfileKey } from "../store/shippingProfileStore.ts";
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
    assert.deepEqual(buildOptionalAuthHeaders(expired), {});
    assert.deepEqual(buildOptionalAuthHeaders("not-a-jwt"), {});
    assert.deepEqual(buildOptionalAuthHeaders(valid), { Authorization: `Bearer ${valid}` });
  });

  it("refreshes expired tokens or falls back anonymously for optional-auth AI requests", async () => {
    const expired = makeJwt({ exp: Math.floor(Date.now() / 1000) - 10 });
    const fresh = makeJwt({ exp: Math.floor(Date.now() / 1000) + 600 });

    // Case 1: expired token -> refresh succeeds -> sends refreshed Bearer token
    const seen1: Array<Record<string, string>> = [];
    let cleared1 = 0;
    const res1 = await executeWithOptionalAuth(
      {
        getToken: () => expired,
        refreshToken: async () => fresh,
        onAuthCleared: () => {
          cleared1 += 1;
        },
      },
      async (headers) => {
        seen1.push(headers);
        return { status: 200, value: "ok-refreshed" };
      }
    );
    assert.equal(res1, "ok-refreshed");
    assert.equal(cleared1, 0);
    assert.deepEqual(seen1, [{ Authorization: `Bearer ${fresh}` }]);

    // Case 2: expired token -> refresh fails -> clears stale auth and sends anonymous request
    const seen2: Array<Record<string, string>> = [];
    let cleared2 = 0;
    const res2 = await executeWithOptionalAuth(
      {
        getToken: () => expired,
        refreshToken: async () => null,
        onAuthCleared: () => {
          cleared2 += 1;
        },
      },
      async (headers) => {
        seen2.push(headers);
        return { status: 200, value: "ok-guest" };
      }
    );
    assert.equal(res2, "ok-guest");
    assert.equal(cleared2, 1);
    assert.deepEqual(seen2, [{}]);

    // Case 3: non-expired token rejected with 401 (e.g. Keycloak key rotation) -> falls back anonymously
    const seen3: Array<Record<string, string>> = [];
    let cleared3 = 0;
    const res3 = await executeWithOptionalAuth(
      {
        getToken: () => fresh,
        refreshToken: async () => {
          throw new Error("refresh failed");
        },
        onAuthCleared: () => {
          cleared3 += 1;
        },
      },
      async (headers) => {
        seen3.push(headers);
        if (headers.Authorization) {
          return { status: 401, value: "unauthorized" };
        }
        return { status: 200, value: "ok-after-401" };
      }
    );
    assert.equal(res3, "ok-after-401");
    assert.equal(cleared3, 1);
    assert.deepEqual(seen3, [{ Authorization: `Bearer ${fresh}` }, {}]);
  });

  it("validates safe internal redirect paths to prevent open redirects", () => {
    assert.equal(isSafeInternalPath("/admin/dashboard", ["/admin"]), true);
    assert.equal(isSafeInternalPath("/admin/orders", ["/admin"]), true);
    assert.equal(isSafeInternalPath("https://evil.example/phish", ["/admin"]), false);
    assert.equal(isSafeInternalPath("//evil.example/admin", ["/admin"]), false);
    assert.equal(isSafeInternalPath("/admin/../products", ["/admin"]), false);
    assert.equal(isSafeInternalPath("/admin\r\nSet-Cookie: a=b", ["/admin"]), false);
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

describe("@ecommerce/lib shippingProfileStore", () => {
  it("stores and resolves per-user shipping profiles safely", () => {
    const key = getShippingProfileKey({ id: 7, username: "alice", email: "alice@example.com", fullName: "Alice", gender: "OTHER", roles: [] });
    assert.ok(key.length > 0);
    useShippingProfileStore.getState().saveProfile(key, {
      fullName: "Alice Nguyen",
      phone: "0912345678",
      city: "TP. Hồ Chí Minh",
      district: "Quận 1",
      address: "123 Lê Lợi",
    });
    const stored = useShippingProfileStore.getState().profiles[key];
    assert.equal(stored?.fullName, "Alice Nguyen");
    assert.equal(stored?.city, "TP. Hồ Chí Minh");
  });
});

function flattenKeys(obj: Record<string, unknown>, prefix = ""): string[] {
  const keys: string[] = [];
  for (const [k, v] of Object.entries(obj)) {
    const full = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === "object" && !Array.isArray(v)) {
      keys.push(...flattenKeys(v as Record<string, unknown>, full));
    } else {
      keys.push(full);
    }
  }
  return keys.sort();
}

describe("i18n message catalog parity (web & admin)", () => {
  const currentDir = dirname(fileURLToPath(import.meta.url));
  const frontendRoot = resolve(currentDir, "../../../..");

  for (const app of ["web", "admin"] as const) {
    it(`keeps vi.json and en.json keys identical in apps/${app}`, () => {
      const vi = JSON.parse(readFileSync(resolve(frontendRoot, `apps/${app}/messages/vi.json`), "utf8")) as Record<string, unknown>;
      const en = JSON.parse(readFileSync(resolve(frontendRoot, `apps/${app}/messages/en.json`), "utf8")) as Record<string, unknown>;
      assert.deepEqual(flattenKeys(vi), flattenKeys(en));
    });
  }
});
