package com.trendzy.api.controller;

import com.trendzy.api.service.FeedCache;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.bson.Document;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.data.mongodb.core.ReactiveMongoTemplate;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import reactor.core.publisher.Flux;
import reactor.core.publisher.Mono;

import java.time.Duration;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Set;

/**
 * "Best of winter" (or summer): the season's best-looking pieces, one per label.
 *
 * Every piece has a piece score (0-100) from TrendXee's local taste model, which judges the product photo;
 * the scores are published to the piece_scores collection. This feed takes the highest-scored pieces that are
 * still in their label's store (brand_catalog), one per label. Label size and hype play no part.
 * Until scores are published the feed is empty and the homepage keeps its earlier edit.
 */
@Tag(name = "Edit", description = "Seasonal edit, heat index and brand pages")
@RestController
@RequestMapping("/api/v2/edit")
@RequiredArgsConstructor
public class BestOfSeasonController {

    static final String SCORES = "piece_scores";
    /** Scored pieces read per build: far more than a page needs, so sold-out, over-cap and repeat-label pieces can be skipped. */
    static final int CANDIDATES = 1200;
    /** The edit stays affordable: a piece whose current store price is above this (INR) is left out. */
    static final double MAX_PRICE = 5000;
    /**
     * Labels whose store catalogue is read at a time. The feed shows one piece per label, so it only needs the
     * best-ranked labels; reading every candidate's store (100+ catalogues, ~20 MB) made a rebuild take minutes.
     */
    static final int LABEL_BATCH = 36;

    private final ReactiveMongoTemplate mongo;
    private final FeedCache feeds = new FeedCache(Duration.ofMinutes(30), 8);

    /** The home page's request (best.ts asks for 18). */
    static final int HOME_LIMIT = 18;

    /**
     * Keeps the home page's feed built from start-up and every 30 minutes, as EditController does for its
     * feeds: a build reads several store catalogues from Atlas and can take most of a minute, longer than the
     * home page waits, so no visitor should be the one to trigger it.
     */
    @EventListener(ApplicationReadyEvent.class)
    public void warm() {
        Flux.interval(Duration.ofSeconds(60), Duration.ofMinutes(30))
                .concatMap(tick -> feeds.rebuild("best:" + HOME_LIMIT, () -> load(HOME_LIMIT)).onErrorResume(e -> Mono.empty()))
                .subscribe();
    }

    @Operation(summary = "Best of the season", description = "The season's best-looking pieces by piece score, one per label, only pieces still in the label's store.")
    @GetMapping("/best")
    public Mono<Map<String, Object>> best(@RequestParam(defaultValue = "18") int limit) {
        int n = Math.max(1, Math.min(40, limit));
        return feeds.get("best:" + n, () -> load(n));
    }

    private Mono<Map<String, Object>> load(int limit) {
        String season = EditController.coldSeason() ? "WINTER" : "SUMMER";
        Document byScore = new Document("score", -1).append("_id", 1);
        Mono<List<Document>> scored = mongo.getCollection(SCORES)
                .flatMapMany(col -> Flux.from(col.find(new Document("scope", season.toLowerCase(Locale.ROOT)))
                        .projection(new Document("score", 1).append("brand", 1).append("model", 1))
                        .sort(byScore).limit(CANDIDATES)))
                .collectList();
        return scored.flatMap(rows -> {
            Map<String, Double> best = bestByLabel(rows);
            if (best.isEmpty()) return Mono.just(result(season, null, List.of()));
            String model = rows.get(0).getString("model");
            return pickInBatches(rows, new ArrayList<>(best.keySet()), best, 0, limit, new LinkedHashMap<>())
                    .map(items -> result(season, model, items));
        });
    }

    /** Reads the next batch of labels' stores and picks again, until no unread label could still make the page. */
    private Mono<List<Map<String, Object>>> pickInBatches(List<Document> rows, List<String> labels, Map<String, Double> best,
                                                          int from, int limit, Map<String, Map<String, Object>> live) {
        int to = Math.min(labels.size(), from + Math.max(LABEL_BATCH, 2 * limit));
        return stores(labels.subList(from, to)).flatMap(stores -> {
            live(stores).forEach(live::putIfAbsent);
            Picked picked = choose(rows, live, limit);
            Double next = to < labels.size() ? best.get(labels.get(to)) : null;
            return needsMore(picked, limit, next)
                    ? pickInBatches(rows, labels, best, to, limit, live)
                    : Mono.just(picked.items());
        });
    }

    private Mono<List<Document>> stores(List<String> labels) {
        Document fields = new Document("brand", 1);
        for (String f : List.of("shopUrl", "title", "price", "originalPrice", "currency", "imageUrl", "imageUrls",
                "available", "category", "subcategory", "audience", "audienceSource")) fields.append("products." + f, 1);
        return mongo.getCollection("brand_catalog")
                .flatMapMany(col -> Flux.from(col.find(new Document("brand", new Document("$in", new ArrayList<>(labels)))).projection(fields)))
                .collectList();
    }

    /** Each scored label's best score, best label first (rows arrive best first). */
    static Map<String, Double> bestByLabel(List<Document> rows) {
        Map<String, Double> best = new LinkedHashMap<>();
        for (Document r : rows) {
            if (r.getString("brand") != null) best.putIfAbsent(r.getString("brand"), score(r));
        }
        return best;
    }

    /**
     * True while the page could still change by reading more labels: it is not full yet, or the next unread
     * label's best piece scores at least as high as the lowest piece on the page.
     */
    static boolean needsMore(Picked picked, int limit, Double nextLabelBest) {
        if (nextLabelBest == null) return false;
        return picked.items().size() < limit || nextLabelBest >= picked.lowest();
    }

    private static double score(Document row) {
        return row.get("score") instanceof Number n ? n.doubleValue() : 0;
    }

    private static Map<String, Object> result(String season, String model, List<Map<String, Object>> items) {
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("season", season);
        out.put("model", model);
        out.put("items", items);
        return out;
    }

    /** Every product the stores list right now, by product key, ready to send. */
    static Map<String, Map<String, Object>> live(List<Document> stores) {
        Map<String, Map<String, Object>> out = new LinkedHashMap<>();
        for (Document store : stores) {
            for (Document d : store.getList("products", Document.class, List.of())) {
                Map<String, Object> p = piece(d, store.getString("brand"));
                if (p != null) out.putIfAbsent(StoreTypes.productKey((String) p.get("shopUrl")), p);
            }
        }
        return out;
    }

    static Map<String, Object> piece(Document d, String brand) {
        String url = d.getString("shopUrl"), title = d.getString("title"), image = d.getString("imageUrl");
        if (url == null || title == null || image == null || image.isBlank() || brand == null) return null;
        if (Boolean.FALSE.equals(d.get("available"))) return null;
        List<String> images = new ArrayList<>(List.of(image));
        if (d.get("imageUrls") instanceof List<?> l) for (Object u : l) if (u instanceof String s && !images.contains(s) && images.size() < 4) images.add(s);
        Map<String, Object> p = new LinkedHashMap<>();
        p.put("brand", brand);
        p.put("title", title);
        p.put("price", d.get("price"));
        p.put("originalPrice", d.get("originalPrice"));
        p.put("currency", d.get("currency"));
        p.put("shopUrl", url);
        p.put("imageUrl", image);
        p.put("imageUrls", images);
        p.put("category", d.get("category"));
        p.put("subcategory", d.get("subcategory"));
        p.put("audience", EditController.statedBy(d));
        return p;
    }

    /** True when the store's current price is known and at most MAX_PRICE. */
    static boolean affordable(Object price) {
        return price instanceof Number n && n.doubleValue() > 0 && n.doubleValue() <= MAX_PRICE;
    }

    /** The picked pieces and the raw score of the lowest one. */
    record Picked(List<Map<String, Object>> items, double lowest) {}

    /** Highest score first, one piece per label, skipping pieces the store no longer lists or that cost over MAX_PRICE. */
    static List<Map<String, Object>> pick(List<Document> scored, Map<String, Map<String, Object>> live, int limit) {
        return choose(scored, live, limit).items();
    }

    static Picked choose(List<Document> scored, Map<String, Map<String, Object>> live, int limit) {
        List<Map<String, Object>> out = new ArrayList<>();
        Set<String> labels = new HashSet<>();
        double lowest = Double.POSITIVE_INFINITY;
        for (Document s : scored) {
            Map<String, Object> p = live.get(Objects.toString(s.get("_id"), ""));
            if (p == null || !affordable(p.get("price"))) continue;
            String label = Objects.toString(p.get("brand"), "").trim().toLowerCase(Locale.ROOT);
            if (label.isEmpty() || !labels.add(label)) continue;
            Map<String, Object> item = new LinkedHashMap<>(p);
            if (s.get("score") instanceof Number n) item.put("score", Math.round(n.doubleValue()));
            out.add(item);
            lowest = score(s);
            if (out.size() >= limit) break;
        }
        return new Picked(out, lowest);
    }
}
