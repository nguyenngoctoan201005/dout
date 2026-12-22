#!/usr/bin/env python3
"""Run smoke tests against local Docker Compose using isolated, disposable fixture rows."""

import argparse
import concurrent.futures
import json
import subprocess
import time
import urllib.error
import urllib.parse
import urllib.request
import uuid
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
GATEWAY = "http://localhost:9081"
IDENTITY = "http://localhost:8080"
COMPOSE = ["docker", "compose"]
ORDER_DB = "orderservice"
PRODUCT_DB = "productservice"
INVENTORY_DB = "inventoryservice"
PAYMENT_DB = "paymentservice"
WARRANTY_DB = "warrantyservice"


def sql(database, statement):
    command = [
        *COMPOSE, "exec", "-T", "postgres", "sh", "-ec",
        'exec psql -X -qAt -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" --dbname="$1"',
        "duot-test", database,
    ]
    return subprocess.run(
        command, cwd=ROOT, input=statement, check=True, text=True, capture_output=True
    ).stdout.strip()


def token(username, password):
    form = urllib.parse.urlencode({
        "client_id": "ecommerce-client", "grant_type": "password",
        "username": username, "password": password,
    }).encode()
    with urllib.request.urlopen(
        IDENTITY + "/realms/ecommerce/protocol/openid-connect/token",
        form, timeout=10,
    ) as response:
        return json.load(response)["access_token"]


def request(path, bearer=None, method="GET", payload=None, key=None):
    headers = {"Content-Type": "application/json"}
    if bearer:
        headers["Authorization"] = f"Bearer {bearer}"
    if key:
        headers["Idempotency-Key"] = str(key)
    req = urllib.request.Request(
        GATEWAY + path, method=method, headers=headers,
        data=json.dumps(payload).encode() if payload is not None else None,
    )
    try:
        with urllib.request.urlopen(req, timeout=12) as response:
            raw = response.read().decode("utf-8", errors="replace")
            return response.status, json.loads(raw) if raw.strip() else None
    except urllib.error.HTTPError as error:
        raw = error.read().decode("utf-8", errors="replace")
        try:
            body = json.loads(raw) if raw.strip() else None
        except json.JSONDecodeError:
            body = {"raw": raw}
        return error.code, body


def wait_for_order(order_id, status):
    for _ in range(22):
        observed = sql(ORDER_DB, f"SELECT status FROM laptop_orders WHERE id={order_id};")
        if observed == status:
            return
        time.sleep(1)
    raise AssertionError(f"Order {order_id}: expected {status}, got {observed}")


def stock(product_id):
    status, product = request(f"/api/products/{product_id}")
    assert status == 200, product
    return product["quantity"]


def wait_for_stock(product_id, expected, timeout_sec=10):
    observed = None
    for _ in range(timeout_sec * 4):
        observed = stock(product_id)
        if observed == expected:
            return
        time.sleep(0.25)
    raise AssertionError(f"Product {product_id}: expected stock {expected}, got {observed}")


def main():
    customer = token("testuser", "testpass")
    admin = token("adminuser", "adminpass")
    marker = f"DUOT-QA-{uuid.uuid4().hex}"
    order_note = marker
    product_id = None
    fixture = {"productTitle": marker, "sku": marker, "priceUnit": 100000, "quantity": 1}
    assert request("/api/products", admin, "POST", {**fixture, "quantity": -1})[0] == 400
    code, page = request("/api/products/paging?page=0&size=2&sort=priceUnit,asc")
    assert code == 200 and 1 <= len(page["content"]) <= 2
    assert all(p["priceUnit"] <= q["priceUnit"] for p, q in zip(page["content"], page["content"][1:]))
    assert request("/api/products/paging?size=101")[0] == 400
    assert request("/api/orders/warranties/all/paging", customer)[0] == 403
    assert request("/api/orders/warranties/all/paging?size=2", admin)[0] == 200
    isolation = sql("postgres", """
        SELECT has_database_privilege('duot_auth','authservice','CONNECT')
           AND NOT has_database_privilege('duot_auth','keycloak','CONNECT')
           AND has_database_privilege('duot_product','productservice','CONNECT')
           AND NOT has_database_privilege('duot_product','orderservice','CONNECT')
           AND has_database_privilege('duot_inventory','inventoryservice','CONNECT')
           AND NOT has_database_privilege('duot_inventory','productservice','CONNECT')
           AND has_database_privilege('duot_promotion','promotionservice','CONNECT')
           AND NOT has_database_privilege('duot_promotion','orderservice','CONNECT')
           AND has_database_privilege('duot_payment','paymentservice','CONNECT')
           AND NOT has_database_privilege('duot_payment','orderservice','CONNECT')
           AND has_database_privilege('duot_order','orderservice','CONNECT')
           AND NOT has_database_privilege('duot_order','authservice','CONNECT')
           AND has_database_privilege('duot_warranty','warrantyservice','CONNECT')
           AND NOT has_database_privilege('duot_warranty','orderservice','CONNECT')
           AND has_database_privilege('duot_notification','notificationservice','CONNECT')
           AND NOT has_database_privilege('duot_notification','orderservice','CONNECT')
           AND has_database_privilege('duot_ai','aiservice','CONNECT')
           AND NOT has_database_privilege('duot_ai','productservice','CONNECT')
           AND has_database_privilege('duot_identity','keycloak','CONNECT')
           AND NOT has_database_privilege('duot_identity','authservice','CONNECT');
    """)
    assert isolation == "t", "Database roles are not isolated"

    try:
        code, product = request("/api/products", admin, "POST", fixture)
        assert code == 200, (code, product)
        product_id = int(product["productId"])
        order = {
            "fullName": "Integration fixture", "phone": "0900000000", "address": "Local test",
            "note": order_note, "items": [{"productId": product_id, "quantity": 1}],
        }
        keys = [uuid.uuid4(), uuid.uuid4()]

        def place(key):
            return request("/api/orders", customer, "POST", order, key)

        with concurrent.futures.ThreadPoolExecutor(2) as executor:
            results = list(executor.map(place, keys))
        assert sorted(code for code, _ in results) == [200, 409], results
        winner = next(index for index, result in enumerate(results) if result[0] == 200)
        order_id = int(results[winner][1]["orderId"])
        assert place(keys[winner])[1]["orderId"] == order_id
        wait_for_stock(product_id, 0)

        # Recreate the committed state seen if the response from product-service
        # was lost after stock was reserved, before order-service saved PLACED.
        sql(ORDER_DB, f"""
            UPDATE laptop_orders SET status='RESERVING', total=NULL, lines='[]', recovery_after=now()
            WHERE id={order_id} AND note='{order_note}';
        """)
        wait_for_order(order_id, "PLACED")
        wait_for_stock(product_id, 0)
        assert request("/api/orders/warranties", customer, "POST",
                       {"orderId": order_id, "productId": product_id, "issue": "QA"})[0] == 404

        # Recreate interruption immediately after the cancellation intent committed.
        for _ in range(2):
            sql(ORDER_DB, f"""
                UPDATE laptop_orders SET status='CANCELLING', recovery_after=now()
                WHERE id={order_id} AND note='{order_note}';
            """)
            wait_for_order(order_id, "CANCELLED")
            wait_for_stock(product_id, 1)

        code, completed_order = place(uuid.uuid4())
        assert code == 200, (code, completed_order)
        completed_id = int(completed_order["orderId"])
        for status in ("CONFIRMED", "COMPLETED"):
            code, updated = request(f"/api/orders/{completed_id}/status", admin, "PATCH", {"status": status})
            assert code == 200 and updated["status"] == status, (code, updated)
        body = {"orderId": completed_id, "productId": product_id, "issue": "QA fixture"}
        code, claim = request("/api/orders/warranties", customer, "POST", body)
        assert code in (200, 201), (code, claim)
        assert request("/api/orders/warranties", customer, "POST", body)[0] == 409
        path = f"/api/orders/warranties/{claim['id']}"
        assert request(path, customer, "PATCH", {"status": "RECEIVED"})[0] == 403
        assert request(path, admin, "PATCH", {"status": "RESOLVED"})[0] == 409
        for status in ("RECEIVED", "RESOLVED"):
            code, updated = request(path, admin, "PATCH", {"status": status, "note": "QA"})
            assert code == 200 and updated["status"] == status
        code, claims = request(f"/api/orders/warranties?orderIds={completed_id}", customer)
        assert code == 200 and [row["status"] for row in claims] == ["RESOLVED"]
        print("PASS: pagination, validation, database roles, concurrency, recovery, stock and warranty")
    finally:
        order_ids_raw = sql(ORDER_DB, f"SELECT string_agg(id::text, ',') FROM laptop_orders WHERE note='{order_note}';")
        if order_ids_raw:
            sql(WARRANTY_DB, f"DELETE FROM laptop_warranties WHERE order_id IN ({order_ids_raw});")
            sql(PAYMENT_DB, f"DELETE FROM payment_transactions WHERE order_id IN ({order_ids_raw});")
        sql(ORDER_DB, f"""
            BEGIN;
            DELETE FROM order_status_history WHERE order_id IN (SELECT id FROM laptop_orders WHERE note='{order_note}');
            DELETE FROM laptop_orders WHERE note='{order_note}';
            COMMIT;
        """)
        if product_id is not None:
            sql(INVENTORY_DB, f"""
                BEGIN;
                DELETE FROM stock_reservation_lines WHERE product_id = {product_id};
                DELETE FROM inventory_items WHERE product_id = {product_id};
                COMMIT;
            """)
        sql(PRODUCT_DB, f"""
            BEGIN;
            DELETE FROM products WHERE sku='{marker}';
            COMMIT;
        """)


def run_isolated():
    global COMPOSE, GATEWAY, IDENTITY
    project = f"duot-backend-test-{uuid.uuid4().hex[:10]}"
    COMPOSE += ["-p", project, "-f", "docker-compose.yml", "-f", "scripts/backend-test.compose.yml"]
    GATEWAY = "http://localhost:19080"
    IDENTITY = "http://localhost:18080"
    try:
        subprocess.run(COMPOSE + [
            "up", "-d", "--no-build", "--pull", "never", "--wait", "--wait-timeout", "180",
            "kafka", "auth-service", "product-service", "inventory-service", "promotion-service",
            "payment-service", "order-service", "warranty-service", "notification-service",
            "mailpit", "apisix"
        ], cwd=ROOT, check=True)
        main()
    finally:
        subprocess.run(COMPOSE + ["down", "--volumes"], cwd=ROOT, check=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--isolated", action="store_true", help="Create a temporary Compose stack and PostgreSQL volume.")
    args = parser.parse_args()
    if args.isolated:
        run_isolated()
    else:
        main()
