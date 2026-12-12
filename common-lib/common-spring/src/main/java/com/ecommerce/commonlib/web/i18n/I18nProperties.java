package com.ecommerce.commonlib.web.i18n;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

import java.nio.charset.Charset;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.List;
import java.util.Locale;

/**
 * Tunables for the resource-bundle {@code MessageSource}.
 * Resolves service-specific {@code messages/messages_*.properties} first, falling back to
 * {@code messages/common-messages_*.properties} shipped by {@code common-core}.
 */
@ConfigurationProperties(prefix = "ecommerce.i18n")
public record I18nProperties(
        List<String> basenames,
        Locale defaultLocale,
        Charset encoding,
        Duration cacheDuration,
        @DefaultValue("false") boolean fallbackToSystemLocale,
        @DefaultValue("true") boolean useCodeAsDefaultMessage
) {
    public I18nProperties {
        if (basenames == null || basenames.isEmpty()) {
            basenames = List.of("classpath:messages/messages", "classpath:messages/common-messages");
        }
        if (defaultLocale == null) {
            defaultLocale = Locale.forLanguageTag("vi");
        }
        if (encoding == null) {
            encoding = StandardCharsets.UTF_8;
        }
        if (cacheDuration == null) {
            cacheDuration = Duration.ofHours(1);
        }
    }
}
