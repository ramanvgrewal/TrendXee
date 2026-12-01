package com.trendzy.api.search;

import jakarta.annotation.PreDestroy;
import java.time.Duration;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.regex.Pattern;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.bson.Document;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.data.mongodb.core.ReactiveMongoTemplate;
import org.springframework.stereotype.Service;
import reactor.core.Disposable;
import reactor.core.publisher.Flux;
import reactor.core.publisher.Mono;

/**
 * "Who makes black jeans?": every product of every brand's own store, held in memory, searched by
 * words and grouped by brand. Loaded at start and every six hours (the catalogue changes weekly),
 * so searches never touch Atlas.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class CatalogSearch {
    static final Duration REFRESH_EVERY = Duration.ofHours(6);
    private static final Duration RETRY_AFTER = Duration.ofMinutes(5);
    private static final Pattern KIDS = Pattern.compile("(?i)\\b(kids?|girls|boys|baby|infant|toddler)\\b");
    /** Words that mean the same piece, both ways. */
    private static final Map<String, List<String>> SAME = Map.ofEntries(
            Map.entry("tee", List.of("tshirt")), Map.entry("tshirt", List.of("tee")),
            Map.entry("pant", List.of("trouser")), Map.entry("trouser", List.of("pant")),
            Map.entry("sneaker", List.of("shoe")), Map.entry("shoe", List.of("sneaker")),
            Map.entry("hoodie", List.of("hoody", "sweatshirt")), Map.entry("jogger", List.of("sweatpant", "trackpant")),
            Map.entry("jean", List.of("denim")), Map.entry("grey", List.of("gray")), Map.entry("gray", List.of("grey")));

    record Piece(int brand, Set<String> words, String title, String imageUrl, String shopUrl, Object price, Object currency) {}

    private final ReactiveMongoTemplate mongo;
    private volatile List<String> brands = List.of();
    private volatile List<Piece> pieces = List.of();
    private Disposable refreshing;

    @EventListener(ApplicationReadyEvent.class)
    void start() {
        refreshing = Flux.interval(Duration.ofSeconds(20), REFRESH_EVERY)
                .onBackpressureDrop()
                .concatMap(tick -> load().onErrorResume(e -> {
                    log.warn("[CATALOG-SEARCH] Load failed: {}", e.toString());
                    return Mono.delay(RETRY_AFTER).then(load()).onErrorResume(e2 -> Mono.empty());
                }), 1)
                .subscribe();
    }

    @PreDestroy
    void stop() {
        if (refreshing != null) refreshing.dispose();
    }

    public boolean ready() {
        return !pieces.isEmpty();
    }

    Mono<Void> load() {
        // Only what a search and a thumbnail need: no image galleries, no descriptions.
        Document slim = new Document("$map", new Document("input", "$products").append("in", new Document("t", "$$this.title")
                .append("y", "$$this.productType").append("s", "$$this.subcategory").append("i", "$$this.imageUrl")
                .append("u", "$$this.shopUrl").append("p", "$$this.price").append("c", "$$this.currency").append("a", "$$this.available")));
        List<Document> pipeline = List.of(new Document("$project", new Document("brand", 1).append("brandKey", 1).append("items", slim)));
        List<Document> names = List.of(
                new Document("$match", new Document("signalProducts.underdog.brandName", new Document("$type", "string"))),
                new Document("$group", new Document("_id", new Document("$toLower", "$signalProducts.underdog.brandName"))
                        .append("name", new Document("$first", "$signalProducts.underdog.brandName"))));
        return Mono.zip(
                        mongo.getCollection("brand_catalog").flatMapMany(c -> Flux.from(c.aggregate(pipeline))).collectList(),
                        mongo.getCollection("trends").flatMapMany(c -> Flux.from(c.aggregate(names)))
                                .collectMap(d -> String.valueOf(d.get("_id")), d -> String.valueOf(d.get("name"))))
                .doOnNext(t -> index(t.getT1(), t.getT2()))
                .then();
    }

    void index(List<Document> stores, Map<String, String> cardNames) {
        List<String> brandList = new ArrayList<>();
        List<Piece> list = new ArrayList<>();
        for (Document store : stores) {
            String key = Objects.toString(store.get("brandKey"), "").trim().toLowerCase(Locale.ROOT);
            // The name the brand page knows it by (its cards), else the store's own.
            String name = cardNames.getOrDefault(key, Objects.toString(store.get("brand"), key));
            if (name.isBlank() || !(store.get("items") instanceof List<?> items)) continue;
            int b = brandList.size();
            brandList.add(name);
            for (Object o : items) {
                if (!(o instanceof Document d) || Boolean.FALSE.equals(d.get("a"))) continue;
                String title = d.getString("t"), image = d.getString("i"), url = d.getString("u");
                if (title == null || image == null || url == null || KIDS.matcher(title).find()) continue;
                Set<String> words = words(title + " " + Objects.toString(d.get("y"), "") + " " + Objects.toString(d.get("s"), ""));
                list.add(new Piece(b, words, title, image, url, d.get("p"), d.get("c")));
            }
        }
        brands = brandList;
        pieces = list;
        log.info("[CATALOG-SEARCH] Indexed {} pieces from {} stores", list.size(), brandList.size());
    }

    /** Lower case, no punctuation, "t shirt" as "tshirt", plurals folded: the same rules as store categories. */
    static Set<String> words(String text) {
        String k = text.toLowerCase(Locale.ROOT).replace("'", "").replace("&", " ");
        k = k.replaceAll("[^\\p{L}\\p{N}]+", " ").trim().replaceAll("\\bt shirt", "tshirt");
        Set<String> out = new HashSet<>();
        for (String w : k.split(" ")) {
            if (w.isEmpty()) continue;
            if (w.length() > 3 && w.endsWith("s") && !w.endsWith("ss")) w = w.substring(0, w.length() - 1);
            out.add(w);
        }
        return out;
    }

    private static boolean has(Set<String> words, String q) {
        if (words.contains(q)) return true;
        for (String other : SAME.getOrDefault(q, List.of())) if (words.contains(other)) return true;
        return false;
    }

    /** Brands with pieces matching every word of the query, most matches first, each with a few of them. */
    public Map<String, Object> search(String query, int limit, int perBrand) {
        Set<String> q = words(query);
        List<Piece> all = pieces;
        List<String> names = brands;
        Map<Integer, List<Piece>> byBrand = new LinkedHashMap<>();
        int total = 0;
        if (!q.isEmpty()) {
            for (Piece p : all) {
                boolean match = true;
                for (String w : q) if (!has(p.words(), w)) { match = false; break; }
                if (!match) continue;
                total++;
                byBrand.computeIfAbsent(p.brand(), k -> new ArrayList<>()).add(p);
            }
        }
        List<Map.Entry<Integer, List<Piece>>> ranked = new ArrayList<>(byBrand.entrySet());
        ranked.sort((a, b) -> Integer.compare(b.getValue().size(), a.getValue().size()));
        List<Map<String, Object>> rows = new ArrayList<>();
        Map<String, Map<String, Object>> seen = new HashMap<>();
        for (Map.Entry<Integer, List<Piece>> e : ranked) {
            String name = names.get(e.getKey());
            // One store saved under two keys counts as one brand.
            Map<String, Object> row = seen.get(name.toLowerCase(Locale.ROOT));
            if (row == null) {
                if (rows.size() >= limit) continue;
                row = new LinkedHashMap<>();
                row.put("brand", name);
                row.put("count", 0);
                row.put("pieces", new ArrayList<Map<String, Object>>());
                rows.add(row);
                seen.put(name.toLowerCase(Locale.ROOT), row);
            }
            row.put("count", (Integer) row.get("count") + e.getValue().size());
            @SuppressWarnings("unchecked")
            List<Map<String, Object>> shown = (List<Map<String, Object>>) row.get("pieces");
            for (Piece p : e.getValue()) {
                if (shown.size() >= perBrand) break;
                Map<String, Object> piece = new LinkedHashMap<>();
                piece.put("title", p.title());
                piece.put("imageUrl", p.imageUrl());
                piece.put("shopUrl", p.shopUrl());
                piece.put("price", p.price());
                piece.put("currency", p.currency());
                shown.add(piece);
            }
        }
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("query", query);
        result.put("ready", !all.isEmpty());
        result.put("totalPieces", total);
        result.put("totalBrands", byBrand.size());
        result.put("brands", rows);
        return result;
    }
}
