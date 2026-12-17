package com.trendzy.api.controller;

import com.trendzy.api.model.Trend;
import com.trendzy.api.model.ApprovedTaxonomy;
import com.trendzy.api.repository.TrendRepository;
import com.trendzy.api.service.CatalogFilterQuery;
import com.trendzy.api.service.CatalogStyles;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.bson.Document;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.mongodb.core.query.BasicQuery;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import reactor.core.publisher.Flux;
import reactor.core.publisher.Mono;

import java.util.List;
import java.util.Map;
import java.util.Set;

@Tag(name = "Trends", description = "Trending clothing & styles catalog")
@RestController
@RequestMapping("/api/v2/trends")
@RequiredArgsConstructor
@Slf4j
public class TrendController {

    private final TrendRepository trendRepository;
    private final org.springframework.data.mongodb.core.ReactiveMongoTemplate mongoTemplate;
    private com.trendzy.api.search.SearchService searchService;

    @org.springframework.beans.factory.annotation.Autowired(required = false)
    void setSearchService(com.trendzy.api.search.SearchService searchService) {
        this.searchService = searchService;
    }

    private void refreshSearch() {
        if (searchService != null) searchService.requestRefresh();
    }

    private Mono<Trend> patch(String id, org.springframework.data.mongodb.core.query.Update update) {
        return mongoTemplate.findAndModify(
                org.springframework.data.mongodb.core.query.Query.query(org.springframework.data.mongodb.core.query.Criteria.where("id").is(id)),
                update, org.springframework.data.mongodb.core.FindAndModifyOptions.options().returnNew(true), Trend.class)
                .switchIfEmpty(Mono.error(new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.NOT_FOUND)))
                .doOnSuccess(trend -> refreshSearch());
    }

    @Operation(summary = "Get trends by category", description = "Category, audience and grouped styles, applied before pagination. Legacy exact subcategory and price parameters remain supported.")
    @GetMapping
    public Mono<Map<String, Object>> getFilteredTrends(
            @RequestParam(defaultValue = "streetwear") String category,
            @RequestParam(required = false) String subcategory,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "5") int size,
            @RequestParam(defaultValue = "ALL") String audience,
            @RequestParam(required = false) Double minPrice,
            @RequestParam(required = false) Double maxPrice,
            @RequestParam(defaultValue = "false") boolean includeFilters,
            @RequestParam(required = false) String style) {
        if (page < 0 || size < 1 || size > 100) {
            throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.BAD_REQUEST,
                    "page must be non-negative and size must be 1..100");
        }
        String lane = CatalogFilterQuery.normalizeCategory(category);
        boolean hasSubcategory = subcategory != null && !subcategory.isBlank();
        boolean hasStyle = style != null && !style.isBlank();
        Map<String, Set<String>> retailerStyles = searchService != null && (includeFilters || hasSubcategory || hasStyle)
                ? searchService.retailerStyles(lane) : Map.of();
        String subcategoryLabel = hasSubcategory ? retailerStyles.keySet().stream()
                .filter(label -> label.equalsIgnoreCase(subcategory.trim())).findFirst().orElse(null) : null;
        List<String> styleLabels = hasStyle ? retailerStyles.keySet().stream()
                .filter(label -> ApprovedTaxonomy.styleId(label).equals(style.trim())).toList() : List.of();
        boolean retailerFilter = subcategoryLabel != null || !styleLabels.isEmpty();
        var base = CatalogFilterQuery.build(category, audience, retailerFilter ? null : subcategory,
                minPrice, maxPrice, retailerFilter ? null : style);
        var criteria = retailerFilter ? new BasicQuery(base.getQueryObject().append("signalProducts.underdog.shopUrl",
                new Document("$in", retailerUrls(retailerStyles, hasSubcategory, subcategoryLabel, hasStyle, styleLabels)))) : base;
        List<String> choices = List.copyOf(retailerStyles.keySet());
        String fit = audience == null ? "ALL" : audience.trim().toUpperCase(java.util.Locale.ROOT);
        var products = fit.equals("MEN") || fit.equals("WOMEN")
                ? mongoTemplate.aggregate(CatalogFilterQuery.rankedPage(criteria, fit, page, size), Trend.class, Trend.class)
                : mongoTemplate.find(CatalogFilterQuery.page(criteria, page, size), Trend.class);
        return Mono.zip(products.collectList(), mongoTemplate.count(criteria, Trend.class))
            .map(data -> {
                Map<String, Object> result = new java.util.HashMap<>();
                result.put("content", data.getT1());
                result.put("totalElements", data.getT2());
                result.put("hasMore", ((long) page + 1) * size < data.getT2());
                result.put("page", page);
                result.put("size", size);
                result.put("category", lane);
                if (subcategory != null && !subcategory.isBlank()) result.put("subcategory", subcategory.trim());
                result.put("audience", fit);
                if (includeFilters) {
                    result.put("subcategories", choices);
                    result.put("styles", choices.stream()
                            .map(label -> new CatalogStyles.Option(ApprovedTaxonomy.styleId(label), label))
                            .toList());
                }
                return result;
            });
    }

    private static List<String> retailerUrls(Map<String, Set<String>> styles, boolean hasSubcategory, String subcategory,
                                              boolean hasStyle, List<String> matchingStyles) {
        if (hasSubcategory) {
            return subcategory == null || (hasStyle && !matchingStyles.contains(subcategory))
                    ? List.of() : List.copyOf(styles.get(subcategory));
        }
        return matchingStyles.stream().flatMap(label -> styles.get(label).stream()).distinct().toList();
    }

    public Mono<Map<String, Object>> getFilteredTrends(String category, String subcategory, int page, int size, String audience,
                                                       Double minPrice, Double maxPrice, boolean includeFilters) {
        return getFilteredTrends(category, subcategory, page, size, audience, minPrice, maxPrice, includeFilters, null);
    }

    @Operation(summary = "Delete trend permanently (Admin only)", description = "Permanently deletes trend by ID. Requires ROLE_ADMIN.")
    @PreAuthorize("hasRole('ADMIN')")
    @DeleteMapping("/{id}")
    public Mono<Map<String, Object>> deleteTrendById(@PathVariable String id) {
        log.info("[CTRL] Permanently deleting trend with ID: {}", id);
        return trendRepository.deleteById(id)
                .doOnSuccess(done -> refreshSearch())
                .then(Mono.just(Map.of(
                        "deletedId", id,
                        "message", "Successfully deleted trend permanently"
                )));
    }

    @Operation(summary = "Update trend price (Admin only)", description = "Updates trend price. Requires ROLE_ADMIN.")
    @PreAuthorize("hasRole('ADMIN')")
    @PatchMapping("/{id}/price")
    public Mono<Trend> updateTrendPrice(@PathVariable String id, @RequestBody Map<String, Double> body) {
        log.info("[CTRL] Updating price for trend ID: {}", id);
        Double price = body.get("price");
        if (price == null || !Double.isFinite(price) || price <= 0) {
            return Mono.error(new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.BAD_REQUEST, "A positive finite price is required"));
        }
        return trendRepository.findById(id)
                .switchIfEmpty(Mono.error(new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.NOT_FOUND)))
                .flatMap(trend -> {
                    if (trend.getSignalProducts() == null || trend.getSignalProducts().getUnderdog() == null) {
                        return Mono.error(new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.CONFLICT, "Trend has no underdog product"));
                    }
                    return patch(id, new org.springframework.data.mongodb.core.query.Update()
                            .set("signalProducts.underdog.price", price).set("estimatedPrice", price));
                });
    }

    @Operation(summary = "Update trend score (Admin only)", description = "Updates trend score. Requires ROLE_ADMIN.")
    @PreAuthorize("hasRole('ADMIN')")
    @PatchMapping("/{id}/score")
    public Mono<Trend> updateTrendScore(@PathVariable String id, @RequestBody Map<String, Number> body) {
        log.info("[CTRL] Updating score for trend ID: {}", id);
        Number score = body.get("score");
        if (score == null || !Double.isFinite(score.doubleValue()) || score.doubleValue() < 0 || score.doubleValue() > 100) {
            return Mono.error(new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.BAD_REQUEST, "score must be 0..100"));
        }
        return patch(id, new org.springframework.data.mongodb.core.query.Update().set("trendScore", score.doubleValue()));
    }

}
