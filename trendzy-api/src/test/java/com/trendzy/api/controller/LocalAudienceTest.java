package com.trendzy.api.controller;

import com.mongodb.reactivestreams.client.MongoClients;
import com.trendzy.api.model.Trend;
import com.trendzy.api.repository.TrendRepository;
import java.util.*;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfSystemProperty;
import org.springframework.data.mongodb.core.ReactiveMongoTemplate;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.mock;

/** Opt-in read-only check against the local development catalog. */
@EnabledIfSystemProperty(named = "localAudience", matches = "true")
class LocalAudienceTest {
    @Test void checkPages() {
        try (var client = MongoClients.create("mongodb://localhost:27017/trendzy?directConnection=true")) {
            var controller = new TrendController(mock(TrendRepository.class), new ReactiveMongoTemplate(client, "trendzy"));
            for (String lane : List.of("JEANS", "SHIRTS", "TEES", "OUTERWEAR", "SNEAKERS", "CAPS")) {
                for (String fit : List.of("MEN", "WOMEN")) {
                    Set<String> seen = new HashSet<>();
                    int shared = 0;
                    for (int page = 0; ; page++) {
                        var result = controller.getFilteredTrends(lane, null, page, 12, fit, null, null, false).block();
                        for (Object row : (List<?>) result.get("content")) {
                            Trend trend = (Trend) row;
                            assertTrue(seen.add(trend.getId()));
                            var product = trend.getSignalProducts().getUnderdog();
                            if ("UNISEX".equals(product.getAudience())) shared++;
                            else {
                                assertEquals(fit, product.getAudience());
                                assertEquals(0, shared);
                            }
                        }
                        if (!Boolean.TRUE.equals(result.get("hasMore"))) {
                            assertEquals(((Number) result.get("totalElements")).intValue(), seen.size());
                            break;
                        }
                    }
                    System.out.printf("LOCAL %s %s specific=%d shared=%d%n", lane, fit, seen.size()-shared, shared);
                }
            }
        }
    }
}
