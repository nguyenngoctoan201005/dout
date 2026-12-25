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
import {
  extractLeadingLabel,
  matchRecommendedProduct,
  normalizeAiText,
  parseAiBlocks,
  parseAiInline,
  parseSpecChips,
  preventOrphanUnitBreaks,
  sanitizeChatHistory,
} from "../aiFormat.ts";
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

describe("AI response markdown formatter (@ecommerce/lib/ai-format)", () => {
  it("normalizes Vietnamese VND prices, percentages, and French spacing before colons", () => {
    const input = "RAM\u202f: 16 GB | Giá\u202f: 12\u202f790\u202f000\u202fVND, giảm 10 % cho đơn ≥ 15.000.000 đ (8:00 - 21:30)";
    const out = normalizeAiText(input);
    assert.equal(out, "RAM: 16 GB | Giá: 12.790.000 VND, giảm 10% cho đơn ≥ 15.000.000đ (8:00 - 21:30)");
  });

  it("splits pipe and comma spec lines including bare screen specs into clean chips with zero asterisks", () => {
    const chips1 = parseSpecChips(
      normalizeAiText("CPU : Intel Core i5-1235U | GPU : Intel Iris Xe | RAM : 16 GB | SSD : 512 GB NVMe, màn 15.6\" FHD IPS")
    );
    assert.deepEqual(chips1, [
      { label: "CPU", value: "Intel Core i5-1235U" },
      { label: "GPU", value: "Intel Iris Xe" },
      { label: "RAM", value: "16 GB" },
      { label: "SSD", value: "512 GB NVMe" },
      { label: "Màn hình", value: "15.6\" FHD IPS" },
    ]);

    const chips2 = parseSpecChips(
      "*CPU:* Intel Core i3-1315U, *GPU:* Intel UHD, *RAM:* 8 GB, *SSD:* 512 GB NVMe, *Màn:* 15.6\" FHD."
    );
    assert.deepEqual(chips2, [
      { label: "CPU", value: "Intel Core i3-1315U" },
      { label: "GPU", value: "Intel UHD" },
      { label: "RAM", value: "8 GB" },
      { label: "SSD", value: "512 GB NVMe" },
      { label: "Màn", value: "15.6\" FHD" },
    ]);

    const chips3 = parseSpecChips(
      "**Cấu hình chính**: Intel Core i7 / NVIDIA GeForce RTX 4060 / 32 GB RAM / 1 TB SSD"
    );
    assert.deepEqual(chips3, [
      { value: "Intel Core i7" },
      { value: "NVIDIA GeForce RTX 4060" },
      { value: "32 GB RAM" },
      { value: "1 TB SSD" },
    ]);

    const chips4 = parseSpecChips(
      "CPU i3-1315U, GPU Intel UHD, 8 GB RAM, 512 GB SSD, màn 15.6\" FHD"
    );
    assert.deepEqual(chips4, [
      { label: "CPU", value: "i3-1315U" },
      { label: "GPU", value: "Intel UHD" },
      { value: "8 GB RAM" },
      { value: "512 GB SSD" },
      { label: "Màn hình", value: "15.6\" FHD" },
    ]);
  });

  it("extracts leading labels cleanly whether bold markers wrap before or after the colon", () => {
    assert.deepEqual(extractLeadingLabel("**Lý do**: RAM 16 GB cho đa nhiệm mạnh"), {
      label: "Lý do:",
      rest: "RAM 16 GB cho đa nhiệm mạnh",
    });
    assert.deepEqual(extractLeadingLabel("**Lý do:** Giá rẻ, phù hợp học tập"), {
      label: "Lý do:",
      rest: "Giá rẻ, phù hợp học tập",
    });
    assert.deepEqual(extractLeadingLabel("*Lý do:* Bàn phím êm"), {
      label: "Lý do:",
      rest: "Bàn phím êm",
    });
    assert.deepEqual(extractLeadingLabel("Lý do: Cấu hình ổn định"), {
      label: "Lý do:",
      rest: "Cấu hình ổn định",
    });
  });

  it("groups multi-line blockquotes with nested bullets into a single callout block", () => {
    const sample = [
      "- **MSI Modern 15 B12MO** – 12 790 000 VND",
      "  - CPU : Intel Core i5-1235U | GPU : Intel Iris Xe | RAM : 16 GB | SSD : 512 GB NVMe, màn 15.6\" FHD IPS",
      "  - **Lý do**: RAM 16 GB cho đa nhiệm mạnh.",
      "",
      "> **Lưu ý**",
      "> - Tất cả các mẫu trên còn hàng.",
      "> - Miễn phí ship khi đơn hàng ≥ 15.000.000 đ.",
      "> - Bạn có thể áp dụng mã **DUOT10** (10 % off) hoặc **FREESHIP**.",
    ].join("\n");

    const blocks = parseAiBlocks(sample);
    const header = blocks.find((b) => b.type === "productHeader");
    assert.ok(header && header.type === "productHeader");
    assert.equal(header.title, "MSI Modern 15 B12MO");
    assert.equal(header.price, "12.790.000 VND");

    const specs = blocks.find((b) => b.type === "specs");
    assert.ok(specs && specs.type === "specs");
    assert.equal(specs.chips.length, 5);

    const subdetail = blocks.find((b) => b.type === "subdetail");
    assert.ok(subdetail && subdetail.type === "subdetail");
    const lbl = extractLeadingLabel(subdetail.content);
    assert.equal(lbl?.label, "Lý do:");
    assert.ok(!lbl?.label.includes("*"));

    const quotes = blocks.filter((b) => b.type === "quoteGroup");
    assert.equal(quotes.length, 1);
    assert.equal(quotes[0].type, "quoteGroup");
    assert.equal(quotes[0].lines.length, 4);
    assert.deepEqual(quotes[0].lines[0], { kind: "heading", content: "Lưu ý" });
    assert.equal(quotes[0].lines[1].kind, "bullet");
    assert.equal(quotes[0].lines[1].content, "Tất cả các mẫu trên còn hàng.");
    assert.ok(quotes[0].lines[2].content.includes("15.000.000đ"));
    assert.ok(quotes[0].lines[3].content.includes("10% off"));
  });

  it("parses inline emphasis without breaking dimensions like 1920*1080", () => {
    const tokens = parseAiInline("Màn 1920*1080, *CPU:* **i5** và `DUOT10`");
    assert.deepEqual(tokens, [
      { type: "text", text: "Màn 1920*1080, " },
      { type: "label", text: "CPU:" },
      { type: "text", text: " " },
      { type: "bold", text: "i5" },
      { type: "text", text: " và " },
      { type: "code", text: "DUOT10" },
    ]);
  });

  it("matches product headers against recommended products accurately for clickable links", () => {
    const recs = [
      { productId: 14, productTitle: "ASUS Vivobook 14 X1404ZA" },
      { productId: 47, productTitle: "Lenovo ThinkPad E14 Gen 6 Ultra 5" },
    ];
    assert.equal(matchRecommendedProduct("ASUS Vivobook 14 X1404ZA", recs)?.productId, 14);
    assert.equal(matchRecommendedProduct("Lenovo ThinkPad E14 Gen 6", recs)?.productId, 47);
    assert.equal(matchRecommendedProduct("MacBook Pro 16 M3 Max", recs), undefined);
  });

  it("prevents awkward mid-unit line breaks inside bold prices, currency, specs, and durations", () => {
    assert.equal(
      normalizeAiText("Miễn phí vận chuyển cho mọi đơn hàng từ **15.000.000 đ** trở lên."),
      "Miễn phí vận chuyển cho mọi đơn hàng từ **15.000.000đ** trở lên."
    );
    assert.equal(
      normalizeAiText("Đơn từ **15.000.000** đ được giảm **10** %."),
      "Đơn từ **15.000.000đ** được giảm **10%**."
    );
    assert.equal(
      normalizeAiText("Giá 15.000.000 đồng và 2 đèn nền không bị dính chữ."),
      "Giá 15.000.000 đồng và 2 đèn nền không bị dính chữ."
    );
    assert.equal(
      preventOrphanUnitBreaks("Đơn ≥ 15.000.000 VND, RAM 16 GB, SSD 512 GB NVMe, nặng 1.38 kg, bảo hành 12 tháng, hotline 1800 2097, GPU RTX 4050."),
      "Đơn ≥\u00a015.000.000\u00a0VND, RAM 16\u00a0GB, SSD 512\u00a0GB\u00a0NVMe, nặng 1.38\u00a0kg, bảo hành 12\u00a0tháng, hotline 1800\u00a02097, GPU RTX\u00a04050."
    );
  });

  it("parses Markdown pipe tables cleanly into structured table blocks without raw pipes", () => {
    const sample = [
      "**So sánh nhanh**",
      "| Tiêu chí | Lenovo ThinkBook 14 G6 | HP Pavilion Aero 13 |",
      "| --- | --- | --- |",
      "| **CPU** | i5-13420H | Ryzen 5 7535U |",
      "| **Trọng lượng** | 1.38 kg | 0.97 kg |",
      "| **Giá** | 16.490.000 đ | 17.890.000 đ |",
    ].join("\n");

    const blocks = parseAiBlocks(sample);
    const tbl = blocks.find((b) => b.type === "table");
    assert.ok(tbl && tbl.type === "table");
    assert.deepEqual(tbl.headers, ["Tiêu chí", "Lenovo ThinkBook 14 G6", "HP Pavilion Aero 13"]);
    assert.equal(tbl.rows.length, 3);
    assert.deepEqual(tbl.rows[0], ["**CPU**", "i5-13420H", "Ryzen 5 7535U"]);
    assert.deepEqual(tbl.rows[2], ["**Giá**", "16.490.000đ", "17.890.000đ"]);
  });

  it("strips stray closing bold asterisks when LLM wraps both laptop title and price in bold", () => {
    const blocks = parseAiBlocks("- **MSI Katana 15 B13VFK – 28.490.000đ**");
    const header = blocks.find((b) => b.type === "productHeader");
    assert.ok(header && header.type === "productHeader");
    assert.equal(header.title, "MSI Katana 15 B13VFK");
    assert.equal(header.price, "28.490.000đ");
    assert.equal(header.rest, "");
  });

  it("sanitizes chat history by excluding error bubbles and capping turn length under backend limits", () => {
    const longAnswer = "Laptop chi tiết với bảng so sánh dài. ".repeat(100);
    assert.ok(longAnswer.length > 2500);
    const history = sanitizeChatHistory([
      { role: "user", content: "So sánh 4 mẫu laptop" },
      { role: "assistant", content: longAnswer },
      { role: "assistant", content: "Không thể kết nối trợ lý AI lúc này.", isError: true },
      { role: "user", content: "   " },
      { role: "user", content: "Máy nào bảo hành lâu nhất?" },
    ]);
    assert.equal(history.length, 3);
    assert.equal(history[0].content, "So sánh 4 mẫu laptop");
    assert.ok(history[1].content.length <= 1800);
    assert.ok(history[1].content.endsWith("..."));
    assert.equal(history[2].content, "Máy nào bảo hành lâu nhất?");
  });
});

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
