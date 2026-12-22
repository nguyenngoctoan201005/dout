package com.ecommerce.productservice.messaging;

import org.apache.kafka.clients.admin.NewTopic;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.kafka.annotation.EnableKafka;
import org.springframework.kafka.config.TopicBuilder;

@Configuration
@EnableKafka
@ConditionalOnProperty(name = "duot.store.kafka.enabled", havingValue = "true")
public class ProductKafkaConfig {
    public static final String STOCK_CHANGED_TOPIC = "inventory.stock.changed";
    public static final String CATALOG_CHANGED_TOPIC = "product.catalog.changed";

    @Bean
    public NewTopic stockChangedTopic() {
        return TopicBuilder.name(STOCK_CHANGED_TOPIC)
                .partitions(3)
                .replicas(1)
                .build();
    }

    @Bean
    public NewTopic catalogChangedTopic() {
        return TopicBuilder.name(CATALOG_CHANGED_TOPIC)
                .partitions(3)
                .replicas(1)
                .build();
    }
}
