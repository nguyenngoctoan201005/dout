package com.ecommerce.aiservice.controller;

import com.ecommerce.aiservice.config.AiProperties;
import com.ecommerce.aiservice.dto.AiDtos.AiStatusResponse;
import com.ecommerce.aiservice.dto.AiDtos.ChatRequest;
import com.ecommerce.aiservice.dto.AiDtos.ChatResponse;
import com.ecommerce.aiservice.dto.AiDtos.CompareRequest;
import com.ecommerce.aiservice.dto.AiDtos.CompareResponse;
import com.ecommerce.aiservice.dto.AiDtos.GenerateDescriptionRequest;
import com.ecommerce.aiservice.dto.AiDtos.GenerateDescriptionResponse;
import com.ecommerce.aiservice.dto.AiDtos.ProductInsightsResponse;
import com.ecommerce.aiservice.dto.AiDtos.ReindexResponse;
import com.ecommerce.aiservice.service.KnowledgeIngestionService;
import com.ecommerce.aiservice.service.RagChatService;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;

@RestController
public class AiController {
    private final RagChatService ragChatService;
    private final KnowledgeIngestionService ingestionService;
    private final byte[] internalKey;

    public AiController(RagChatService ragChatService, KnowledgeIngestionService ingestionService, AiProperties props) {
        this.ragChatService = ragChatService;
        this.ingestionService = ingestionService;
        this.internalKey = props.internalKey().getBytes(StandardCharsets.UTF_8);
    }

    @PostMapping("/api/ai/chat")
    public ChatResponse chat(
            @RequestBody @Valid ChatRequest request,
            @RequestHeader(value = "Authorization", required = false) String authorization) {
        return ragChatService.chat(request, authorization);
    }

    @PostMapping(value = "/api/ai/chat/stream", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    public SseEmitter streamChat(
            @RequestBody @Valid ChatRequest request,
            @RequestHeader(value = "Authorization", required = false) String authorization,
            HttpServletResponse response) {
        response.setHeader("X-Accel-Buffering", "no");
        response.setHeader("Cache-Control", "no-cache");
        return ragChatService.streamChat(request, authorization);
    }

    @PostMapping("/api/ai/compare")
    public CompareResponse compare(@RequestBody @Valid CompareRequest request) {
        return ragChatService.compareProducts(request);
    }

    @GetMapping("/api/ai/products/{productId}/insights")
    public ProductInsightsResponse productInsights(@PathVariable int productId) {
        try {
            return ragChatService.getProductInsights(productId);
        } catch (IllegalArgumentException ex) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, ex.getMessage());
        }
    }

    @PostMapping("/api/ai/generate-description")
    @PreAuthorize("hasAuthority('ADMIN')")
    public GenerateDescriptionResponse generateDescription(@RequestBody @Valid GenerateDescriptionRequest request) {
        try {
            return ragChatService.generateDescription(request);
        } catch (IllegalStateException ex) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, ex.getMessage());
        }
    }

    @GetMapping("/api/ai/status")
    public AiStatusResponse status() {
        return ingestionService.getStatus();
    }

    @PostMapping("/api/ai/reindex")
    @PreAuthorize("hasAuthority('ADMIN')")
    public ReindexResponse reindexAdmin() {
        return ingestionService.reindexAll();
    }

    @PostMapping("/internal/ai/reindex")
    public ReindexResponse reindexInternal(@RequestHeader("X-Internal-Key") String key) {
        if (internalKey.length == 0 || !MessageDigest.isEqual(internalKey, key.getBytes(StandardCharsets.UTF_8))) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        }
        return ingestionService.reindexAll();
    }
}
