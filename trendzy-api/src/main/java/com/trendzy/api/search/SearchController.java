package com.trendzy.api.search;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;
import reactor.core.publisher.Mono;

@Tag(name = "Search", description = "Brand, style and product search")
@RestController
@RequestMapping("/api/v2/search")
@RequiredArgsConstructor
public class SearchController {
    private final SearchService searchService;
    private final CatalogSearch catalogSearch;

    @Operation(summary = "Search the visible catalog", description = "Matches brands, styles and products. A style with a null label is a whole lane.")
    @GetMapping
    public Mono<SearchResult> search(@RequestParam String q,
                                     @RequestParam(defaultValue = "ALL") String audience,
                                     @RequestParam(defaultValue = "0") int page,
                                     @RequestParam(defaultValue = "24") int size) {
        String query = q.trim();
        String normalizedAudience = audience.trim().toUpperCase(Locale.ROOT);
        if (query.length() < 2 || query.length() > 80) throw badRequest("q must be 2..80 characters");
        if (!List.of("ALL", "MEN", "WOMEN", "UNISEX").contains(normalizedAudience)) {
            throw badRequest("audience must be ALL, MEN, WOMEN or UNISEX");
        }
        if (page < 0 || size < 1 || size > 50) throw badRequest("page must be non-negative and size must be 1..50");
        return Mono.fromSupplier(() -> searchService.search(query, normalizedAudience, page, size));
    }

    @Operation(summary = "Who makes it", description = "Brands whose own stores sell pieces matching every word (black jeans), "
            + "best matches first, then highest hype score, with its matching pieces (perBrand, up to 400). brand keeps one brand; offset pages through the brands.")
    @GetMapping("/brands")
    public Mono<Map<String, Object>> brands(@RequestParam String q,
                                            @RequestParam(defaultValue = "ALL") String audience,
                                            @RequestParam(defaultValue = "0") int offset,
                                            @RequestParam(defaultValue = "12") int limit,
                                            @RequestParam(defaultValue = "4") int perBrand,
                                            @RequestParam(required = false) String brand) {
        String query = q.trim();
        String normalizedAudience = audience.trim().toUpperCase(Locale.ROOT);
        if (query.length() < 2 || query.length() > 80) throw badRequest("q must be 2..80 characters");
        if (!List.of("ALL", "MEN", "WOMEN", "UNISEX").contains(normalizedAudience)) {
            throw badRequest("audience must be ALL, MEN, WOMEN or UNISEX");
        }
        int o = Math.max(0, Math.min(1000, offset)), l = Math.max(1, Math.min(40, limit)), p = Math.max(1, Math.min(400, perBrand));
        String only = brand == null || brand.length() > 80 ? null : brand;
        return Mono.fromSupplier(() -> catalogSearch.search(query, normalizedAudience, o, l, p, only));
    }

    private static ResponseStatusException badRequest(String message) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
    }
}
