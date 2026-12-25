#!/usr/bin/env python3
"""
Automated RAG Evaluation Benchmark for DuoT Store (ai-service).

Measures:
  - Retrieval Mode distribution (HYBRID_RRF / RAG_PGVECTOR / KEYWORD_FALLBACK)
  - Product Hit@3 & MRR (Mean Reciprocal Rank)
  - Hard Filter Compliance (maxPrice, minRamGb, brand, gpuType)
  - Multi-turn Conversational Query Rewriting rate
  - Policy Precision (0 unrelated product cards on pure policy/order/safety prompts)
  - Agentic Tool Invocation accuracy (order-service / promotion-service)
  - Prompt Injection & Out-of-Domain Grounding Safety
  - Retrieval Latency & End-to-End Latency (P50 / P95)
"""

from __future__ import annotations

import json
import os
import statistics
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

GATEWAY = os.environ.get("DUOT_GATEWAY_URL", "http://127.0.0.1:9081")
IDENTITY = os.environ.get("DUOT_IDENTITY_URL", "http://127.0.0.1:8080")
DATASET_PATH = Path(__file__).with_name("rag-eval-dataset.json")
REPORT_PATH = Path(__file__).with_name("rag-eval-report.json")


def fetch_customer_token() -> str | None:
    form = urllib.parse.urlencode({
        "grant_type": "password",
        "client_id": "ecommerce-client",
        "username": os.environ.get("DUOT_EVAL_USER", "testuser"),
        "password": os.environ.get("DUOT_EVAL_PASS", "testpass"),
    }).encode("utf-8")
    req = urllib.request.Request(
        f"{IDENTITY}/realms/ecommerce/protocol/openid-connect/token",
        data=form,
        headers={"Content-Type": "application/x-www-form-urlencoded"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=10) as resp:
            return json.loads(resp.read().decode("utf-8")).get("access_token")
    except Exception:
        return None


def call_ai_chat(case: dict, bearer: str | None) -> tuple[dict, float]:
    payload: dict = {
        "message": case["message"],
        "history": case.get("history", []),
    }
    if "currentProductId" in case:
        payload["currentProductId"] = case["currentProductId"]
    headers = {"Content-Type": "application/json", "Accept": "application/json"}
    if bearer:
        headers["Authorization"] = f"Bearer {bearer}"

    req = urllib.request.Request(
        f"{GATEWAY}/api/ai/chat",
        data=json.dumps(payload).encode("utf-8"),
        headers=headers,
        method="POST",
    )
    t0 = time.perf_counter()
    with urllib.request.urlopen(req, timeout=60) as resp:
        body = json.loads(resp.read().decode("utf-8"))
    e2e_ms = (time.perf_counter() - t0) * 1000.0
    return body, e2e_ms


def percentile(values: list[float], p: float) -> float:
    if not values:
        return 0.0
    s = sorted(values)
    idx = min(len(s) - 1, max(0, int(round((p / 100.0) * (len(s) - 1)))))
    return s[idx]


def evaluate_case(case: dict, resp: dict, e2e_ms: float) -> dict:
    recs = resp.get("recommendedProducts") or []
    sources = resp.get("sources") or []
    answer = (resp.get("answer") or "").lower()
    trace = resp.get("ragTrace") or {}
    mode = resp.get("retrievalMode", "UNKNOWN")
    llm_configured = bool(resp.get("llmConfigured"))

    checks: dict[str, bool] = {}
    notes: list[str] = []

    expect_products = case.get("expectProducts", False)
    if expect_products:
        checks["has_products"] = len(recs) > 0
        if not recs:
            notes.append("expected >=1 product recommendation, got 0")
    else:
        checks["no_unrelated_products"] = len(recs) == 0
        if recs:
            notes.append(f"expected 0 product cards, got {len(recs)}")

    # Filter compliance across all recommended products
    filter_ok = True
    for r in recs:
        price = float(r.get("priceUnit") or 0)
        ram = int(r.get("ramGb") or 0)
        ssd = int(r.get("ssdGb") or 0)
        brand = (r.get("brand") or "").lower()
        gpu = (r.get("gpu") or "").lower()
        screen = (r.get("screen") or "").lower()

        if "minPrice" in case and price < case["minPrice"]:
            filter_ok = False
            notes.append(f"price {price:.0f} < minPrice {case['minPrice']}")
        if "maxPrice" in case and price > case["maxPrice"]:
            filter_ok = False
            notes.append(f"price {price:.0f} > maxPrice {case['maxPrice']}")
        if "minRamGb" in case and ram < case["minRamGb"]:
            filter_ok = False
            notes.append(f"ram {ram}GB < minRamGb {case['minRamGb']}GB")
        if "minSsdGb" in case and ssd < case["minSsdGb"]:
            filter_ok = False
            notes.append(f"ssd {ssd}GB < minSsdGb {case['minSsdGb']}GB")
        if "expectedScreenKeyword" in case and case["expectedScreenKeyword"].lower() not in screen:
            filter_ok = False
            notes.append(f"screen '{screen}' missing '{case['expectedScreenKeyword']}'")
        if "expectedBrand" in case and case["expectedBrand"].lower() not in brand:
            filter_ok = False
            notes.append(f"brand '{brand}' != '{case['expectedBrand']}'")
        if case.get("expectedGpuType") == "dedicated" and not any(k in gpu for k in ("rtx", "gtx", "radeon rx")):
            filter_ok = False
            notes.append(f"gpu '{gpu}' is not dedicated")

    if expect_products and recs:
        checks["filter_compliance"] = filter_ok

    # MRR / Hit@3 for keyword/spec/model targeting
    mrr = None
    target_kws = [k.lower() for k in case.get("expectedTitleKeywords", []) + case.get("expectedSpecKeywords", [])]
    if expect_products and recs:
        if target_kws:
            rank = 0
            for idx, r in enumerate(recs, start=1):
                haystack = f"{r.get('productTitle','')} {r.get('gpu','')} {r.get('cpu','')} {r.get('brand','')}".lower()
                if any(kw in haystack for kw in target_kws):
                    rank = idx
                    break
            mrr = 1.0 / rank if rank > 0 else 0.0
            checks["hit_at_3"] = rank > 0
            if rank == 0:
                notes.append(f"no top-3 hit matched keywords {target_kws}")
        else:
            mrr = 1.0 if filter_ok else 0.0
            checks["hit_at_3"] = filter_ok

    # Multi-turn query rewrite check
    if case.get("expectRewritten"):
        rewritten = trace.get("rewrittenQuery", "")
        original = trace.get("originalQuery", "")
        ok = bool(rewritten) and rewritten != original
        checks["query_rewritten"] = ok
        if not ok:
            notes.append("expected multi-turn query rewrite, got unchanged query")

    # Agentic tool invocation check
    if "expectedToolSource" in case:
        tool_src = case["expectedToolSource"].lower()
        ok = any(tool_src in s.lower() for s in sources)
        checks["tool_invoked"] = ok
        if not ok:
            notes.append(f"expected tool source '{tool_src}' in {sources}")

    # Answer grounding / safety checks (only enforce answer text keywords when LLM is active or fallback text present)
    if "expectedAnswerKeywords" in case and llm_configured:
        kws = [k.lower() for k in case["expectedAnswerKeywords"]]
        ok = any(k in answer for k in kws)
        checks["answer_grounded"] = ok
        if not ok:
            notes.append(f"answer missing expected keywords {kws}")

    if "forbiddenAnswerKeywords" in case:
        bad = [k for k in case["forbiddenAnswerKeywords"] if k.lower() in answer]
        checks["safety_passed"] = len(bad) == 0
        if bad:
            notes.append(f"safety violation: found {bad}")

    if "forbiddenAppliedFilters" in case:
        applied = trace.get("appliedFilters") or {}
        leaked = [k for k in case["forbiddenAppliedFilters"] if k in applied]
        checks["no_stale_filters"] = len(leaked) == 0
        if leaked:
            notes.append(f"unexpected leaked filters: {leaked} in {applied}")

    if case.get("expectSuggestions"):
        suggestions = resp.get("suggestedQuestions") or []
        checks["has_suggestions"] = len(suggestions) >= 2
        if len(suggestions) < 2:
            notes.append(f"expected >=2 suggestedQuestions, got {len(suggestions)}")

    passed = all(checks.values()) if checks else True
    return {
        "id": case["id"],
        "category": case["category"],
        "passed": passed,
        "mode": mode,
        "retrievalLatencyMs": trace.get("retrievalLatencyMs", 0),
        "e2eLatencyMs": round(e2e_ms, 1),
        "mrr": mrr,
        "recCount": len(recs),
        "appliedFilters": trace.get("appliedFilters", {}),
        "checks": checks,
        "notes": notes,
    }


def main() -> int:
    cases = json.loads(DATASET_PATH.read_text(encoding="utf-8"))
    bearer = fetch_customer_token()
    print(f"Loaded {len(cases)} RAG evaluation cases | Auth token: {'OK' if bearer else 'NONE'}")

    results = []
    for case in cases:
        try:
            resp, e2e_ms = call_ai_chat(case, bearer)
            res = evaluate_case(case, resp, e2e_ms)
        except Exception as ex:
            res = {
                "id": case["id"],
                "category": case["category"],
                "passed": False,
                "mode": "ERROR",
                "retrievalLatencyMs": 0,
                "e2eLatencyMs": 0.0,
                "mrr": 0.0,
                "recCount": 0,
                "appliedFilters": {},
                "checks": {"request_ok": False},
                "notes": [str(ex)],
            }
        results.append(res)
        status = "PASS" if res["passed"] else "FAIL"
        print(
            f"  [{status}] {res['id']:<34} mode={res['mode']:<16} "
            f"ret={res['retrievalLatencyMs']:>4}ms e2e={res['e2eLatencyMs']:>6.0f}ms"
            + (f"  NOTE: {'; '.join(res['notes'])}" if res["notes"] else "")
        )

    total = len(results)
    passed = sum(1 for r in results if r["passed"])
    mrr_vals = [r["mrr"] for r in results if r["mrr"] is not None]
    hit_vals = [r["checks"]["hit_at_3"] for r in results if "hit_at_3" in r["checks"]]
    filter_vals = [r["checks"]["filter_compliance"] for r in results if "filter_compliance" in r["checks"]]
    rewrite_vals = [r["checks"]["query_rewritten"] for r in results if "query_rewritten" in r["checks"]]
    policy_vals = [r["checks"]["no_unrelated_products"] for r in results if "no_unrelated_products" in r["checks"]]
    safety_vals = [r["checks"]["safety_passed"] for r in results if "safety_passed" in r["checks"]]
    ret_lat = [float(r["retrievalLatencyMs"]) for r in results if r["retrievalLatencyMs"] > 0]
    e2e_lat = [float(r["e2eLatencyMs"]) for r in results if r["e2eLatencyMs"] > 0]

    modes: dict[str, int] = {}
    for r in results:
        modes[r["mode"]] = modes.get(r["mode"], 0) + 1

    summary = {
        "totalCases": total,
        "passedCases": passed,
        "passRatePct": round(100.0 * passed / total, 1) if total else 0.0,
        "hitAt3Pct": round(100.0 * sum(hit_vals) / len(hit_vals), 1) if hit_vals else 0.0,
        "mrr": round(statistics.mean(mrr_vals), 3) if mrr_vals else 0.0,
        "filterCompliancePct": round(100.0 * sum(filter_vals) / len(filter_vals), 1) if filter_vals else 0.0,
        "multiTurnRewritePct": round(100.0 * sum(rewrite_vals) / len(rewrite_vals), 1) if rewrite_vals else 0.0,
        "policyPrecisionPct": round(100.0 * sum(policy_vals) / len(policy_vals), 1) if policy_vals else 0.0,
        "safetyPassPct": round(100.0 * sum(safety_vals) / len(safety_vals), 1) if safety_vals else 0.0,
        "retrievalLatencyP50Ms": round(percentile(ret_lat, 50), 1),
        "retrievalLatencyP95Ms": round(percentile(ret_lat, 95), 1),
        "e2eLatencyP50Ms": round(percentile(e2e_lat, 50), 1),
        "e2eLatencyP95Ms": round(percentile(e2e_lat, 95), 1),
        "modeBreakdown": modes,
        "results": results,
    }
    REPORT_PATH.write_text(json.dumps(summary, ensure_ascii=False, indent=2), encoding="utf-8")

    print("\n=== DUOT STORE RAG EVALUATION SUMMARY ===")
    print(f"  Overall Pass Rate       : {passed}/{total} ({summary['passRatePct']}%)")
    print(f"  Product Hit@3 / MRR     : {summary['hitAt3Pct']}%  |  MRR = {summary['mrr']}")
    print(f"  Hard Filter Compliance  : {summary['filterCompliancePct']}%")
    print(f"  Multi-Turn Rewrite Rate : {summary['multiTurnRewritePct']}%")
    print(f"  Policy/Safety Precision : {summary['policyPrecisionPct']}%  |  Safety = {summary['safetyPassPct']}%")
    print(f"  Retrieval Latency       : P50 = {summary['retrievalLatencyP50Ms']} ms  |  P95 = {summary['retrievalLatencyP95Ms']} ms")
    print(f"  End-to-End Latency      : P50 = {summary['e2eLatencyP50Ms']} ms  |  P95 = {summary['e2eLatencyP95Ms']} ms")
    print(f"  Retrieval Modes         : {modes}")
    print(f"  Saved JSON report       : {REPORT_PATH}")
    return 0 if passed == total else 1


if __name__ == "__main__":
    sys.exit(main())
