package com.trendzy.api.search;

import com.trendzy.api.controller.StoreTypes;
import com.trendzy.api.model.ApprovedTaxonomy;
import com.trendzy.api.model.Trend;
import com.trendzy.api.service.CatalogFilterQuery;
import jakarta.annotation.PreDestroy;
import java.time.Duration;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.stream.Collectors;
import org.bson.Document;
import org.springframework.data.mongodb.core.query.BasicQuery;
import org.springframework.data.mongodb.core.query.Query;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.data.mongodb.core.ReactiveMongoTemplate;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;
import reactor.core.Disposable;
import reactor.core.publisher.Flux;
import reactor.core.publisher.Mono;

/** Keeps the search index in memory. A failed refresh leaves the previous index serving. */
@Service
@RequiredArgsConstructor
@Slf4j
public class SearchService {
    static final Duration REFRESH_EVERY = Duration.ofMinutes(30);
    /** How soon admin edits show up, and how soon a failed load is retried. */
    private static final Duration CHECK_EVERY = Duration.ofSeconds(2);
    private static final Duration RETRY_AFTER = Duration.ofMinutes(2);
    /** The free Atlas tier is slow; a short limit meant the first load never finished and search stayed down. */
    private static final Duration LOAD_TIMEOUT = Duration.ofMinutes(3);

    private final ReactiveMongoTemplate mongoTemplate;
    private final CatalogSearch catalogSearch;
    private volatile SearchIndex index;
    private volatile long nextRefresh = System.nanoTime();
    private Disposable refreshing;

    @EventListener(ApplicationReadyEvent.class)
    void start() {
        refreshing = Flux.interval(Duration.ZERO, CHECK_EVERY)
                .onBackpressureDrop()
                .concatMap(tick -> System.nanoTime() - nextRefresh >= 0 ? refresh() : Mono.empty(), 1)
                .subscribe();
    }

    @PreDestroy
    void stop() {
        if (refreshing != null) refreshing.dispose();
    }

    /** Called after an admin edit. Edits made during a load cause another load. */
    public void requestRefresh() {
        nextRefresh = System.nanoTime();
    }

    Mono<Void> refresh() {
        return Mono.defer(() -> {
            if (!catalogSearch.hasLoaded()) return Mono.empty();
            // Set before loading so a request made meanwhile is not lost.
            nextRefresh = System.nanoTime() + REFRESH_EVERY.toNanos();
            return Flux.fromIterable(ApprovedTaxonomy.categories())
                    .concatMap(category -> mongoTemplate.find(withoutPool(
                            CatalogFilterQuery.build(category, "ALL", null, null, null)), Trend.class))
                    .collectList()
                    .timeout(LOAD_TIMEOUT)
                    .doOnNext(trends -> {
                        var keys = trends.stream().map(SearchService::productKey).filter(Objects::nonNull).collect(Collectors.toSet());
                        index = new SearchIndex(trends, catalogSearch.retailerGroups(keys));
                        log.info("[SEARCH] Indexed {} products", index.size());
                    })
                    .then();
        }).onErrorResume(error -> {
            nextRefresh = System.nanoTime() + RETRY_AFTER.toNanos();
            log.error("[SEARCH] Refresh failed; {}", index == null ? "no index yet" : "keeping the previous index", error);
            return Mono.empty();
        });
    }

    static String productKey(Trend trend) {
        return StoreTypes.productKey(productUrl(trend));
    }

    static String productUrl(Trend trend) {
        Trend.ProductDetail pick = trend.getSignalProducts() == null ? null : trend.getSignalProducts().getUnderdog();
        return pick == null ? null : pick.getShopUrl();
    }

    public Map<String, Set<String>> retailerStyles(String category) {
        SearchIndex current = index;
        return current == null ? Map.of() : current.retailerStyles(category);
    }

    /** The product pool is most of each document and a Trend does not carry it, so it stays on the server. */
    static Query withoutPool(Query query) {
        return new BasicQuery(query.getQueryObject(), new Document("underdogProductsPool", 0));
    }

    SearchResult search(String query, String audience, int page, int size) {
        SearchIndex current = index;
        if (current == null) throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Search is starting");
        return current.search(query, audience, page, size);
    }
}
