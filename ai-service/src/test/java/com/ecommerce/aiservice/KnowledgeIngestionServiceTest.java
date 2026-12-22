package com.ecommerce.aiservice;

import com.ecommerce.aiservice.config.AiProperties;
import com.ecommerce.aiservice.dto.AiDtos.CatalogCategory;
import com.ecommerce.aiservice.dto.AiDtos.CatalogProduct;
import com.ecommerce.aiservice.dto.AiDtos.PolicyDoc;
import com.ecommerce.aiservice.service.CatalogKnowledgeClient;
import com.ecommerce.aiservice.service.KnowledgeIngestionService;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.ai.document.Document;
import org.springframework.ai.vectorstore.VectorStore;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.client.RestClient;

import java.math.BigDecimal;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class KnowledgeIngestionServiceTest {

    private static AiProperties props() {
        return new AiProperties(
                "", "openai/gpt-oss-20b", "https://openrouter.ai/api",
                "http://localhost:11434", "bge-m3:latest",
                "http://localhost:8086/product", "http://localhost:8087/promotion", "http://localhost:8084/order",
                "secret", false
        );
    }

    private static CatalogProduct sample(int id) {
        return new CatalogProduct(
                id, "Laptop " + id, "/products/demo.png", "SKU-" + id,
                BigDecimal.valueOf(18_000_000L), BigDecimal.valueOf(19_000_000L),
                4.5, 2, 12, null, 5,
                new CatalogCategory(1, "Laptop"), "Desc", "Lenovo",
                "i5", "Iris Xe", "integrated", 16, 512, "14 FHD"
        );
    }

    @Test
    void reindexAllUpsertsWithoutTruncateAndDeletesOnlyStaleIds() {
        VectorStore vectorStore = mock(VectorStore.class);
        JdbcTemplate jdbc = mock(JdbcTemplate.class);
        CatalogKnowledgeClient catalogClient = mock(CatalogKnowledgeClient.class);

        when(catalogClient.fetchAllProducts()).thenReturn(List.of(sample(1)));
        when(catalogClient.fetchRecentReviews(1)).thenReturn(List.of());
        when(catalogClient.storePolicies()).thenReturn(List.of(new PolicyDoc("p1", "Policy", "Content")));
        when(jdbc.queryForList(anyString(), eq(String.class))).thenReturn(List.of("stale-uuid-1"));

        var service = new KnowledgeIngestionService(vectorStore, jdbc, catalogClient, props(), new ObjectMapper(), RestClient.builder());
        var res = service.reindexAll();

        assertThat(res.productsIndexed()).isEqualTo(1);
        assertThat(res.policiesIndexed()).isEqualTo(1);
        verify(jdbc, never()).execute(anyString());
        verify(vectorStore).add(anyList());
        verify(vectorStore).delete(List.of("stale-uuid-1"));
    }

    @Test
    void reindexAllDoesNotDeleteExistingVectorsWhenEmbeddingFails() {
        VectorStore vectorStore = mock(VectorStore.class);
        JdbcTemplate jdbc = mock(JdbcTemplate.class);
        CatalogKnowledgeClient catalogClient = mock(CatalogKnowledgeClient.class);

        when(catalogClient.fetchAllProducts()).thenReturn(List.of(sample(1)));
        when(catalogClient.fetchRecentReviews(1)).thenReturn(List.of());
        when(catalogClient.storePolicies()).thenReturn(List.of());
        doThrow(new RuntimeException("Ollama offline")).when(vectorStore).add(anyList());

        var service = new KnowledgeIngestionService(vectorStore, jdbc, catalogClient, props(), new ObjectMapper(), RestClient.builder());

        assertThatThrownBy(service::reindexAll).isInstanceOf(RuntimeException.class);
        verify(jdbc, never()).execute(anyString());
        verify(vectorStore, never()).delete(anyList());
    }
}
