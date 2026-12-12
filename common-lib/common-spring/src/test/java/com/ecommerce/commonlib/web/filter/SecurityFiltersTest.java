package com.ecommerce.commonlib.web.filter;

import com.ecommerce.commonlib.constants.MdcKey;
import jakarta.servlet.FilterChain;
import org.junit.jupiter.api.Test;
import org.slf4j.MDC;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;

import java.util.concurrent.atomic.AtomicReference;

import static org.assertj.core.api.Assertions.assertThat;

class SecurityFiltersTest {

    @Test
    void httpLoggingFilterRedactsSensitiveQueryAndBodyFields() {
        String redactedQuery = HttpLoggingFilter.redactQuery("code=abc123&state=xyz&page=1&ticket=t999");
        assertThat(redactedQuery).isEqualTo("code=[REDACTED]&state=[REDACTED]&page=1&ticket=[REDACTED]");

        String redactedBody = HttpLoggingFilter.redactBody(
                "{\"username\":\"alice\",\"password\":\"Secret123!\",\"refreshToken\":\"rt-1\",\"phone\":\"0909123456\"}");
        assertThat(redactedBody)
                .contains("\"username\":\"alice\"")
                .contains("\"password\":\"[REDACTED]\"")
                .contains("\"refreshToken\":\"[REDACTED]\"")
                .contains("\"phone\":\"[REDACTED]\"")
                .doesNotContain("Secret123!")
                .doesNotContain("rt-1")
                .doesNotContain("0909123456");
    }

    @Test
    void correlationIdFilterSanitizesCrlfAndPreservesUpstreamTraceId() throws Exception {
        CorrelationIdFilter filter = new CorrelationIdFilter();
        MockHttpServletRequest request = new MockHttpServletRequest("GET", "/api/test");
        request.addHeader(CorrelationIdFilter.CORRELATION_ID_HEADER, "corr-123\r\nINJECTED");
        MockHttpServletResponse response = new MockHttpServletResponse();

        MDC.put(MdcKey.TRACE_ID, "upstream-trace");
        AtomicReference<String> seenCorr = new AtomicReference<>();
        try {
            FilterChain chain = (req, res) -> seenCorr.set(MDC.get(MdcKey.CORRELATION_ID));
            filter.doFilter(request, response, chain);

            assertThat(seenCorr.get()).isEqualTo("corr-123INJECTED");
            assertThat(response.getHeader(CorrelationIdFilter.CORRELATION_ID_HEADER)).isEqualTo("corr-123INJECTED");
            assertThat(MDC.get(MdcKey.TRACE_ID)).isEqualTo("upstream-trace");
        } finally {
            MDC.clear();
        }
    }
}
