package com.trendzy.api.controller;

import com.trendzy.api.repository.TrendRepository;
import com.trendzy.api.model.Trend;
import org.junit.jupiter.api.Test;
import org.springframework.data.domain.Pageable;
import org.springframework.data.mongodb.core.ReactiveMongoTemplate;
import org.springframework.web.server.ResponseStatusException;
import reactor.core.publisher.Flux;
import reactor.core.publisher.Mono;
import java.util.List;
import java.util.Map;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class TrendControllerTest {
    private final TrendRepository repository = mock(TrendRepository.class);
    private final ReactiveMongoTemplate mongoTemplate = mock(ReactiveMongoTemplate.class);
    private final TrendController controller = new TrendController(repository, mongoTemplate);

    @Test void choicesStayStableForTheWholeLaneWhileResultsAndTotalUseCombinedFilters() {
        when(mongoTemplate.find(any(org.springframework.data.mongodb.core.query.Query.class), eq(Trend.class)))
                .thenReturn(Flux.just(Trend.builder().id("baggy").build()));
        when(mongoTemplate.count(any(org.springframework.data.mongodb.core.query.Query.class), eq(Trend.class))).thenReturn(Mono.just(13L));
        var result = controller.getFilteredTrends("JEANS", "Baggy Jeans", 1, 12, "WOMEN", 1000.0, 2000.0, true).block();
        assertEquals(13L, result.get("totalElements"));
        assertEquals(false, result.get("hasMore"));
        assertEquals(List.of("Baggy Jeans", "Relaxed & Straight Fit", "Wide-Leg Jeans", "Bootcut & Flared Jeans", "Cargo & Utility Jeans"),
                result.get("subcategories"));
        verify(mongoTemplate).count(argThat(query -> query.getSkip() == 0 && query.getLimit() == 0
                && query.getQueryObject().containsKey("subcategory")
                && query.getQueryObject().containsKey("signalProducts.underdog.price")), eq(Trend.class));
        verifyNoInteractions(repository);
    }

    @Test void invalidPriceIsBadRequestOverHttp() {
        org.springframework.test.web.reactive.server.WebTestClient.bindToController(controller).build()
                .get().uri("/api/v2/trends?category=JEANS&minPrice=2000&maxPrice=1000").exchange().expectStatus().isBadRequest();
        verifyNoInteractions(mongoTemplate, repository);
    }

    @Test void legacyUnknownAndMissingProductsAreReturnedAsUnisex() {
        Trend unknown = Trend.builder().id("unknown").signalProducts(Trend.SignalProducts.builder()
                .underdog(Trend.ProductDetail.builder().audience("UNKNOWN").build()).build()).build();
        Trend missing = Trend.builder().id("missing").signalProducts(Trend.SignalProducts.builder()
                .underdog(Trend.ProductDetail.builder().build()).build()).build();
        when(mongoTemplate.find(any(org.springframework.data.mongodb.core.query.Query.class), eq(Trend.class)))
                .thenReturn(Flux.just(unknown, missing));
        when(mongoTemplate.count(any(org.springframework.data.mongodb.core.query.Query.class), eq(Trend.class))).thenReturn(Mono.just(2L));
        var client = org.springframework.test.web.reactive.server.WebTestClient.bindToController(controller).build();
        for (String audience : List.of("MEN", "WOMEN")) {
            client.get().uri("/api/v2/trends?category=JEANS&audience=" + audience).exchange()
                    .expectStatus().isOk().expectBody()
                    .jsonPath("$.content[0].signalProducts.underdog.audience").isEqualTo("UNISEX")
                    .jsonPath("$.content[1].signalProducts.underdog.audience").isEqualTo("UNISEX")
                    .jsonPath("$.content[1].signalProducts.underdog.audienceSource").isEqualTo("default:unknown-as-unisex");
        }
    }

    @Test void existingClientsDefaultToAllWithoutAnAudienceParameter() {
        when(mongoTemplate.find(any(org.springframework.data.mongodb.core.query.Query.class), eq(Trend.class))).thenReturn(Flux.empty());
        when(mongoTemplate.count(any(org.springframework.data.mongodb.core.query.Query.class), eq(Trend.class))).thenReturn(Mono.just(0L));
        org.springframework.test.web.reactive.server.WebTestClient.bindToController(controller).build()
                .get().uri("/api/v2/trends?category=JEANS").exchange()
                .expectStatus().isOk().expectBody().jsonPath("$.audience").isEqualTo("ALL");
    }

}
