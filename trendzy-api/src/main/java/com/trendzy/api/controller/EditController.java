package com.trendzy.api.controller;

import com.trendzy.api.model.Trend;
import com.trendzy.api.repository.TrendRepository;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import com.trendzy.api.service.FeedCache;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.bson.Document;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.data.domain.Sort;
import org.springframework.data.mongodb.core.ReactiveMongoTemplate;
import org.springframework.data.mongodb.core.query.BasicQuery;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import reactor.core.publisher.Flux;
import reactor.core.publisher.Mono;

import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.*;
import java.util.regex.Pattern;

/**
 * "The Indian Edit" feeds: the season's edit, labels new this week, the Instagram
 * heat index and a brand's full catalogue grouped by subcategory.
 * Read-only; every value comes straight from the stored catalogue.
 */
@Tag(name = "Edit", description = "Seasonal edit, heat index and brand pages")
@RestController
@RequestMapping("/api/v2/edit")
@RequiredArgsConstructor
@Slf4j
public class EditController {

    private final ReactiveMongoTemplate mongo;

    /**
     * The feeds change once a week but take seconds to build on the shared cluster, so visitors get the
     * last built copy at once and it is rebuilt in the background (see FeedCache). The feeds the home
     * page and lanes ask for are kept warm from start-up, so no visitor waits for a build.
     */
    private final FeedCache feeds = new FeedCache(Duration.ofMinutes(30), 64);
    private final FeedCache brandPages = new FeedCache(Duration.ofMinutes(30), 40);

    /** No follower cap: lineup, heat, drops and the season edit rank every label by hype. */
    private static final int NO_CAP = 5_000_000;

    @EventListener(ApplicationReadyEvent.class)
    public void warmFeeds() {
        Flux.interval(Duration.ofSeconds(5), Duration.ofMinutes(30))
                .concatMap(tick -> Flux.concat(
                        quiet("season:18", feeds.rebuild("season:18", () -> loadSeason(18))),
                        quiet("heat:80:" + NO_CAP, feeds.rebuild("heat:80:" + NO_CAP, () -> loadHeat(80, NO_CAP))),
                        quiet("drops:21:14:1:" + NO_CAP, feeds.rebuild("drops:21:14:1:" + NO_CAP, () -> loadDrops(21, 14, 1, NO_CAP))),
                        quiet("brands", feeds.rebuild("brands", this::loadBrands)),
                        Flux.fromIterable(LANES).concatMap(l -> quiet("lane:" + l, feeds.rebuild("lane:" + l, () -> laneLabels(l)))),
                        quiet("card-ids", loadCardIds()),
                        warmBrandPages()))
                .subscribe();
    }

    /** How many of the highest-hype brand pages are built ahead of visitors (the cache holds 40). */
    static final int WARM_BRAND_PAGES = 30;

    /**
     * Each label's card ids by lower-case brand name. A brand page reads its cards by _id with this instead
     * of scanning every card for a case-insensitive name, which took 5 to 6 seconds on Atlas.
     */
    private volatile Map<String, List<Object>> cardIds = Map.of();

    private Mono<Object> loadCardIds() {
        List<Document> pipeline = List.of(
                new Document("$match", new Document("signalProducts.underdog.brandName", new Document("$type", "string"))),
                new Document("$group", new Document("_id", new Document("$toLower", new Document("$trim", new Document("input", "$signalProducts.underdog.brandName"))))
                        .append("ids", new Document("$push", "$_id"))));
        return mongo.getCollection("trends")
                .flatMapMany(col -> Flux.from(col.aggregate(pipeline)))
                .collectMap(d -> String.valueOf(d.get("_id")), d -> (List<Object>) new ArrayList<Object>(d.getList("ids", Object.class)))
                .doOnNext(map -> cardIds = map)
                .map(map -> (Object) map.size());
    }

    /** Builds the highest-hype brand pages in the background, one at a time, so most clicks never wait on Atlas. */
    @SuppressWarnings("unchecked")
    private Flux<Object> warmBrandPages() {
        return feeds.<Map<String, Object>>peek("brands")
                .flatMapMany(directory -> {
                    List<Map<String, Object>> rows = new ArrayList<>((List<Map<String, Object>>) directory.getOrDefault("brands", List.of()));
                    rows.sort(Comparator.comparingDouble(r -> -(r.get("score") instanceof Number n ? n.doubleValue() : 0)));
                    return Flux.fromIterable(rows.subList(0, Math.min(WARM_BRAND_PAGES, rows.size())));
                })
                .map(row -> String.valueOf(row.get("brand")))
                .concatMap(name -> quiet("brand:" + name, brandPages.rebuild(name.trim().toLowerCase(Locale.ROOT), () -> loadBrand(name))));
    }

    private static Mono<Object> quiet(String key, Mono<Object> build) {
        return build.onErrorResume(e -> {
            log.warn("[FEEDS] Warming {} failed: {}", key, e.toString());
            return Mono.empty();
        });
    }

    /** Cold-weather subcategories (India's winter: November to February). */
    static final String WINTER = "(?i)(jacket|bomber|puffer|sweater|knit|hoodie|sweatshirt|fleece|cardigan|overshirt|flannel|turtle|coat|shacket|pullover|thermal|varsity|full sleeve|longsleeve|long sleeve)";
    /** Light-weather subcategories for March to October. */
    static final String SUMMER = "(?i)(tee|t-shirt|shirt|shorts|jorts|linen|tank|vest|polo|co-ord)";

    /**
     * What a brand page shows from its Instagram reading: the brand's own profile, and (scoreVersion 2)
     * the creator buzz behind its hype score.
     */
    static final List<String> BRAND_SIGNALS = List.of("followers", "postsPerWeek", "engagementRate", "daysSinceLastPost",
            "trendScore", "scoreVersion", "creators7", "posts7", "reels7", "collabs7", "engagement7", "views7", "momentum",
            "buzzEstimated", "buzzCollectedAt", "topCreatorPosts", "engagementPerPost", "ownPostPoints");

    static boolean coldSeason() {
        int month = java.time.LocalDate.now(java.time.ZoneId.of("Asia/Kolkata")).getMonthValue();
        return month >= 11 || month <= 2;
    }

    private static Document visible() {
        return Document.parse("{" + TrendRepository.VISIBLE + "}");
    }

    private static int clamp(int value, int min, int max) { return Math.max(min, Math.min(max, value)); }

    private static int number(Object value) { return value instanceof Number n ? n.intValue() : 0; }

    /** One card per brand, best score first. */
    private Mono<List<Trend>> onePerBrand(Document criteria, int limit) {
        // The product pool is three quarters of each card's size and a Trend does not carry it: leave it on the server.
        var query = new BasicQuery(criteria, new Document("underdogProductsPool", 0)).with(Sort.by(Sort.Order.desc("trendScore"), Sort.Order.desc("lastUpdatedAt"))).limit(400);
        return mongo.find(query, Trend.class)
                .filter(t -> t.getSignalProducts() != null && t.getSignalProducts().getUnderdog() != null
                        && t.getSignalProducts().getUnderdog().getImageUrl() != null)
                .collectList()
                .map(list -> {
                    Set<String> seen = new HashSet<>();
                    List<Trend> out = new ArrayList<>();
                    for (Trend t : list) {
                        String brand = Objects.toString(t.getSignalProducts().getUnderdog().getBrandName(), "").trim().toLowerCase(Locale.ROOT);
                        if (brand.isEmpty() || !seen.add(brand)) continue;
                        out.add(t);
                        if (out.size() >= limit) break;
                    }
                    return out;
                });
    }

    @Operation(summary = "The season's edit", description = "Top-scored pieces for the coming season, one per brand.")
    @GetMapping("/season")
    public Mono<Map<String, Object>> season(@RequestParam(defaultValue = "8") int limit) {
        int n = clamp(limit, 1, 24);
        return feeds.get("season:" + n, () -> loadSeason(n));
    }

    private Mono<Map<String, Object>> loadSeason(int limit) {
        boolean cold = coldSeason();
        Document criteria = visible();
        criteria.put("subcategory", new Document("$regex", cold ? WINTER : SUMMER));
        return onePerBrand(criteria, clamp(limit, 1, 24)).map(items -> {
            Map<String, Object> result = new LinkedHashMap<>();
            result.put("season", cold ? "WINTER" : "SUMMER");
            result.put("items", items);
            return result;
        });
    }

    @Operation(summary = "Instagram heat index", description = "Brands ranked by their best trend score, with Instagram signals.")
    @GetMapping("/heat")
    public Mono<Map<String, Object>> heat(@RequestParam(defaultValue = "12") int limit, @RequestParam(defaultValue = "5000000") int maxFollowers) {
        int n = clamp(limit, 1, 120), f = clamp(maxFollowers, 1000, 5_000_000);
        return feeds.get("heat:" + n + ":" + f, () -> loadHeat(n, f));
    }

    private Mono<Map<String, Object>> loadHeat(int limit, int maxFollowers) {
        Document match = visible();
        // Every label, highest hype first. A follower cap applies only when a caller asks for one.
        if (maxFollowers < NO_CAP) match.put("brandHypeSignals.followers", new Document("$lte", clamp(maxFollowers, 1000, NO_CAP)));
        match.put("signalProducts.underdog.brandName", new Document("$type", "string"));
        List<Document> pipeline = List.of(
                new Document("$match", match),
                new Document("$sort", new Document("trendScore", -1).append("_id", 1)),
                new Document("$group", new Document("_id", new Document("$toLower", new Document("$ifNull", List.of("$brandInstagramHandle", "$signalProducts.underdog.brandName"))))
                        .append("brand", new Document("$first", "$signalProducts.underdog.brandName"))
                        .append("handle", new Document("$first", "$brandInstagramHandle"))
                        .append("followers", new Document("$max", "$brandHypeSignals.followers"))
                        .append("postsPerWeek", new Document("$first", "$brandHypeSignals.postsPerWeek"))
                        .append("engagementRate", new Document("$first", "$brandHypeSignals.engagementRate"))
                        .append("daysSinceLastPost", new Document("$first", "$brandHypeSignals.daysSinceLastPost"))
                        .append("creators7", new Document("$first", "$brandHypeSignals.creators7"))
                        .append("score", new Document("$max", "$trendScore"))
                        .append("pieces", new Document("$sum", 1))
                        .append("imageUrl", new Document("$first", "$signalProducts.underdog.imageUrl"))
                        .append("pickTitle", new Document("$first", "$signalProducts.underdog.title"))
                        .append("brandKey", new Document("$first", new Document("$toLower", "$signalProducts.underdog.brandName")))),
                new Document("$match", new Document("$or", List.of(
                        new Document("daysSinceLastPost", new Document("$lte", 21)),
                        new Document("daysSinceLastPost", null)))),
                new Document("$sort", new Document("score", -1).append("followers", -1)),
                new Document("$limit", clamp(limit, 1, 120)),
                catalogueCount("$brandKey"),
                new Document("$addFields", new Document("catalogCount", new Document("$sum", "$cat.n"))),
                new Document("$project", new Document("cat", 0).append("brandKey", 0)));
        return mongo.getCollection("trends")
                .flatMapMany(c -> Flux.from(c.aggregate(pipeline)))
                .map(doc -> {
                    Map<String, Object> row = new LinkedHashMap<>(doc);
                    row.remove("_id");
                    return row;
                })
                .collectList()
                .map(rows -> {
                    Map<String, Object> result = new LinkedHashMap<>();
                    result.put("brands", rows);
                    // No follower history is stored yet, so week-on-week movement is unknown.
                    result.put("hasHistory", false);
                    return result;
                });
    }

    /** Kids lines sometimes share a label's store; the edit is adult fashion. */
    static final Pattern KIDS = Pattern.compile("(?i)\\b(kids?|girls|boys|baby|infant|toddler|spunkies)\\b");

    private static Map<String, Object> product(Object raw) {
        if (!(raw instanceof Document d)) return null;
        if (d.getString("title") == null || KIDS.matcher(d.getString("title")).find()) return null;
        String image = d.getString("imageUrl");
        Object urls = d.get("imageUrls");
        List<String> images = new ArrayList<>();
        if (image != null && !image.isBlank()) images.add(image);
        if (urls instanceof List<?> l) for (Object u : l) if (u instanceof String s && !images.contains(s) && images.size() < 4) images.add(s);
        if (images.isEmpty() || d.getString("shopUrl") == null) return null;
        Map<String, Object> p = new LinkedHashMap<>();
        p.put("title", d.getString("title"));
        p.put("price", d.get("price"));
        p.put("originalPrice", d.get("originalPrice"));
        p.put("currency", d.get("currency"));
        p.put("shopUrl", d.getString("shopUrl"));
        p.put("imageUrl", images.get(0));
        p.put("imageUrls", images);
        p.put("audience", statedBy(d));
        p.put("available", d.get("available"));
        if (d.get("codAvailable") instanceof Boolean cod) p.put("codAvailable", cod);
        return p;
    }

    /**
     * The audience the store gave a product. Card products whose store said nothing were filed as UNISEX by default
     * (audienceSource "default:..."); those state nothing here, so they are neither labelled Unisex nor shown as both.
     */
    static Object statedBy(Document d) {
        return Objects.toString(d.get("audienceSource"), "").startsWith("default:") ? null : d.get("audience");
    }

    /** host + /products/handle, so card links and catalogue links match. */
    /** How many products the label's stores mark for men, women and unisex, across every product they hold. */
    static Map<String, Integer> storeAudience(List<Document> catalogues) {
        Map<String, Integer> out = new LinkedHashMap<>();
        for (String k : List.of("MEN", "WOMEN", "UNISEX")) out.put(k, 0);
        for (Document c : catalogues) {
            if (c.get("statedAudience") instanceof Document stated) {
                for (String k : out.keySet()) if (stated.get(k) instanceof Number n) out.merge(k, n.intValue(), Integer::sum);
            }
        }
        return out;
    }

    static String productKey(String url) {
        try {
            var u = java.net.URI.create(url.trim());
            String host = u.getHost() == null ? "" : u.getHost().toLowerCase(Locale.ROOT).replaceFirst("^www\\.", "");
            String path = u.getPath() == null ? "" : u.getPath().toLowerCase(Locale.ROOT).replaceAll("/+$", "");
            int i = path.indexOf("/products/");
            return host + (i >= 0 ? path.substring(i) : path);
        } catch (Exception e) {
            return url;
        }
    }

    static String host(String url) {
        try {
            String h = java.net.URI.create(url.trim()).getHost();
            return h == null ? null : h.toLowerCase(Locale.ROOT);
        } catch (Exception e) {
            return null;
        }
    }

    /**
     * Adds the brand's full store catalogue (brand_catalog, read from the brand's own
     * store each week) to the card groups: same subcategory → same tab, duplicates dropped.
     */
    @SuppressWarnings("unchecked")
    static void mergeCatalogue(List<Map<String, Object>> groups, List<Document> catalogues) {
        Map<String, Map<String, Object>> bySub = new LinkedHashMap<>();
        Map<String, Map<String, Object>> cards = new HashMap<>();
        for (Map<String, Object> g : groups) {
            bySub.putIfAbsent(String.valueOf(g.get("subcategory")), g);
            for (Map<String, Object> p : (List<Map<String, Object>>) g.get("products")) cards.putIfAbsent(productKey(String.valueOf(p.get("shopUrl"))), p);
        }
        Set<String> seen = new HashSet<>(cards.keySet());
        List<Map<String, Object>> added = new ArrayList<>();
        for (Document cat : catalogues) {
            if (!(cat.get("products") instanceof List<?> list)) continue;
            for (Object o : list) {
                if (!(o instanceof Document d)) continue;
                Map<String, Object> p = product(d);
                if (p == null) continue;
                String key = productKey(String.valueOf(p.get("shopUrl")));
                if (!seen.add(key)) {
                    // The same piece is already on a card: the store's own answer on who it is for wins.
                    Map<String, Object> card = cards.get(key);
                    if (card != null && card.get("audience") == null && p.get("audience") != null) card.put("audience", p.get("audience"));
                    if (card != null && p.get("codAvailable") instanceof Boolean cod) card.put("codAvailable", cod);
                    continue;
                }
                String sub = Objects.toString(d.get("subcategory"), "");
                if (sub.isBlank()) continue;
                Map<String, Object> g = bySub.get(sub);
                if (g == null) {
                    g = new LinkedHashMap<>();
                    g.put("trendId", null);
                    g.put("category", d.get("category"));
                    g.put("subcategory", sub);
                    g.put("trendScore", null);
                    g.put("pick", p);
                    g.put("products", new ArrayList<Map<String, Object>>());
                    bySub.put(sub, g);
                    added.add(g);
                }
                ((List<Map<String, Object>>) g.get("products")).add(p);
            }
        }
        added.sort((a, b) -> Integer.compare(((List<?>) b.get("products")).size(), ((List<?>) a.get("products")).size()));
        groups.addAll(added);
    }

    @SuppressWarnings("unchecked")
    static boolean offersCod(List<Map<String, Object>> groups) {
        return groups.stream().flatMap(group -> ((List<Map<String, Object>>) group.get("products")).stream())
                .anyMatch(product -> Boolean.TRUE.equals(product.get("codAvailable")));
    }

    @Operation(summary = "A brand's catalogue", description = "Every visible card for the brand, each with its whole subcategory pool.")
    @GetMapping("/brand")
    @SuppressWarnings("unchecked")
    public Mono<Map<String, Object>> brand(@RequestParam String name) {
        if (name == null || name.isBlank() || name.length() > 80) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "name is required");
        return brandPages.get(name.trim().toLowerCase(Locale.ROOT), () -> loadBrand(name));
    }

    @SuppressWarnings("unchecked")
    private Mono<Map<String, Object>> loadBrand(String name) {
        Document match = visible();
        match.put("signalProducts.underdog.brandName", new Document("$regex", "^\\s*" + Pattern.quote(name.trim()) + "\\s*$").append("$options", "i"));
        // Known label: read its cards by _id (index) rather than scanning every card for the name.
        List<Object> ids = cardIds.get(name.trim().toLowerCase(Locale.ROOT));
        if (ids != null && !ids.isEmpty()) match.put("_id", new Document("$in", ids));
        List<Document> pipeline = List.of(
                new Document("$match", match),
                new Document("$sort", new Document("trendScore", -1).append("_id", 1)),
                new Document("$project", new Document("category", 1).append("subcategory", 1).append("trendScore", 1)
                        .append("brandInstagramHandle", 1).append("brandHypeSignals", 1).append("productRefreshedAt", 1)
                        .append("signalProducts.underdog", 1).append("underdogProductsPool", 1)
                        .append("ratingSignals.codAvailable", 1)));
        Pattern cold = Pattern.compile(coldSeason() ? WINTER : SUMMER);
        return mongo.getCollection("trends")
                .flatMapMany(c -> Flux.from(c.aggregate(pipeline)))
                .collectList()
                .flatMap(docs -> {
                    if (docs.isEmpty()) return Mono.error(new ResponseStatusException(HttpStatus.NOT_FOUND, "brand not found"));
                    Map<String, Object> result = new LinkedHashMap<>();
                    Document lead = docs.get(0);
                    Document pick0 = (Document) ((Document) lead.get("signalProducts")).get("underdog");
                    result.put("brand", pick0.getString("brandName"));
                    Document hype = null;
                    String handle = null;
                    for (Document d : docs) {
                        if (handle == null) handle = d.getString("brandInstagramHandle");
                        Document h = d.get("brandHypeSignals", Document.class);
                        if (h != null && h.get("followers") instanceof Number n && n.intValue() > 0
                                && (hype == null || n.intValue() > ((Number) hype.get("followers")).intValue())) hype = h;
                    }
                    result.put("handle", handle);
                    if (hype != null) {
                        Map<String, Object> signals = new LinkedHashMap<>();
                        for (String k : BRAND_SIGNALS) signals.put(k, hype.get(k));
                        result.put("signals", signals);
                    }
                    result.put("score", lead.get("trendScore"));
                    result.put("season", coldSeason() ? "WINTER" : "SUMMER");
                    List<Map<String, Object>> groups = new ArrayList<>();
                    Map<String, Object> seasonPick = null;
                    for (Document d : docs) {
                        Document sp = d.get("signalProducts", Document.class);
                        Map<String, Object> pick = product(sp == null ? null : sp.get("underdog"));
                        if (pick == null) continue;
                        var rating = d.get("ratingSignals", Document.class);
                        if (rating != null && Boolean.TRUE.equals(rating.get("codAvailable"))) pick.putIfAbsent("codAvailable", true);
                        List<Map<String, Object>> pool = new ArrayList<>();
                        Set<String> urls = new HashSet<>();
                        pool.add(pick); urls.add((String) pick.get("shopUrl"));
                        if (d.get("underdogProductsPool") instanceof List<?> raw) for (Object o : raw) {
                            Map<String, Object> p = product(o);
                            if (p != null && urls.add((String) p.get("shopUrl"))) pool.add(p);
                        }
                        Map<String, Object> group = new LinkedHashMap<>();
                        String sub = Objects.toString(d.get("subcategory"), "");
                        group.put("trendId", String.valueOf(d.get("_id")));
                        group.put("category", d.get("category"));
                        group.put("subcategory", sub.isBlank() ? fallbackSub(Objects.toString(d.get("category"), "")) : sub);
                        group.put("trendScore", d.get("trendScore"));
                        group.put("pick", pick);
                        group.put("products", pool);
                        groups.add(group);
                        if (seasonPick == null && cold.matcher(sub).find()) {
                            seasonPick = new LinkedHashMap<>(pick);
                            seasonPick.put("trendId", group.get("trendId"));
                            seasonPick.put("subcategory", group.get("subcategory"));
                        }
                    }
                    Set<String> hosts = new HashSet<>();
                    for (Map<String, Object> g : groups) {
                        String h = host(String.valueOf(((Map<String, Object>) g.get("pick")).get("shopUrl")));
                        if (h != null) { hosts.add(h); hosts.add(h.startsWith("www.") ? h.substring(4) : "www." + h); }
                    }
                    String brandKey = Objects.toString(result.get("brand"), "").trim().toLowerCase(Locale.ROOT);
                    Document query = new Document("$or", List.of(new Document("brandKey", brandKey), new Document("_id", new Document("$in", new ArrayList<>(hosts)))));
                    final Map<String, Object> cardSeasonPick = seasonPick;
                    return mongo.getCollection("brand_catalog")
                            .flatMapMany(col -> Flux.from(col.find(query)))
                            .collectList()
                            .onErrorReturn(List.of())
                            .map(catalogues -> {
                                mergeCatalogue(groups, catalogues);
                                // Tabs follow the store's own categories ("Shirts", "Cargo Pants") where it has them.
                                StoreTypes.label(groups, catalogues);
                                Map<String, Object> pick = cardSeasonPick;
                                if (pick == null) {
                                    for (Map<String, Object> g : groups) {
                                        if (cold.matcher(String.valueOf(g.get("subcategory"))).find()) {
                                            pick = new LinkedHashMap<>((Map<String, Object>) g.get("pick"));
                                            pick.put("trendId", g.get("trendId"));
                                            pick.put("subcategory", g.get("subcategory"));
                                            break;
                                        }
                                    }
                                }
                                catalogues.stream().map(d -> d.get("fetchedAt")).filter(Objects::nonNull).findFirst()
                                        .ifPresent(at -> result.put("catalogueFetchedAt", at));
                                catalogues.stream().map(d -> d.get("storeTotal")).filter(Objects::nonNull).findFirst()
                                        .ifPresent(n -> result.put("storeTotal", n));
                                // Who the label's whole store says its products are for, for pieces that say nothing.
                                result.put("storeAudience", storeAudience(catalogues));
                                if (offersCod(groups)) result.put("codAvailable", true);
                                result.put("seasonPick", pick);
                                result.put("groups", groups);
                                return result;
                            });
                })
                .zipWith(shopperRatings())
                .map(t -> withRating(t.getT1(), t.getT2(), String.valueOf(t.getT1().get("brand"))));
    }

    /**
     * $lookup stage: product counts of the catalogues of any of a label's spellings, and how many of those
     * products state men, women or unisex, as "cat": [{n, men, women, unisex}].
     */
    static Document catalogueCountAny(String keysField) {
        return new Document("$lookup", new Document("from", "brand_catalog")
                .append("let", new Document("k", keysField))
                .append("pipeline", List.of(
                        new Document("$match", new Document("$expr", new Document("$in", List.of("$brandKey", "$$k")))),
                        new Document("$project", new Document("n", new Document("$size", "$products"))
                                .append("men", stating("MEN")).append("women", stating("WOMEN")).append("unisex", stating("UNISEX")))))
                .append("as", "cat"));
    }

    /** How many of a catalogue's products state this audience. */
    private static Document stating(String audience) {
        Document says = new Document("$toUpper", new Document("$ifNull", List.of("$$this.audience", "")));
        return new Document("$size", new Document("$filter", new Document("input", "$products")
                .append("cond", new Document("$eq", List.of(says, audience)))));
    }

    /**
     * A label's pieces for Men and for Women: those that say so, unisex ones, and those that state nothing when
     * the label names that audience (or names both, or neither). Pieces only in card pools state nothing here.
     */
    static int[] menAndWomen(int pieces, int men, int women, int unisex) {
        int unstated = Math.max(0, pieces - men - women - unisex);
        boolean either = (men > 0) == (women > 0);
        return new int[] {men + unisex + (either || men > 0 ? unstated : 0), women + unisex + (either || women > 0 ? unstated : 0)};
    }

    /**
     * The most used spelling in a list of card brand names, best card first on a tie. A name that is only the
     * Instagram handle ("urbanmonkeyindia") gives way to a real one ("Urban Monkey") when there is one.
     */
    static String commonName(List<String> names, Object handle) {
        if (names == null || names.isEmpty()) return null;
        String h = Objects.toString(handle, "").toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9]", "");
        List<String> real = names.stream().filter(n -> n != null && !n.isBlank()
                && (h.isEmpty() || !n.toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9]", "").equals(h))).toList();
        Map<String, Integer> counts = new LinkedHashMap<>();
        for (String n : real.isEmpty() ? names : real) if (n != null && !n.isBlank()) counts.merge(n.trim(), 1, Integer::sum);
        String best = null;
        int most = 0;
        for (Map.Entry<String, Integer> e : counts.entrySet()) if (e.getValue() > most) { best = e.getKey(); most = e.getValue(); }
        return best;
    }

    /** How the heat index and the directory name one label: its Instagram handle, else its name. */
    static String labelKey(Object handle, Object brand) {
        String h = handle == null ? "" : handle.toString().trim();
        return (h.isEmpty() ? Objects.toString(brand, "").trim() : h).toLowerCase(Locale.ROOT);
    }

    /**
     * Each label's place in the heat index (independent labels that post, best first). Every brand list
     * orders by this, then by score, so "highest hype" means the same thing everywhere on the site.
     */
    private Mono<Map<String, Integer>> hypeRanks() {
        return heat(80, NO_CAP).map(heat -> {
            Map<String, Integer> ranks = new HashMap<>();
            if (heat.get("brands") instanceof List<?> list) {
                int rank = 0;
                for (Object o : list) {
                    if (o instanceof Map<?, ?> row) ranks.putIfAbsent(labelKey(row.get("handle"), row.get("brand")), ++rank);
                }
            }
            return ranks;
        }).onErrorReturn(Map.of());
    }

    /** $lookup stage: product counts of the brand's store catalogue(s), as "cat": [{n}]. */
    static Document catalogueCount(String keyField) {
        return new Document("$lookup", new Document("from", "brand_catalog")
                .append("let", new Document("k", keyField))
                .append("pipeline", List.of(
                        new Document("$match", new Document("$expr", new Document("$eq", List.of("$brandKey", "$$k")))),
                        new Document("$project", new Document("n", new Document("$size", "$products")))))
                .append("as", "cat"));
    }

    private Mono<Map<String, Integer>> followersByBrand() {
        Document match = visible();
        match.put("signalProducts.underdog.brandName", new Document("$type", "string"));
        List<Document> pipeline = List.of(
                new Document("$match", match),
                new Document("$group", new Document("_id", new Document("$toLower", "$signalProducts.underdog.brandName"))
                        .append("followers", new Document("$max", "$brandHypeSignals.followers"))));
        return mongo.getCollection("trends")
                .flatMapMany(col -> Flux.from(col.aggregate(pipeline)))
                .collectMap(d -> String.valueOf(d.get("_id")), d -> d.get("followers") instanceof Number n ? n.intValue() : 0);
    }

    static Instant publishedAt(String value) {
        if (value == null || value.isBlank()) return null;
        try {
            return java.time.OffsetDateTime.parse(value).toInstant();
        } catch (Exception e) {
            return null;
        }
    }

    @Operation(summary = "Just dropped", description = "Products the labels published on their own stores in the last N days (newest first). Stores that re-publish their whole catalogue at once are skipped, as are big brands.")
    @GetMapping("/drops")
    public Mono<Map<String, Object>> drops(@RequestParam(defaultValue = "21") int days,
                                           @RequestParam(defaultValue = "16") int limit,
                                           @RequestParam(defaultValue = "1") int perBrand,
                                           @RequestParam(defaultValue = "5000000") int maxFollowers) {
        int d = clamp(days, 1, 60), n = clamp(limit, 1, 60), p = clamp(perBrand, 1, 6), f = clamp(maxFollowers, 1000, 5_000_000);
        return feeds.get("drops:" + d + ":" + n + ":" + p + ":" + f, () -> loadDrops(d, n, p, f));
    }

    private Mono<Map<String, Object>> loadDrops(int days, int limit, int perBrand, int maxFollowers) {
        int window = clamp(days, 1, 60);
        Date cutoff = Date.from(Instant.now().minus(window, ChronoUnit.DAYS));
        Document published = new Document("$dateFromString", new Document("dateString", "$$this.publishedAt").append("onError", null).append("onNull", null));
        List<Document> pipeline = List.of(
                new Document("$project", new Document("brand", 1).append("brandKey", 1).append("fetchedAt", 1)
                        .append("total", new Document("$size", "$products"))
                        .append("recent", new Document("$filter", new Document("input", "$products")
                                .append("cond", new Document("$gte", List.of(published, cutoff)))))),
                new Document("$match", new Document("recent.0", new Document("$exists", true))));
        return Mono.zip(followersByBrand(),
                        mongo.getCollection("brand_catalog").flatMapMany(col -> Flux.from(col.aggregate(pipeline))).collectList())
                .map(data -> {
                    Map<String, Integer> followers = data.getT1();
                    List<Map<String, Object>> items = new ArrayList<>();
                    Object readAt = null;
                    for (Document store : data.getT2()) {
                        int total = store.get("total") instanceof Number n ? n.intValue() : 0;
                        List<Document> recent = new ArrayList<>(store.getList("recent", Document.class));
                        // A store that "published" most of its catalogue at once re-listed it; those are not drops.
                        if (total >= 20 && recent.size() > total * 0.6) continue;
                        Integer f = followers.get(Objects.toString(store.get("brandKey"), ""));
                        if (f != null && f > maxFollowers) continue;
                        recent.sort((a, b) -> {
                            Instant x = publishedAt(a.getString("publishedAt")), y = publishedAt(b.getString("publishedAt"));
                            return y == null ? -1 : x == null ? 1 : y.compareTo(x);
                        });
                        int taken = 0;
                        for (Document d : recent) {
                            Map<String, Object> p = product(d);
                            Instant at = publishedAt(d.getString("publishedAt"));
                            if (p == null || at == null) continue;
                            p.put("brand", store.get("brand"));
                            p.put("publishedAt", at.toString());
                            p.put("category", d.get("category"));
                            p.put("subcategory", d.get("subcategory"));
                            items.add(p);
                            if (++taken >= clamp(perBrand, 1, 6)) break;
                        }
                        if (readAt == null) readAt = store.get("fetchedAt");
                    }
                    items.sort((a, b) -> String.valueOf(b.get("publishedAt")).compareTo(String.valueOf(a.get("publishedAt"))));
                    Map<String, Object> result = new LinkedHashMap<>();
                    result.put("days", window);
                    result.put("readAt", readAt);
                    result.put("items", items.size() > clamp(limit, 1, 60) ? items.subList(0, clamp(limit, 1, 60)) : items);
                    return result;
                });
    }

    @Operation(summary = "Brand directory", description = "Every label with a live card, A to Z, with Instagram reach and how many pieces we hold.")
    @GetMapping("/brands")
    public Mono<Map<String, Object>> brands() {
        return feeds.get("brands", this::loadBrands);
    }

    private Mono<Map<String, Object>> loadBrands() {
        Document match = visible();
        match.put("signalProducts.underdog.brandName", new Document("$type", "string"));
        List<Document> pipeline = List.of(
                new Document("$match", match),
                new Document("$sort", new Document("trendScore", -1).append("_id", 1)),
                // One row per label, as in the heat index: spellings that share an Instagram handle ("Off Duty", "Offduty") are one label.
                new Document("$group", new Document("_id", new Document("$toLower", new Document("$ifNull", List.of("$brandInstagramHandle", "$signalProducts.underdog.brandName"))))
                        .append("brandKeys", new Document("$addToSet", new Document("$toLower", "$signalProducts.underdog.brandName")))
                        .append("names", new Document("$push", "$signalProducts.underdog.brandName"))
                        .append("brand", new Document("$first", "$signalProducts.underdog.brandName"))
                        .append("handle", new Document("$first", "$brandInstagramHandle"))
                        .append("followers", new Document("$max", "$brandHypeSignals.followers"))
                        .append("score", new Document("$max", "$trendScore"))
                        .append("cards", new Document("$sum", 1))
                        .append("pooled", new Document("$sum", new Document("$size", new Document("$ifNull", List.of("$underdogProductsPool", List.of())))))
                        .append("imageUrl", new Document("$first", "$signalProducts.underdog.imageUrl"))),
                catalogueCountAny("$brandKeys"),
                new Document("$addFields", new Document("catalogCount", new Document("$sum", "$cat.n"))
                        .append("men", new Document("$sum", "$cat.men")).append("women", new Document("$sum", "$cat.women"))
                        .append("unisex", new Document("$sum", "$cat.unisex"))),
                new Document("$project", new Document("cat", 0).append("brandKeys", 0)),
                new Document("$sort", new Document("brand", 1)));
        return mongo.getCollection("trends")
                .flatMapMany(col -> Flux.from(col.aggregate(pipeline)))
                .map(doc -> {
                    Map<String, Object> row = new LinkedHashMap<>(doc);
                    row.remove("_id");
                    row.remove("names");
                    // A label written several ways goes by the spelling most of its cards use (best card first on a tie).
                    String name = commonName(doc.getList("names", String.class), doc.get("handle"));
                    if (name != null) row.put("brand", name);
                    int catalog = doc.get("catalogCount") instanceof Number n ? n.intValue() : 0;
                    int pooled = doc.get("pooled") instanceof Number n ? n.intValue() : 0;
                    int pieces = Math.max(catalog, pooled);
                    row.put("pieces", pieces);
                    int statedMen = number(doc.get("men")), statedWomen = number(doc.get("women"));
                    int[] fit = menAndWomen(pieces, statedMen, statedWomen, number(doc.get("unisex")));
                    row.put("men", fit[0]);
                    row.put("women", fit[1]);
                    row.put("names", names(statedMen > 0, statedWomen > 0));
                    row.remove("unisex");
                    return row;
                })
                .collectList()
                .map(rows -> {
                    List<Map<String, Object>> sorted = new ArrayList<>(rows);
                    sorted.sort(Comparator.comparing(r -> String.valueOf(r.get("brand")), String.CASE_INSENSITIVE_ORDER));
                    return sorted;
                })
                .zipWith(shopperRatings())
                .zipWith(hypeRanks())
                .map(t -> {
                    Map<String, Integer> ranks = t.getT2();
                    List<Map<String, Object>> rows = t.getT1().getT1().stream()
                            .map(row -> {
                                Map<String, Object> rated = withRating(row, t.getT1().getT2(), String.valueOf(row.get("brand")));
                                rated.put("hypeRank", ranks.get(labelKey(row.get("handle"), row.get("brand"))));
                                return rated;
                            }).toList();
                    Map<String, Object> result = new LinkedHashMap<>();
                    result.put("total", rows.size());
                    result.put("brands", rows);
                    return result;
                });
    }

    static final Set<String> LANES = Set.of("TEES", "OUTERWEAR", "JEANS", "BOTTOMS", "ANIME", "SNEAKERS", "SPORTSWEAR", "SHIRTS", "CAPS");

    /** "SNEAKERS" -> "Sneakers": the tab label for cards that have no subcategory. */
    static String fallbackSub(String category) {
        String c = category == null ? "" : category.trim();
        return c.isEmpty() ? "" : c.substring(0, 1).toUpperCase(Locale.ROOT) + c.substring(1).toLowerCase(Locale.ROOT);
    }

    /** The card and catalogue categories that make up a lane. */
    static List<String> laneCategories(String lane) {
        return switch (lane) {
            case "TEES" -> List.of("TEES", "POLOS");
            case "CAPS" -> List.of("CAPS", "ACCESSORIES");
            default -> List.of(lane);
        };
    }


    @Operation(summary = "Labels in a lane", description = "Every label with pieces in this lane, from its TrendXee picks and its own store, "
            + "counted the way its brand page lists them. Sorted by hype score.")
    @GetMapping("/lane")
    public Mono<Map<String, Object>> lane(@RequestParam String category) {
        String lane = category == null ? "" : category.trim().toUpperCase(Locale.ROOT);
        if (!LANES.contains(lane)) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "unknown lane");
        return feeds.get("lane:" + lane, () -> laneLabels(lane))
                .zipWith(shopperRatings())
                .map(t -> {
                    Map<String, Object> result = new LinkedHashMap<>(t.getT1());
                    @SuppressWarnings("unchecked")
                    List<Map<String, Object>> rows = (List<Map<String, Object>>) t.getT1().get("brands");
                    result.put("brands", rows.stream().map(row -> withRating(row, t.getT2(), String.valueOf(row.get("brand")))).toList());
                    return result;
                });
    }

    @Operation(summary = "Every lane", description = "Each lane with how many labels and pieces it holds and its top labels by hype, biggest lane first.")
    @GetMapping("/lanes")
    @SuppressWarnings("unchecked")
    public Mono<List<Map<String, Object>>> lanes() {
        // Read from the lane lists the warm-up keeps, never built here: right after a deploy, before the
        // warm-up has finished, lanes not built yet are just left out instead of making menus wait.
        return Flux.fromIterable(new TreeSet<>(LANES))
                .concatMap(lane -> feeds.<Map<String, Object>>peek("lane:" + lane)
                        .map(result -> {
                            List<Map<String, Object>> brands = (List<Map<String, Object>>) result.getOrDefault("brands", List.of());
                            Map<String, Object> row = new LinkedHashMap<>();
                            row.put("category", lane);
                            row.put("brands", brands.size());
                            row.put("pieces", result.get("totalProducts"));
                            row.put("top", brands.stream().limit(3).map(b -> b.get("brand")).toList());
                            row.put("imageUrl", brands.stream()
                                    .map(b -> b.get("images") instanceof List<?> l && !l.isEmpty() ? l.get(0) : null)
                                    .filter(Objects::nonNull).findFirst().orElse(null));
                            return row;
                        })
                        .onErrorResume(e -> Mono.empty()))
                .filter(row -> (Integer) row.get("brands") > 0)
                .collectSortedList((a, b) -> Integer.compare(((Number) b.get("pieces")).intValue(), ((Number) a.get("pieces")).intValue()));
    }

    /** Shopper star ratings per brand (lower-cased name): {average, count}. Product-only ratings ("trend:...") are left out. */
    private Mono<Map<String, double[]>> shopperRatings() {
        List<Document> pipeline = List.of(
                new Document("$match", new Document("ratingKey", new Document("$not", Pattern.compile("^trend:")))),
                new Document("$group", new Document("_id", new Document("$toLower", "$ratingKey"))
                        .append("avg", new Document("$avg", "$rating")).append("n", new Document("$sum", 1))));
        return mongo.getCollection("brand_ratings")
                .flatMapMany(col -> Flux.from(col.aggregate(pipeline)))
                .collectMap(d -> String.valueOf(d.get("_id")),
                        d -> new double[] {((Number) d.get("avg")).doubleValue(), ((Number) d.get("n")).doubleValue()});
    }

    /** A copy of the row with ratingAverage and ratingCount when shoppers have rated the brand. */
    static Map<String, Object> withRating(Map<String, Object> row, Map<String, double[]> ratings, String brand) {
        double[] r = ratings.get(brand.trim().toLowerCase(Locale.ROOT));
        if (r == null || r[1] < 1) return row;
        Map<String, Object> out = new LinkedHashMap<>(row);
        out.put("ratingAverage", Math.round(r[0] * 100.0) / 100.0);
        out.put("ratingCount", (int) r[1]);
        return out;
    }

    private Mono<Map<String, Object>> laneLabels(String lane) {
        List<String> cats = laneCategories(lane);
        // Each store's products in this lane, slimmed to what a count and a photo need (stores are saved newest first).
        Document items = new Document("$map", new Document("input", new Document("$filter", new Document("input", "$products")
                        .append("cond", new Document("$in", List.of("$$this.category", cats)))))
                .append("in", new Document("title", "$$this.title").append("shopUrl", "$$this.shopUrl")
                        .append("imageUrl", "$$this.imageUrl").append("category", "$$this.category")
                        .append("subcategory", "$$this.subcategory").append("productType", "$$this.productType")
                        .append("audience", "$$this.audience")));
        List<Document> catalogue = List.of(
                new Document("$project", new Document("brandKey", 1).append("items", items)),
                new Document("$match", new Document("items.0", new Document("$exists", true))));

        // Every live card per label, best first: whole pools for this lane's cards, just links for the rest.
        Document match = visible();
        match.put("signalProducts.underdog.brandName", new Document("$type", "string"));
        Document inLane = new Document("$in", List.of("$category", cats));
        Document card = new Document("lane", inLane).append("category", "$category").append("sub", "$subcategory")
                .append("pick", "$signalProducts.underdog")
                .append("pool", new Document("$cond", List.of(inLane,
                        new Document("$ifNull", List.of("$underdogProductsPool", List.of())),
                        new Document("$ifNull", List.of("$underdogProductsPool.shopUrl", List.of())))));
        List<Document> cards = List.of(
                new Document("$match", match),
                new Document("$sort", new Document("trendScore", -1).append("_id", 1)),
                new Document("$group", new Document("_id", new Document("$toLower", "$signalProducts.underdog.brandName"))
                        .append("brand", new Document("$first", "$signalProducts.underdog.brandName"))
                        .append("handles", new Document("$push", "$brandInstagramHandle"))
                        .append("followers", new Document("$max", "$brandHypeSignals.followers"))
                        .append("score", new Document("$max", "$trendScore"))
                        .append("cards", new Document("$push", card))));

        return Mono.zip(
                        mongo.getCollection("brand_catalog").flatMapMany(col -> Flux.from(col.aggregate(catalogue))).collectList(),
                        mongo.getCollection("trends").flatMapMany(col -> Flux.from(col.aggregate(cards))).collectList())
                .map(data -> {
                    List<Document> stores = data.getT1();
                    Map<String, List<Integer>> byKey = new HashMap<>();
                    Map<String, Integer> byId = new HashMap<>();
                    for (int i = 0; i < stores.size(); i++) {
                        String key = Objects.toString(stores.get(i).get("brandKey"), "");
                        if (!key.isBlank()) byKey.computeIfAbsent(key, k -> new ArrayList<>()).add(i);
                        byId.put(Objects.toString(stores.get(i).get("_id"), ""), i);
                    }
                    List<Map<String, Object>> brands = new ArrayList<>();
                    int pieces = 0;
                    for (Document b : data.getT2()) {
                        List<Document> brandCards = b.getList("cards", Document.class);
                        // Like the brand page: a label's stores are found by its name or by the shop its picks link to.
                        TreeSet<Integer> own = new TreeSet<>(byKey.getOrDefault(String.valueOf(b.get("_id")).trim(), List.of()));
                        Set<String> shops = new HashSet<>();
                        for (Document c : brandCards) {
                            Map<String, Object> pick = product(c.get("pick"));
                            String h = pick == null ? null : host(String.valueOf(pick.get("shopUrl")));
                            if (h == null) continue;
                            shops.add(h.startsWith("www.") ? h.substring(4) : h);
                            for (String id : List.of(h, h.startsWith("www.") ? h.substring(4) : "www." + h)) {
                                Integer i = byId.get(id);
                                if (i != null) own.add(i);
                            }
                        }
                        Map<String, Object> row = laneRow(b, brandCards, own.stream().map(stores::get).toList(), cats);
                        if (row == null) continue;
                        row.put("_shops", shops);
                        brands.add(row);
                    }
                    Comparator<Map<String, Object>> hype = (x, y) -> {
                        double a = x.get("score") instanceof Number n ? n.doubleValue() : 0;
                        double z = y.get("score") instanceof Number n ? n.doubleValue() : 0;
                        return a != z ? Double.compare(z, a) : Integer.compare((Integer) y.get("count"), (Integer) x.get("count"));
                    };
                    brands.sort(hype);
                    brands = oneRowPerStore(brands);
                    brands.sort(hype);
                    pieces = brands.stream().mapToInt(row -> (Integer) row.get("count")).sum();
                    Map<String, Object> result = new LinkedHashMap<>();
                    result.put("category", lane);
                    result.put("totalBrands", brands.size());
                    result.put("totalProducts", pieces);
                    result.put("brands", brands);
                    return result;
                });
    }

    /**
     * Some stores sit on TrendXee under two names ("Offduty" and "Off Duty", "urbanmonkeyindia" and "Urban Monkey").
     * Rows that share a shop, or the same name once spaces and case are ignored, become one row: the one with the
     * cleaner name, which is also the brand page it links to. Rows arrive best first and keep that order.
     */
    @SuppressWarnings("unchecked")
    static List<Map<String, Object>> oneRowPerStore(List<Map<String, Object>> rows) {
        Map<String, Map<String, Object>> seen = new HashMap<>();
        List<Map<String, Object>> unique = new ArrayList<>();
        for (Map<String, Object> row : rows) {
            Set<String> keys = new HashSet<>((Set<String>) row.remove("_shops"));
            keys.add("name:" + String.valueOf(row.get("brand")).toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9]", ""));
            Map<String, Object> same = keys.stream().map(seen::get).filter(Objects::nonNull).findFirst().orElse(null);
            if (same == null) {
                unique.add(row);
                same = row;
            } else if (cleanName(String.valueOf(row.get("brand"))) > cleanName(String.valueOf(same.get("brand")))) {
                same.clear();
                same.putAll(row);
            }
            for (String k : keys) seen.putIfAbsent(k, same);
        }
        return unique;
    }

    /** "Off Duty" over "Offduty", "Urban Monkey" over "urbanmonkeyindia", "Juicebro" over "juicebro.in". */
    static int cleanName(String name) {
        int score = 0;
        if (name.contains(" ")) score++;
        if (!name.equals(name.toLowerCase(Locale.ROOT)) && !name.equals(name.toUpperCase(Locale.ROOT))) score++;
        if (name.equals(name.toLowerCase(Locale.ROOT))) score--;
        if (name.contains(".") || name.contains("_")) score -= 2;
        return score;
    }

    /**
     * One label's pieces in a lane, counted the way its brand page lists them: cards in score order, each
     * product once (where it first appears), then the label's own store for whatever the cards don't show.
     * Photos: the lane's card picks first, then the newest store pieces.
     */
    @SuppressWarnings("unchecked")
    static Map<String, Object> laneRow(Document b, List<Document> cards, List<Document> stores, List<String> cats) {
        Set<String> claimed = new HashSet<>();
        // The lane's card pieces by product, so the store's own audience can fill in one the card doesn't state.
        Map<String, Map<String, Object>> onCards = new HashMap<>();
        Map<String, String> groupCategory = new HashMap<>();
        // The lane's pieces by TrendXee subcategory; their tab names come from the store's own types below.
        Map<String, List<Map<String, Object>>> bySub = new LinkedHashMap<>();
        // The lane's pieces in photo order: the card picks, then the store's own (newest first), then the rest of the cards' pools.
        List<Map<String, Object>> lead = new ArrayList<>(), rest = new ArrayList<>();
        int count = 0;
        for (Document c : cards) {
            Map<String, Object> pick = product(c.get("pick"));
            if (pick == null) continue;
            String category = Objects.toString(c.get("category"), "");
            String sub = Objects.toString(c.get("sub"), "");
            if (sub.isBlank()) sub = fallbackSub(category);
            groupCategory.putIfAbsent(sub, category);
            List<Object> pool = c.get("pool") instanceof List<?> l ? (List<Object>) l : List.of();
            if (!Boolean.TRUE.equals(c.get("lane"))) {
                claimed.add(productKey(String.valueOf(pick.get("shopUrl"))));
                for (Object u : pool) if (u instanceof String s) claimed.add(productKey(s));
                continue;
            }
            List<Map<String, Object>> products = new ArrayList<>();
            products.add(pick);
            for (Object o : pool) {
                Map<String, Object> p = product(o);
                if (p != null) products.add(p);
            }
            for (Map<String, Object> p : products) {
                String key = productKey(String.valueOf(p.get("shopUrl")));
                if (!claimed.add(key)) continue;
                onCards.put(key, p);
                count++;
                bySub.computeIfAbsent(sub, k -> new ArrayList<>()).add(p);
                (p == pick ? lead : rest).add(p);
            }
        }
        for (Document store : stores) {
            if (!(store.get("items") instanceof List<?> list)) continue;
            for (Object o : list) {
                if (!(o instanceof Document d)) continue;
                Map<String, Object> p = product(d);
                if (p == null) continue;
                String key = productKey(String.valueOf(p.get("shopUrl")));
                if (!claimed.add(key)) {
                    Map<String, Object> card = onCards.get(key);
                    if (card != null && card.get("audience") == null && p.get("audience") != null) card.put("audience", p.get("audience"));
                    continue;
                }
                String sub = Objects.toString(d.get("subcategory"), "");
                if (sub.isBlank()) continue;
                String category = groupCategory.computeIfAbsent(sub, s -> Objects.toString(d.get("category"), ""));
                if (!cats.contains(category)) continue;
                count++;
                bySub.computeIfAbsent(sub, k -> new ArrayList<>()).add(p);
                lead.add(p);
            }
        }
        if (count == 0) return null;
        // Name the styles the way the brand page tabs do: the store's own categories where it has them.
        List<Map<String, Object>> groups = new ArrayList<>();
        bySub.forEach((sub, products) -> {
            Map<String, Object> g = new HashMap<>();
            g.put("subcategory", sub);
            g.put("category", groupCategory.get(sub));
            g.put("products", products);
            groups.add(g);
        });
        StoreTypes.label(groups, StoreTypes.rawTypes(stores, "items"));
        Map<String, Integer> subs = new LinkedHashMap<>();
        for (List<Map<String, Object>> products : bySub.values()) {
            for (Map<String, Object> p : products) subs.merge(String.valueOf(p.remove("type")), 1, Integer::sum);
        }
        Map<String, Object> row = new LinkedHashMap<>();
        row.put("brand", b.get("brand"));
        Object handle = null;
        if (b.get("handles") instanceof List<?> hs) for (Object h : hs) if (h instanceof String s && !s.isBlank()) { handle = s; break; }
        row.put("handle", handle);
        row.put("followers", b.get("followers"));
        row.put("score", b.get("score"));
        row.put("count", count);
        row.put("styles", subs.size());
        List<Map<String, Object>> top = new ArrayList<>();
        subs.entrySet().stream().sorted((x, y) -> y.getValue() - x.getValue()).limit(4)
                .forEach(e -> top.add(Map.of("name", e.getKey(), "count", e.getValue())));
        row.put("subcategories", top);
        List<Map<String, Object>> pieces = new ArrayList<>(lead);
        pieces.addAll(rest);
        row.put("images", photos(pieces));
        // Men and Women. A piece that states neither goes with what the label names elsewhere: a label
        // whose pieces only ever say "men" is a men's label; one that names both, or neither, could be either.
        boolean namesMen = pieces.stream().anyMatch(p -> "MEN".equals(stated(p.get("audience"))));
        boolean namesWomen = pieces.stream().anyMatch(p -> "WOMEN".equals(stated(p.get("audience"))));
        List<Map<String, Object>> men = pieces.stream().filter(p -> fits(p, "MEN", namesMen || !namesWomen)).toList();
        List<Map<String, Object>> women = pieces.stream().filter(p -> fits(p, "WOMEN", namesWomen || !namesMen)).toList();
        row.put("men", men.size());
        row.put("women", women.size());
        row.put("names", names(namesMen, namesWomen));
        if (men.size() < count) row.put("menImages", photos(men));
        if (women.size() < count) row.put("womenImages", photos(women));
        return row;
    }

    /** Which audiences a label's store marks its pieces for: MEN, WOMEN, BOTH, or null when it marks neither. */
    static String names(boolean men, boolean women) {
        return men && women ? "BOTH" : men ? "MEN" : women ? "WOMEN" : null;
    }

    /** The audience a piece states (MEN, WOMEN or UNISEX), or null when its store doesn't say. */
    static String stated(Object audience) {
        String a = audience == null ? "" : audience.toString().trim().toUpperCase(Locale.ROOT);
        return a.equals("MEN") || a.equals("WOMEN") || a.equals("UNISEX") ? a : null;
    }

    /** Whether a piece shows for MEN (or WOMEN): it says so or is unisex; one that says nothing follows its label. */
    static boolean fits(Map<String, Object> piece, String audience, boolean unstatedFits) {
        String a = stated(piece.get("audience"));
        return a == null ? unstatedFits : a.equals(audience) || a.equals("UNISEX");
    }

    /** The first four different photos. */
    static List<String> photos(List<Map<String, Object>> pieces) {
        return pieces.stream().map(p -> String.valueOf(p.get("imageUrl"))).distinct().limit(4).toList();
    }
}
