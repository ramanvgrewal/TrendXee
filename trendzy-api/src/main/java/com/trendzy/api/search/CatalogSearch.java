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

    /**
     * One store piece. {@code words} holds its title's words first ({@code titleCount} of them), then the rest (store
     * type, subcategory, brand name); every word is one shared copy. Kept compact: the API's heap is small and holds
     * ~40,000 of these, twice while the index reloads (sets per piece ran it out of memory on 3 Dec 2026).
     */
    record Piece(int brand, String[] words, int titleCount, String title, String imageUrl, String shopUrl,
                 Object price, Object currency, String audience, Object category, Object subcategory) {
        boolean has(String word) {
            for (String w : words) if (w.equals(word)) return true;
            return false;
        }

        boolean inTitle(String word) {
            for (int i = 0; i < titleCount; i++) if (words[i].equals(word)) return true;
            return false;
        }
    }

    private final ReactiveMongoTemplate mongo;
    private volatile List<String> brands = List.of();
    /** Each indexed brand's hype score (its best card's trend score), by position in {@code brands}. */
    private volatile List<Double> scores = List.of();
    private volatile List<Piece> pieces = List.of();
    /** Every word in the index and how many pieces carry it, for typo and half-typed matching. */
    private volatile Map<String, Integer> words = Map.of();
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
        List<Document> pipeline = List.of(new Document("$project", new Document("brand", 1).append("brandKey", 1).append("statedAudience", 1).append("items", slim)));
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
        Map<String, Integer> vocabulary = new HashMap<>();
        Map<String, String> shared = new HashMap<>();
        for (Document store : stores) {
            String key = Objects.toString(store.get("brandKey"), "").trim().toLowerCase(Locale.ROOT);
            // The name the brand page knows it by (its cards), else the store's own.
            if (!cardScores.isEmpty() && !cardNames.containsKey(key)) continue;
            String name = cardNames.getOrDefault(key, Objects.toString(store.get("brand"), key));
            if (name.isBlank() || !(store.get("items") instanceof List<?> items)) continue;
            // Pieces that say nothing follow what the whole store says (Littlebox marks women's pieces and never men's).
            String storeFit = storeFit(store.get("statedAudience"));
            int b = brandList.size();
            brandList.add(name);
            scoreList.add(cardScores.getOrDefault(key, 0.0));
            for (Object o : items) {
                if (!(o instanceof Document d) || Boolean.FALSE.equals(d.get("a"))) continue;
                String title = d.getString("t"), image = d.getString("i"), url = d.getString("u");
                if (title == null || image == null || url == null || KIDS.matcher(title).find()) continue;
                // Also found by its store type, TrendXee subcategory and brand name ("snitch shirt", "bonkers hoodie").
                List<String> all = orderedWords(title);
                int titleCount = all.size();
                for (String w : orderedWords(Objects.toString(d.get("y"), "") + " " + Objects.toString(d.get("s"), "") + " " + name)) {
                    if (!all.contains(w)) all.add(w);
                }
                String[] pieceWords = new String[all.size()];
                for (int i = 0; i < pieceWords.length; i++) {
                    pieceWords[i] = shared.computeIfAbsent(all.get(i), w -> w);
                    vocabulary.merge(pieceWords[i], 1, Integer::sum);
                }
                String audience = Objects.toString(d.get("g"), "").trim().toUpperCase(Locale.ROOT);
                if (audience.isEmpty()) audience = storeFit;
                Object subcategory = d.get("s") instanceof String sub ? shared.computeIfAbsent(sub, w -> w) : d.get("s");
                Object category = d.get("k") instanceof String cat ? shared.computeIfAbsent(cat, w -> w) : d.get("k");
                list.add(new Piece(b, pieceWords, titleCount, title, image, url, d.get("p"), d.get("c"), shared.computeIfAbsent(audience, w -> w),
                        category, subcategory));
            }
        }
        scores = scoreList;
        brands = brandList;
        ((ArrayList<Piece>) list).trimToSize();
        pieces = list;
        words = Map.copyOf(vocabulary);
        log.info("[CATALOG-SEARCH] Indexed {} pieces from {} stores", list.size(), brandList.size());
    }

    /** MEN or WOMEN when a store marks pieces for only that side, else "" (both, or neither). */
    static String storeFit(Object stated) {
        if (!(stated instanceof Document d)) return "";
        int men = d.get("MEN") instanceof Number n ? n.intValue() : 0;
        int women = d.get("WOMEN") instanceof Number n ? n.intValue() : 0;
        return men > 0 && women == 0 ? "MEN" : women > 0 && men == 0 ? "WOMEN" : "";
    }

    /** Several words that name one thing, written as one word on both sides of a search. */
    private static final List<String[]> PHRASES = List.of(
            new String[]{"\\bt shirt", "tshirt"}, new String[]{"\\btee shirt", "tshirt"},
            new String[]{"\\bformula (?:1|one)\\b", "f1"}, new String[]{"\\bred bull\\b", "redbull"},
            new String[]{"\\bman(?:chester)? (?:utd|united)\\b", "manutd"}, new String[]{"\\breal madrid\\b", "realmadrid"},
            new String[]{"\\bgrand theft auto\\b", "gta"}, new String[]{"\\bspider man\\b", "spiderman"},
            new String[]{"\\bover sized?\\b", "oversized"}, new String[]{"\\btrack pants?\\b", "trackpant"},
            new String[]{"\\bsweat pants?\\b", "sweatpant"}, new String[]{"\\bsweat shirts?\\b", "sweatshirt"},
            new String[]{"\\bpit lane\\b", "pitlane"}, new String[]{"\\bco ords?\\b", "coord"});

    /** Words racing pieces carry: "SF" means Scuderia Ferrari next to them, Special Forces elsewhere. */
    private static final Set<String> RACING = Set.of("racing", "race", "pit", "pitlane", "paddock", "monaco", "track",
            "scuderia", "f1", "formula", "prix", "motorsport", "tifosi", "heritage", "rosso", "maranello", "grid",
            "podium", "crema", "motor");

    /** Another word a piece may use for a searched word; with a context, only on pieces that also carry one of it. */
    record Alias(String word, Set<String> context) {}

    /** Other words for a searched word: the same garment, a nickname, a team or marque's short form. */
    static final Map<String, List<Alias>> ALIASES = aliases(Map.ofEntries(
            Map.entry("tee", "tshirt"), Map.entry("tshirt", "tee"), Map.entry("pant", "trouser"), Map.entry("trouser", "pant"),
            Map.entry("sneaker", "shoe"), Map.entry("shoe", "sneaker"), Map.entry("hoodie", "hoody hooded"),
            Map.entry("hoody", "hoodie"), Map.entry("jogger", "sweatpant trackpant"), Map.entry("sweatpant", "jogger"),
            Map.entry("trackpant", "jogger"), Map.entry("jean", "denim"), Map.entry("denim", "jean"),
            Map.entry("grey", "gray"), Map.entry("gray", "grey"), Map.entry("oversized", "oversize"),
            Map.entry("oversize", "oversized"), Map.entry("baggy", "loose"), Map.entry("loose", "baggy"),
            Map.entry("shade", "sunglass eyewear"), Map.entry("sunglass", "shade eyewear"), Map.entry("spec", "eyewear sunglass"),
            Map.entry("goggle", "sunglass eyewear"), Map.entry("cap", "hat snapback"), Map.entry("hat", "cap"),
            Map.entry("jort", "short"), Map.entry("sweater", "knit pullover jumper"),
            Map.entry("pullover", "sweater"), Map.entry("jumper", "sweater"), Map.entry("knit", "sweater knitted"),
            Map.entry("lambo", "lamborghini"), Map.entry("lamborghini", "lambo"),
            // Not "merc": stores use it for mercerised cotton.
            Map.entry("mercedes", "amg benz"), Map.entry("amg", "mercedes"), Map.entry("barca", "barcelona fcb"),
            Map.entry("barcelona", "barca fcb"), Map.entry("juve", "juventus"), Map.entry("juventus", "juve"),
            Map.entry("spidey", "spiderman"), Map.entry("spiderman", "spidey"), Map.entry("f1", "racing"),
            Map.entry("ferrari", "scuderia maranello sf:racing rosso:racing prancing:racing")));

    private static Map<String, List<Alias>> aliases(Map<String, String> table) {
        Map<String, List<Alias>> out = new HashMap<>();
        table.forEach((word, others) -> {
            List<Alias> list = new ArrayList<>();
            for (String other : others.split(" ")) {
                String[] parts = other.split(":");
                list.add(new Alias(parts[0], parts.length > 1 && parts[1].equals("racing") ? RACING : Set.of()));
            }
            out.put(word, List.copyOf(list));
        });
        return Map.copyOf(out);
    }

    /** Lower case, no punctuation, phrases joined ("t shirt" as "tshirt"), plurals folded: the same rules as store categories. */
    static Set<String> words(String text) {
        return new HashSet<>(orderedWords(text));
    }

    static List<String> orderedWords(String text) {
        String k = text.toLowerCase(Locale.ROOT).replace("'", "").replace("’", "").replace("&", " ");
        k = k.replaceAll("[^\\p{L}\\p{N}]+", " ").trim();
        for (String[] phrase : PHRASES) k = k.replaceAll(phrase[0], phrase[1]);
        List<String> out = new ArrayList<>();
        for (String w : k.split(" ")) {
            if (w.isEmpty()) continue;
            if (w.length() > 3 && w.endsWith("s") && !w.endsWith("ss")) w = w.substring(0, w.length() - 1);
            if (!out.contains(w)) out.add(w);
        }
        return out;
    }

    private static final Set<String> FILLER = Set.of("a", "an", "and", "for", "in", "of", "the", "with", "on", "to", "by", "my");
    private static final Map<String, String> FIT_WORDS = Map.ofEntries(Map.entry("men", "MEN"), Map.entry("man", "MEN"),
            Map.entry("guy", "MEN"), Map.entry("boy", "MEN"), Map.entry("male", "MEN"), Map.entry("him", "MEN"),
            Map.entry("women", "WOMEN"), Map.entry("woman", "WOMEN"), Map.entry("girl", "WOMEN"), Map.entry("ladie", "WOMEN"),
            Map.entry("lady", "WOMEN"), Map.entry("female", "WOMEN"), Map.entry("her", "WOMEN"), Map.entry("unisex", "UNISEX"));

    /** One way a piece can answer a searched word, and how sure that is (1 = the word itself). */
    record Option(String word, double weight, Set<String> context) {}

    /** Fewer pieces than this carrying a word (or its aliases) and near spellings are tried too: a store's "Hoddie". */
    static final int RARE = 5;

    /**
     * The ways a searched word can be met: itself and its aliases; and when those are rare or in no store, the words
     * it could be a typo of ("hoddie", "ferari") or the start of ("jack").
     */
    static List<Option> options(String word, Map<String, Integer> vocabulary) {
        List<Option> out = new ArrayList<>();
        out.add(new Option(word, 1.0, Set.of()));
        for (Alias alias : ALIASES.getOrDefault(word, List.of())) out.add(new Option(alias.word(), 0.9, alias.context()));
        int found = out.stream().mapToInt(o -> vocabulary.getOrDefault(o.word(), 0)).sum();
        if (found >= RARE) return out;
        int typos = SearchText.allowedTypos(word);
        if (typos > 0) {
            // A misspelt nickname ("ferari") still reaches what stores call it ("SF", "Scuderia").
            for (Map.Entry<String, List<Alias>> known : ALIASES.entrySet()) {
                if (known.getKey().equals(word) || SearchText.distance(word, known.getKey(), typos) > typos) continue;
                out.add(new Option(known.getKey(), 0.7, Set.of()));
                for (Alias alias : known.getValue()) out.add(new Option(alias.word(), 0.65, alias.context()));
            }
        }
        for (String v : vocabulary.keySet()) {
            if (v.equals(word)) continue;
            if (word.length() >= 3 && found == 0 && v.startsWith(word) && v.length() <= word.length() + 6) out.add(new Option(v, 0.75, Set.of()));
            else if (typos > 0 && SearchText.distance(word, v, typos) <= typos) out.add(new Option(v, 0.7, Set.of()));
        }
        return out;
    }

    /** How well a piece answers one searched word: 0 when it doesn't; a word in its title counts more than in its type. */
    private static double answer(Piece p, List<Option> options) {
        double best = 0;
        for (Option o : options) {
            if (!p.has(o.word())) continue;
            if (!o.context().isEmpty() && o.context().stream().noneMatch(p::has)) continue;
            best = Math.max(best, p.inTitle(o.word()) ? o.weight() : o.weight() * 0.8);
        }
        return best;
    }

    /** A piece shows for an audience when it is cut for it or for everyone (untagged pieces count as unisex). */
    static boolean fits(String pieceAudience, String audience) {
        if (audience == null || audience.isEmpty() || "ALL".equals(audience)) return true;
        if ("UNISEX".equals(audience)) return !"MEN".equals(pieceAudience) && !"WOMEN".equals(pieceAudience);
        return !("MEN".equals(audience) ? "WOMEN" : "MEN").equals(pieceAudience);
    }

    /** The first {@code limit} brands for every audience, highest hype first. */
    public Map<String, Object> search(String query, int limit, int perBrand) {
        return search(query, "ALL", 0, limit, perBrand, null);
    }

    public Map<String, Object> search(String query, String audience, int offset, int limit, int perBrand) {
        return search(query, audience, offset, limit, perBrand, null);
    }

    private record Hit(Piece piece, double score) {}

    /**
     * Up to 0.2 more for a piece whose title is about the search: its words in the searched order ("black baggy
     * jeans" over "Baggy Black-Wash Jeans") and few other words ("Black Baggy Jeans" over a long product name).
     */
    static double closeness(Piece p, List<String> q) {
        if (q.isEmpty() || p.titleCount() == 0) return 0;
        int inTitle = 0, run = 0, longest = 0;
        for (int i = 0; i < p.titleCount(); i++) {
            String w = p.words()[i];
            if (q.contains(w)) inTitle++;
            run = run < q.size() && w.equals(q.get(run)) ? run + 1 : w.equals(q.get(0)) ? 1 : 0;
            longest = Math.max(longest, run);
        }
        double phrase = q.size() > 1 && longest == q.size() ? 0.1 : 0;
        return phrase + 0.1 * inTitle / p.titleCount();
    }

    /**
     * Brands with pieces matching every word of the query (by the word itself, an alias, or a near spelling), the
     * best-matching brands first and then by hype score, each with its matching pieces best first. When nothing
     * matches every word, pieces matching all but one show instead ("relaxed"). {@code brand} keeps one brand only;
     * {@code offset} pages through the brands.
     */
    public Map<String, Object> search(String query, String audience, int offset, int limit, int perBrand, String brand) {
        List<String> q = new ArrayList<>(orderedWords(query));
        // "for", "with"... say nothing about a piece; "men", "women" choose the fit instead of a word to find.
        if (q.stream().anyMatch(w -> !FILLER.contains(w) && !FIT_WORDS.containsKey(w))) {
            for (String w : List.copyOf(q)) {
                if (FIT_WORDS.containsKey(w) && (audience == null || "ALL".equals(audience))) audience = FIT_WORDS.get(w);
                if (FILLER.contains(w) || FIT_WORDS.containsKey(w)) q.remove(w);
            }
        }
        List<Piece> all = pieces;
        List<String> names = brands;
        List<Double> hype = scores;
        Map<String, Integer> vocabulary = words;
        List<List<Option>> wanted = q.stream().map(w -> options(w, vocabulary)).toList();
        String onlyBrand = brand == null || brand.isBlank() ? null : brand.trim().toLowerCase(Locale.ROOT);

        List<Hit> exact = new ArrayList<>(), near = new ArrayList<>();
        if (!q.isEmpty()) {
            for (Piece p : all) {
                if (!fits(p.audience(), audience)) continue;
                if (onlyBrand != null && !names.get(p.brand()).toLowerCase(Locale.ROOT).equals(onlyBrand)) continue;
                double score = 0;
                int missed = 0;
                for (List<Option> options : wanted) {
                    double a = answer(p, options);
                    if (a == 0 && ++missed > 1) break;
                    score += a;
                }
                if (missed == 0) exact.add(new Hit(p, score / q.size() + closeness(p, q)));
                else if (missed == 1 && q.size() >= 2) near.add(new Hit(p, score / q.size() + closeness(p, q)));
            }
        }
        boolean relaxed = exact.isEmpty() && !near.isEmpty();
        List<Hit> hits = relaxed ? near : exact;

        // One store saved under two keys counts as one brand.
        Map<String, List<Hit>> byBrand = new LinkedHashMap<>();
        Map<String, String> display = new HashMap<>();
        Map<String, Double> score = new HashMap<>();
        for (Hit h : hits) {
            String name = names.get(h.piece().brand());
            String key = name.toLowerCase(Locale.ROOT);
            display.putIfAbsent(key, name);
            score.merge(key, h.piece().brand() < hype.size() ? hype.get(h.piece().brand()) : 0.0, Math::max);
            byBrand.computeIfAbsent(key, k -> new ArrayList<>()).add(h);
        }
        // The brands whose pieces are most like the search come first: the mean of each brand's three closest pieces
        // (a brand with one close piece ranks below one with several). Hype only breaks ties.
        Map<String, Double> relevance = new HashMap<>();
        byBrand.forEach((key, list) -> relevance.put(key,
                Math.round(list.stream().mapToDouble(Hit::score).boxed().sorted(Comparator.reverseOrder()).limit(3)
                        .mapToDouble(Double::doubleValue).sum() / 3 * 100) / 100.0));
        List<String> ranked = new ArrayList<>(byBrand.keySet());
        ranked.sort(Comparator.comparingDouble((String k) -> -relevance.get(k))
                .thenComparingDouble(k -> -score.getOrDefault(k, 0.0))
                .thenComparingInt(k -> -byBrand.get(k).size())
                .thenComparing(k -> k));
        List<Map<String, Object>> rows = new ArrayList<>();
        int from = Math.min(Math.max(0, offset), ranked.size());
        for (String key : ranked.subList(from, Math.min(from + limit, ranked.size()))) {
            List<Hit> matched = new ArrayList<>(byBrand.get(key));
            matched.sort(Comparator.comparingDouble((Hit h) -> -h.score()));
            Map<String, Object> row = new LinkedHashMap<>();
            row.put("brand", display.get(key));
            row.put("score", score.get(key));
            row.put("count", matched.size());
            List<Map<String, Object>> shown = new ArrayList<>();
            for (Hit h : matched) {
                if (shown.size() >= perBrand) break;
                Piece p = h.piece();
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
        result.put("relaxed", relaxed);
        result.put("audience", audience == null ? "ALL" : audience);
        result.put("totalPieces", hits.size());
        result.put("totalBrands", byBrand.size());
        result.put("offset", from);
        result.put("brands", rows);
        return result;
    }
}
