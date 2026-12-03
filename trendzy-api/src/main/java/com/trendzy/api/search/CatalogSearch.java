package com.trendzy.api.search;

import jakarta.annotation.PreDestroy;
import java.time.Duration;
import com.trendzy.api.repository.TrendRepository;
import java.util.ArrayList;
import java.util.Comparator;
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
 * words and grouped by brand, highest hype score first. Loaded at start and every six hours (the catalogue changes weekly),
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

    record Piece(int brand, Set<String> words, String title, String imageUrl, String shopUrl, Object price, Object currency,
                 String audience, Object category, Object subcategory) {}

    private final ReactiveMongoTemplate mongo;
    private volatile List<String> brands = List.of();
    /** Each indexed brand's hype score (its best card's trend score), by position in {@code brands}. */
    private volatile List<Double> scores = List.of();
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

    Mono<Void> load() {
        // Only what a search and a thumbnail need: no image galleries, no descriptions.
        Document slim = new Document("$map", new Document("input", "$products").append("in", new Document("t", "$$this.title")
                .append("y", "$$this.productType").append("s", "$$this.subcategory").append("i", "$$this.imageUrl")
                .append("u", "$$this.shopUrl").append("p", "$$this.price").append("c", "$$this.currency").append("a", "$$this.available")
                .append("g", "$$this.audience").append("k", "$$this.category")));
        List<Document> pipeline = List.of(new Document("$project", new Document("brand", 1).append("brandKey", 1).append("items", slim)));
        Document visible = Document.parse("{" + TrendRepository.VISIBLE + "}");
        visible.put("signalProducts.underdog.brandName", new Document("$type", "string"));
        List<Document> names = List.of(
                new Document("$match", visible),
                new Document("$sort", new Document("trendScore", -1).append("_id", 1)),
                new Document("$group", new Document("_id", new Document("$toLower", "$signalProducts.underdog.brandName"))
                        .append("name", new Document("$first", "$signalProducts.underdog.brandName"))
                        .append("score", new Document("$max", "$trendScore"))));
        return mongo.getCollection("trends").flatMapMany(c -> Flux.from(c.aggregate(names))).collectList()
                .zipWith(mongo.getCollection("brand_catalog").flatMapMany(c -> Flux.from(c.aggregate(pipeline))).collectList())
                .doOnNext(t -> {
                    Map<String, String> cardNames = new HashMap<>();
                    Map<String, Double> cardScores = new HashMap<>();
                    for (Document d : t.getT1()) {
                        String key = String.valueOf(d.get("_id"));
                        cardNames.put(key, String.valueOf(d.get("name")));
                        cardScores.put(key, d.get("score") instanceof Number n ? n.doubleValue() : 0.0);
                    }
                    index(t.getT2(), cardNames, cardScores);
                })
                .then();
    }

    void index(List<Document> stores, Map<String, String> cardNames) {
        index(stores, cardNames, Map.of());
    }

    /**
     * When the live cards are known (scores given), only stores whose label has one are indexed, so every
     * brand a search shows has a brand page to open.
     */
    void index(List<Document> stores, Map<String, String> cardNames, Map<String, Double> cardScores) {
        List<String> brandList = new ArrayList<>();
        List<Double> scoreList = new ArrayList<>();
        List<Piece> list = new ArrayList<>();
        for (Document store : stores) {
            String key = Objects.toString(store.get("brandKey"), "").trim().toLowerCase(Locale.ROOT);
            // The name the brand page knows it by (its cards), else the store's own.
            if (!cardScores.isEmpty() && !cardNames.containsKey(key)) continue;
            String name = cardNames.getOrDefault(key, Objects.toString(store.get("brand"), key));
            if (name.isBlank() || !(store.get("items") instanceof List<?> items)) continue;
            int b = brandList.size();
            brandList.add(name);
            scoreList.add(cardScores.getOrDefault(key, 0.0));
            for (Object o : items) {
                if (!(o instanceof Document d) || Boolean.FALSE.equals(d.get("a"))) continue;
                String title = d.getString("t"), image = d.getString("i"), url = d.getString("u");
                if (title == null || image == null || url == null || KIDS.matcher(title).find()) continue;
                Set<String> words = words(title + " " + Objects.toString(d.get("y"), "") + " " + Objects.toString(d.get("s"), ""));
                String audience = Objects.toString(d.get("g"), "").trim().toUpperCase(Locale.ROOT);
                list.add(new Piece(b, words, title, image, url, d.get("p"), d.get("c"), audience, d.get("k"), d.get("s")));
            }
        }
        scores = scoreList;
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

    /** A piece shows for an audience when it is cut for it or for everyone (untagged pieces count as unisex). */
    static boolean fits(String pieceAudience, String audience) {
        if (audience == null || audience.isEmpty() || "ALL".equals(audience)) return true;
        if ("UNISEX".equals(audience)) return !"MEN".equals(pieceAudience) && !"WOMEN".equals(pieceAudience);
        return !("MEN".equals(audience) ? "WOMEN" : "MEN").equals(pieceAudience);
    }

    /** The first {@code limit} brands for every audience, highest hype first. */
    public Map<String, Object> search(String query, int limit, int perBrand) {
        return search(query, "ALL", 0, limit, perBrand);
    }

    /**
     * Brands with pieces matching every word of the query, highest hype score first (most matches on a tie),
     * each with a few of them; {@code offset} pages through the brands.
     */
    public Map<String, Object> search(String query, String audience, int offset, int limit, int perBrand) {
        Set<String> q = words(query);
        List<Piece> all = pieces;
        List<String> names = brands;
        List<Double> hype = scores;
        // One store saved under two keys counts as one brand.
        Map<String, List<Piece>> byBrand = new LinkedHashMap<>();
        Map<String, String> display = new HashMap<>();
        Map<String, Double> score = new HashMap<>();
        int total = 0;
        if (!q.isEmpty()) {
            for (Piece p : all) {
                if (!fits(p.audience(), audience)) continue;
                boolean match = true;
                for (String w : q) if (!has(p.words(), w)) { match = false; break; }
                if (!match) continue;
                total++;
                String name = names.get(p.brand());
                String key = name.toLowerCase(Locale.ROOT);
                display.putIfAbsent(key, name);
                score.merge(key, p.brand() < hype.size() ? hype.get(p.brand()) : 0.0, Math::max);
                byBrand.computeIfAbsent(key, k -> new ArrayList<>()).add(p);
            }
        }
        List<String> ranked = new ArrayList<>(byBrand.keySet());
        ranked.sort(Comparator.comparingDouble((String k) -> -score.getOrDefault(k, 0.0))
                .thenComparingInt(k -> -byBrand.get(k).size())
                .thenComparing(k -> k));
        List<Map<String, Object>> rows = new ArrayList<>();
        int from = Math.min(Math.max(0, offset), ranked.size());
        for (String key : ranked.subList(from, Math.min(from + limit, ranked.size()))) {
            List<Piece> matched = byBrand.get(key);
            Map<String, Object> row = new LinkedHashMap<>();
            row.put("brand", display.get(key));
            row.put("score", score.get(key));
            row.put("count", matched.size());
            List<Map<String, Object>> shown = new ArrayList<>();
            for (Piece p : matched) {
                if (shown.size() >= perBrand) break;
                Map<String, Object> piece = new LinkedHashMap<>();
                piece.put("title", p.title());
                piece.put("imageUrl", p.imageUrl());
                piece.put("shopUrl", p.shopUrl());
                piece.put("price", p.price());
                piece.put("currency", p.currency());
                piece.put("category", p.category());
                piece.put("subcategory", p.subcategory());
                shown.add(piece);
            }
            row.put("pieces", shown);
            rows.add(row);
        }
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("query", query);
        result.put("ready", !all.isEmpty());
        result.put("totalPieces", total);
        result.put("totalBrands", byBrand.size());
        result.put("offset", from);
        result.put("brands", rows);
        return result;
    }
}
