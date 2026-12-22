package com.ecommerce.aiservice;

import com.ecommerce.aiservice.config.AiProperties;
import com.ecommerce.aiservice.dto.AiDtos.CatalogCategory;
import com.ecommerce.aiservice.dto.AiDtos.CatalogProduct;
import com.ecommerce.aiservice.dto.AiDtos.ChatRequest;
import com.ecommerce.aiservice.dto.AiDtos.ChatResponse;
import com.ecommerce.aiservice.dto.AiDtos.CompareRequest;
import com.ecommerce.aiservice.dto.AiDtos.ProductInsightsResponse;
import com.ecommerce.aiservice.dto.AiDtos.ProductReviewItem;
import com.ecommerce.aiservice.service.AgentToolsFactory;
import com.ecommerce.aiservice.service.CatalogKnowledgeClient;
import com.ecommerce.aiservice.service.RagChatService;
import org.junit.jupiter.api.Test;
import org.springframework.ai.chat.client.ChatClient;
import org.springframework.ai.chat.messages.AssistantMessage;
import org.springframework.ai.chat.model.ChatModel;
import org.springframework.ai.chat.model.Generation;
import org.springframework.ai.chat.prompt.Prompt;
import org.springframework.ai.document.Document;
import org.springframework.ai.vectorstore.SearchRequest;
import org.springframework.ai.vectorstore.VectorStore;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class RagChatServiceTest {

    private static CatalogProduct sampleLaptop(int id, String title, String brand, long price, String gpuType) {
        return new CatalogProduct(
                id, title, "/products/demo.png", "SKU-" + id,
                BigDecimal.valueOf(price), BigDecimal.valueOf(price + 1_000_000L),
                4.8, 12, 12, null, 8,
                new CatalogCategory(1, "Laptop"), "Mô tả demo", brand,
                "Intel Core i5-13420H", "dedicated".equals(gpuType) ? "NVIDIA GeForce RTX 4050" : "Intel Iris Xe",
                gpuType, 16, 512, "15.6 FHD"
        );
    }

    private static AiProperties props(String apiKey, String model) {
        return new AiProperties(
                apiKey, model, "https://openrouter.ai/api",
                "http://localhost:11434", "bge-m3:latest",
                "http://localhost:8086/product", "http://localhost:8087/promotion", "http://localhost:8084/order",
                "secret", false
        );
    }

    @Test
    void returnsRagRecommendationsAndFallbackNoticeWhenOpenRouterNotConfigured() {
        ChatModel chatModel = mock(ChatModel.class);
        VectorStore vectorStore = mock(VectorStore.class);
        CatalogKnowledgeClient catalogClient = mock(CatalogKnowledgeClient.class);

        CatalogProduct gaming = sampleLaptop(101, "ASUS TUF Gaming F15", "ASUS", 22_990_000L, "dedicated");
        when(catalogClient.fetchAllProducts()).thenReturn(List.of(gaming));
        when(vectorStore.similaritySearch(any(SearchRequest.class))).thenReturn(List.of(
                new Document("doc-1", "ASUS TUF Gaming F15 RTX 4050", Map.of(
                        "type", "product", "productId", 101, "title", "ASUS TUF Gaming F15"
                ))
        ));

        RagChatService service = new RagChatService(ChatClient.builder(chatModel), vectorStore, catalogClient, null, props("", ""));
        ChatResponse response = service.chat(new ChatRequest("Tìm laptop gaming RTX", List.of(), null, null));

        assertThat(response.llmConfigured()).isFalse();
        assertThat(response.retrievalMode()).isEqualTo("RAG_PGVECTOR");
        assertThat(response.recommendedProducts()).hasSize(1);
        assertThat(response.recommendedProducts().getFirst().productTitle()).isEqualTo("ASUS TUF Gaming F15");
        assertThat(response.answer()).contains("OPENROUTER_API_KEY");
    }

    @Test
    void callsOpenRouterChatModelWithRagContextWhenConfigured() {
        ChatModel chatModel = mock(ChatModel.class);
        VectorStore vectorStore = mock(VectorStore.class);
        CatalogKnowledgeClient catalogClient = mock(CatalogKnowledgeClient.class);

        CatalogProduct office = sampleLaptop(202, "Lenovo ThinkPad E14", "Lenovo", 17_490_000L, "integrated");
        when(catalogClient.fetchAllProducts()).thenReturn(List.of(office));
        when(vectorStore.similaritySearch(any(SearchRequest.class))).thenReturn(List.of(
                new Document("doc-2", "Lenovo ThinkPad E14 16GB RAM", Map.of(
                        "type", "product", "productId", 202, "title", "Lenovo ThinkPad E14"
                ))
        ));
        when(chatModel.call(any(Prompt.class))).thenReturn(
                new org.springframework.ai.chat.model.ChatResponse(List.of(new Generation(
                        new AssistantMessage("Gợi ý Lenovo ThinkPad E14 (17.490.000 VND) phù hợp lập trình.")
                )))
        );

        RagChatService service = new RagChatService(
                ChatClient.builder(chatModel), vectorStore, catalogClient, null,
                props("test-openrouter-key", "google/gemini-2.0-flash-001")
        );
        ChatResponse response = service.chat(new ChatRequest("Laptop lập trình dưới 20 triệu", List.of(), null, null));

        assertThat(response.llmConfigured()).isTrue();
        assertThat(response.model()).isEqualTo("google/gemini-2.0-flash-001");
        assertThat(response.answer()).contains("ThinkPad E14");
        assertThat(response.recommendedProducts()).extracting("productId").containsExactly(202);
    }

    @Test
    void fallsBackToKeywordRankingWhenVectorStoreThrows() {
        ChatModel chatModel = mock(ChatModel.class);
        VectorStore vectorStore = mock(VectorStore.class);
        CatalogKnowledgeClient catalogClient = mock(CatalogKnowledgeClient.class);

        CatalogProduct budget = sampleLaptop(303, "Acer Aspire 5", "Acer", 13_490_000L, "integrated");
        CatalogProduct expensive = sampleLaptop(304, "ASUS ROG Strix", "ASUS", 34_990_000L, "dedicated");
        when(catalogClient.fetchAllProducts()).thenReturn(List.of(budget, expensive));
        when(catalogClient.storePolicies()).thenReturn(List.of());
        when(vectorStore.similaritySearch(any(SearchRequest.class))).thenThrow(new RuntimeException("Ollama offline"));

        RagChatService service = new RagChatService(ChatClient.builder(chatModel), vectorStore, catalogClient, null, props("", ""));
        ChatResponse response = service.chat(new ChatRequest("Laptop sinh viên dưới 15 triệu", List.of(), null, null));

        assertThat(response.retrievalMode()).isEqualTo("KEYWORD_FALLBACK");
        assertThat(response.recommendedProducts()).extracting("productId").containsExactly(303);
    }

    @Test
    void omitsProductCardsOnPurePolicyQuestions() {
        ChatModel chatModel = mock(ChatModel.class);
        VectorStore vectorStore = mock(VectorStore.class);
        CatalogKnowledgeClient catalogClient = mock(CatalogKnowledgeClient.class);

        CatalogProduct sample = sampleLaptop(1, "Dell Inspiron 14", "Dell", 16_490_000L, "integrated");
        when(catalogClient.fetchAllProducts()).thenReturn(List.of(sample));
        when(vectorStore.similaritySearch(any(SearchRequest.class))).thenReturn(List.of(
                new Document("pol-1", "Bảo hành 12 tháng, mã DUOT10 giảm 10%", Map.of("type", "policy", "title", "Chính sách bảo hành")),
                new Document("prod-1", "Dell Inspiron 14", Map.of("type", "product", "productId", 1, "title", "Dell Inspiron 14"))
        ));
        when(chatModel.call(any(Prompt.class))).thenReturn(
                new org.springframework.ai.chat.model.ChatResponse(List.of(new Generation(
                        new AssistantMessage("Bảo hành 12 tháng chính hãng và mã giảm giá DUOT10.")
                )))
        );

        RagChatService service = new RagChatService(
                ChatClient.builder(chatModel), vectorStore, catalogClient, null,
                props("test-openrouter-key", "openai/gpt-oss-20b")
        );
        ChatResponse response = service.chat(new ChatRequest("Chính sách bảo hành 12 tháng và mã giảm giá là gì?", List.of(), null, null));

        assertThat(response.recommendedProducts()).isEmpty();
        assertThat(response.answer()).contains("DUOT10");
    }

    @Test
    void comparesTwoSelectedLaptopsWithOpenRouter() {
        ChatModel chatModel = mock(ChatModel.class);
        VectorStore vectorStore = mock(VectorStore.class);
        CatalogKnowledgeClient catalogClient = mock(CatalogKnowledgeClient.class);

        CatalogProduct a = sampleLaptop(10, "Acer Nitro V 15", "Acer", 21_990_000L, "dedicated");
        CatalogProduct b = sampleLaptop(11, "ASUS TUF Gaming A15", "ASUS", 24_990_000L, "dedicated");
        when(catalogClient.fetchAllProducts()).thenReturn(List.of(a, b));
        when(chatModel.call(any(Prompt.class))).thenReturn(
                new org.springframework.ai.chat.model.ChatResponse(List.of(new Generation(
                        new AssistantMessage("**Khuyên chọn:** Nitro V 15 tiết kiệm hơn, TUF A15 pin khỏe hơn.")
                )))
        );

        RagChatService service = new RagChatService(
                ChatClient.builder(chatModel), vectorStore, catalogClient, null,
                props("test-openrouter-key", "openai/gpt-oss-20b")
        );
        var res = service.compareProducts(new CompareRequest(List.of(10, 11), "Gaming"));

        assertThat(res.llmConfigured()).isTrue();
        assertThat(res.analysis()).contains("Khuyên chọn");
    }

    @Test
    void computesFitScoresAndGeneratesProductInsights() {
        ChatModel chatModel = mock(ChatModel.class);
        VectorStore vectorStore = mock(VectorStore.class);
        CatalogKnowledgeClient catalogClient = mock(CatalogKnowledgeClient.class);

        CatalogProduct gaming = sampleLaptop(11, "ASUS TUF Gaming A15", "ASUS", 24_990_000L, "dedicated");
        when(catalogClient.fetchProductById(11)).thenReturn(gaming);
        when(catalogClient.fetchRecentReviews(11)).thenReturn(List.of(
                new ProductReviewItem("Minh", 5, "Chạy mượt, tản nhiệt tốt")
        ));
        when(chatModel.call(any(Prompt.class))).thenReturn(
                new org.springframework.ai.chat.model.ChatResponse(List.of(new Generation(
                        new AssistantMessage("**Ưu điểm:** RTX 4050 mạnh, tản nhiệt mát.")
                )))
        );

        RagChatService service = new RagChatService(
                ChatClient.builder(chatModel), vectorStore, catalogClient, mock(AgentToolsFactory.class),
                props("test-openrouter-key", "openai/gpt-oss-20b")
        );
        ProductInsightsResponse insights = service.getProductInsights(11);

        assertThat(insights.reviewCount()).isEqualTo(1);
        assertThat(insights.fitScores().gaming()).isGreaterThanOrEqualTo(90);
        assertThat(insights.summary()).contains("RTX 4050");
    }

    @Test
    void reusesCachedCatalogAcrossConsecutiveRequests() {
        ChatModel chatModel = mock(ChatModel.class);
        VectorStore vectorStore = mock(VectorStore.class);
        CatalogKnowledgeClient catalogClient = mock(CatalogKnowledgeClient.class);

        CatalogProduct office = sampleLaptop(202, "Lenovo ThinkPad E14", "Lenovo", 17_490_000L, "integrated");
        when(catalogClient.fetchAllProducts()).thenReturn(List.of(office));
        when(vectorStore.similaritySearch(any(SearchRequest.class))).thenReturn(List.of(
                new Document("doc-2", "Lenovo ThinkPad E14", Map.of("type", "product", "productId", 202, "title", "Lenovo ThinkPad E14"))
        ));

        RagChatService service = new RagChatService(ChatClient.builder(chatModel), vectorStore, catalogClient, null, props("", ""));
        service.chat(new ChatRequest("Laptop ThinkPad", List.of(), null, null));
        service.chat(new ChatRequest("Laptop văn phòng", List.of(), null, null));

        verify(catalogClient, times(1)).fetchAllProducts();
    }

    @Test
    void generateDescriptionWrapsLlmFailureAsIllegalState() {
        ChatModel chatModel = mock(ChatModel.class);
        VectorStore vectorStore = mock(VectorStore.class);
        CatalogKnowledgeClient catalogClient = mock(CatalogKnowledgeClient.class);
        when(chatModel.call(any(Prompt.class))).thenThrow(new RuntimeException("OpenRouter 503"));

        RagChatService service = new RagChatService(
                ChatClient.builder(chatModel), vectorStore, catalogClient, null,
                props("test-openrouter-key", "openai/gpt-oss-20b")
        );
        var req = new com.ecommerce.aiservice.dto.AiDtos.GenerateDescriptionRequest(
                "Lenovo ThinkPad E14", "Lenovo", "Core i5", "Iris Xe", 16, 512, "14 FHD", BigDecimal.valueOf(17_990_000)
        );
        assertThatThrownBy(() -> service.generateDescription(req))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("temporarily unavailable");
    }
}
