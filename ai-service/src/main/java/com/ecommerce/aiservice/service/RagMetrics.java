package com.ecommerce.aiservice.service;

import io.micrometer.core.instrument.Counter;
import io.micrometer.core.instrument.DistributionSummary;
import io.micrometer.core.instrument.MeterRegistry;
import io.micrometer.core.instrument.Timer;
import io.micrometer.core.instrument.simple.SimpleMeterRegistry;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.util.List;

@Component
public class RagMetrics {

    private final MeterRegistry registry;

    @Autowired
    public RagMetrics(MeterRegistry registry) {
        this.registry = registry != null ? registry : new SimpleMeterRegistry();
        preRegisterMetrics();
    }

    public static RagMetrics noop() {
        return new RagMetrics(new SimpleMeterRegistry());
    }

    private void preRegisterMetrics() {
        for (String mode : List.of("HYBRID_RRF", "RAG_PGVECTOR", "KEYWORD_FALLBACK", "AGENT_TOOL", "GUARDRAIL_BLOCKED")) {
            Counter.builder("duot_ai_rag_requests_total")
                    .description("Total AI RAG chat requests by retrieval mode and outcome status")
                    .tag("mode", mode)
                    .tag("status", "success")
                    .register(registry);
            Timer.builder("duot_ai_rag_retrieval_seconds")
                    .description("RAG retrieval latency (pre-filtering + vector + lexical RRF)")
                    .tag("mode", mode)
                    .publishPercentileHistogram()
                    .register(registry);
        }
        for (String endpoint : List.of("chat", "stream", "compare", "insights", "description")) {
            Timer.builder("duot_ai_llm_latency_seconds")
                    .description("Upstream LLM completion latency by AI endpoint")
                    .tag("endpoint", endpoint)
                    .publishPercentileHistogram()
                    .register(registry);
        }
        for (String tool : List.of("getMyRecentOrders", "validateVoucherCode", "getMyWarrantyClaims")) {
            Counter.builder("duot_ai_tool_calls_total")
                    .description("Total Agentic RAG tool invocations")
                    .tag("tool", tool)
                    .register(registry);
        }
    }

    public void recordFeedback(String rating, String mode) {
        Counter.builder("duot_ai_feedback_total")
                .description("User thumbs-up / thumbs-down feedback on AI chat answers")
                .tag("rating", safe(rating).toUpperCase())
                .tag("mode", safe(mode))
                .register(registry)
                .increment();
    }

    public void recordRequest(String mode, String status) {
        Counter.builder("duot_ai_rag_requests_total")
                .description("Total AI RAG chat requests by retrieval mode and outcome status")
                .tag("mode", safe(mode))
                .tag("status", safe(status))
                .register(registry)
                .increment();
    }

    public void recordRetrieval(String mode, long latencyMs, int hitCount, double topScore) {
        String m = safe(mode);
        Timer.builder("duot_ai_rag_retrieval_seconds")
                .description("RAG retrieval latency (pre-filtering + vector + lexical RRF)")
                .tag("mode", m)
                .publishPercentileHistogram()
                .register(registry)
                .record(Duration.ofMillis(Math.max(0L, latencyMs)));

        DistributionSummary.builder("duot_ai_rag_hits")
                .description("Number of documents/products fused in RAG retrieval")
                .tag("mode", m)
                .register(registry)
                .record(Math.max(0, hitCount));

        if (topScore > 0.0) {
            DistributionSummary.builder("duot_ai_rag_top_score")
                    .description("Top fused RAG relevance score (0..100)")
                    .tag("mode", m)
                    .register(registry)
                    .record(Math.min(100.0, topScore * 100.0));
        }
    }

    public void recordLlmLatency(String endpoint, long latencyMs) {
        Timer.builder("duot_ai_llm_latency_seconds")
                .description("Upstream LLM completion latency by AI endpoint")
                .tag("endpoint", safe(endpoint))
                .publishPercentileHistogram()
                .register(registry)
                .record(Duration.ofMillis(Math.max(0L, latencyMs)));
    }

    public void recordToolCall(String toolName) {
        Counter.builder("duot_ai_tool_calls_total")
                .description("Total Agentic RAG tool invocations")
                .tag("tool", safe(toolName))
                .register(registry)
                .increment();
    }

    private static String safe(String value) {
        return (value == null || value.isBlank()) ? "unknown" : value;
    }
}
