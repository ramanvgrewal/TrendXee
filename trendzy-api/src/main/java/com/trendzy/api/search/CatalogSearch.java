package com.trendzy.api.search;

import com.trendzy.api.controller.StoreTypes;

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
import java.util.function.Predicate;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Stream;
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
     * type, retailer collections, brand name); every word is one shared copy. Kept compact: the API's heap is small and holds
     * ~40,000 of these, twice while the index reloads (sets per piece ran it out of memory on 3 Dec 2026).
     */
    record Piece(int brand, String[] words, int titleCount, String title, String imageUrl, String shopUrl,
                 Object price, Object currency, String audience, Object category, List<String> retailerGroups) {
        boolean has(String word) {
            for (String w : words) if (w.equals(word)) return true;
            return false;
        }

        boolean inTitle(String word) {
            for (int i = 0; i < titleCount; i++) if (words[i].equals(word)) return true;
            return false;
        }
    }

    /**
     * Everything a search reads, swapped in whole when the index reloads, so one search never mixes two catalogues.
     * {@code scores}: each brand's hype score (its best card's trend score), by position in {@code brands}.
     * {@code words}: every word in the index and how many pieces carry it, for typo and half-typed matching.
     */
    private record Snapshot(List<Piece> pieces, List<String> brands, List<Double> scores, Map<String, Integer> words) {}
    private static final Snapshot EMPTY_SNAPSHOT = new Snapshot(List.of(), List.of(), List.of(), Map.of());

    private final ReactiveMongoTemplate mongo;
    private volatile Snapshot snapshot = EMPTY_SNAPSHOT;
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
                .append("y", "$$this.productType").append("i", "$$this.imageUrl")
                .append("retailerCollection", "$$this.retailerCollection")
                .append("retailerCollectionUrl", "$$this.retailerCollectionUrl")
                .append("retailerCollections", "$$this.retailerCollections")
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
        Map<String, Integer> vocabulary = new HashMap<>();
        Map<String, String> shared = new HashMap<>();
        Map<List<String>, List<String>> sharedGroups = new HashMap<>();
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
                String type = d.get("y") instanceof String value ? value : null;
                String lane = Objects.toString(d.get("k"), "");
                List<String> groups = sharedGroups.computeIfAbsent(StoreTypes.retailerGroups(d, type, lane),
                        labels -> labels.stream().map(label -> shared.computeIfAbsent(label, w -> w)).toList());
                // Also found by its store type, retailer collections and brand name ("snitch shirt", "bonkers hoodie").
                List<String> all = orderedWords(title);
                int titleCount = all.size();
                for (String w : orderedWords(Objects.toString(type, "") + " " + String.join(" ", groups) + " " + name)) {
                    if (!all.contains(w)) all.add(w);
                }
                String[] pieceWords = new String[all.size()];
                for (int i = 0; i < pieceWords.length; i++) {
                    pieceWords[i] = shared.computeIfAbsent(all.get(i), w -> w);
                    vocabulary.merge(pieceWords[i], 1, Integer::sum);
                }
                String audience = Objects.toString(d.get("g"), "").trim().toUpperCase(Locale.ROOT);
                if (audience.isEmpty()) audience = "UNKNOWN";
                Object category = d.get("k") instanceof String cat ? shared.computeIfAbsent(cat, w -> w) : d.get("k");
                list.add(new Piece(b, pieceWords, titleCount, title, image, url, d.get("p"), d.get("c"), shared.computeIfAbsent(audience, w -> w),
                        category, groups));
            }
        }
        ((ArrayList<Piece>) list).trimToSize();
        snapshot = new Snapshot(list, brandList, scoreList, Map.copyOf(vocabulary));
        log.info("[CATALOG-SEARCH] Indexed {} pieces from {} stores", list.size(), brandList.size());
    }

    boolean hasLoaded() {
        return snapshot != EMPTY_SNAPSHOT;
    }

    /** Labels for the curated search index. Build keys only for the selected pieces, once per refresh. */
    Map<String, List<String>> retailerGroups(Set<String> productKeys) {
        Map<String, List<String>> groups = new HashMap<>();
        for (Piece piece : snapshot.pieces()) {
            if (piece.retailerGroups().isEmpty()) continue;
            String key = StoreTypes.productKey(piece.shopUrl());
            if (productKeys.contains(key)) groups.putIfAbsent(key, piece.retailerGroups());
        }
        return groups;
    }

    /** Several words that name one thing, written as one word on both sides of a search. */
    private record Phrase(Pattern words, String joined) {}

    private static final List<Phrase> PHRASES = Stream.of(
            new String[]{"\\bt shirt", "tshirt"}, new String[]{"\\btee shirt", "tshirt"},
            new String[]{"\\bformula (?:1|one)\\b", "f1"}, new String[]{"\\bred bull\\b", "redbull"},
            new String[]{"\\bman(?:chester)? (?:utd|united)\\b", "manutd"}, new String[]{"\\breal madrid\\b", "realmadrid"},
            new String[]{"\\bgrand theft auto\\b", "gta"}, new String[]{"\\bspider man\\b", "spiderman"},
            new String[]{"\\bover sized?\\b", "oversized"}, new String[]{"\\btrack pants?\\b", "trackpant"},
            new String[]{"\\bsweat pants?\\b", "sweatpant"}, new String[]{"\\bsweat shirts?\\b", "sweatshirt"},
            new String[]{"\\bpit lane\\b", "pitlane"}, new String[]{"\\bco ords?\\b", "coord"},
            // Names inside a theme (see CONCEPTS); joined, "man"/"woman" in them no longer choose a fit.
            new String[]{"\\bcaptain america\\b", "captainamerica"}, new String[]{"\\bman of steel\\b", "manofsteel"},
            new String[]{"\\bwonder woman\\b", "wonderwoman"}, new String[]{"\\biron man\\b", "ironman"},
            new String[]{"\\bspider verse\\b", "spiderverse"}, new String[]{"\\bdemon slayer\\b", "demonslayer"},
            new String[]{"\\bdragon ball\\b", "dragonball"}, new String[]{"\\bchainsaw man\\b", "chainsawman"},
            new String[]{"\\bsolo leveling\\b", "sololeveling"}, new String[]{"\\bone piece\\b", "onepiece"},
            new String[]{"\\bac dc\\b", "acdc"}, new String[]{"\\biron maiden\\b", "ironmaiden"},
            new String[]{"\\bpink floyd\\b", "pinkfloyd"}, new String[]{"\\bhip hop\\b", "hiphop"},
            new String[]{"\\bhot wheels?\\b", "hotwheel"},
            // Hindi titles ("स्पाइडर-मैन Retro Comic Tee"). \b only sees ASCII letters, so these are bounded by spaces.
            new String[]{"(?<![^ ])स्पाइडर मैन(?![^ ])", "spiderman"}, new String[]{"(?<![^ ])कैप्टन अमेरिका(?![^ ])", "captainamerica"})
            .map(p -> new Phrase(Pattern.compile(p[0]), p[1])).toList();

    /** Words racing pieces carry: "SF" means Scuderia Ferrari next to them, Special Forces elsewhere. */
    private static final Set<String> RACING = Set.of("racing", "race", "pit", "pitlane", "paddock", "monaco", "track",
            "scuderia", "f1", "formula", "prix", "motorsport", "tifosi", "heritage", "rosso", "maranello", "grid",
            "podium", "crema", "motor");

    /**
     * Another word a piece may use for a searched word; with a context, only on pieces that also carry one of it; never
     * on pieces carrying a word in {@code unless} ("bleach" is anime, not on a bleach-dyed tee).
     */
    record Alias(String word, Set<String> context, Set<String> unless) {
        Alias(String word, Set<String> context) {
            this(word, context, Set.of());
        }
    }

    /** Other words for a searched word: the same garment, a nickname, a team or marque's short form. */
    private static final Map<String, String> ALIAS_TABLE = Map.ofEntries(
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
            Map.entry("thor", "थॉर"), Map.entry("थॉर", "thor"),
            Map.entry("ferrari", "scuderia maranello sf:racing rosso:racing prancing:racing"));
    static final Map<String, List<Alias>> ALIASES = aliases(ALIAS_TABLE);

    /** Words are folded as searches and titles are ("mercedes" is searched as "mercede", "juventus" as "juventu"). */
    private static Map<String, List<Alias>> aliases(Map<String, String> table) {
        Map<String, List<Alias>> out = new HashMap<>();
        table.forEach((word, others) -> {
            List<Alias> list = new ArrayList<>();
            for (String other : others.split(" ")) {
                String[] parts = other.split(":");
                list.add(new Alias(folded(parts[0]), parts.length > 1 && parts[1].equals("racing") ? RACING : Set.of()));
            }
            out.put(folded(word), List.copyOf(list));
        });
        return Map.copyOf(out);
    }

    /** Lower case, no punctuation, phrases joined ("t shirt" as "tshirt"), plurals folded: the same rules as store categories. */
    static Set<String> words(String text) {
        return new HashSet<>(orderedWords(text));
    }

    static List<String> orderedWords(String text) {
        List<String> out = new ArrayList<>();
        for (String w : normalized(text).split(" ")) {
            if (w.isEmpty()) continue;
            w = folded(w);
            if (!out.contains(w)) out.add(w);
        }
        return out;
    }

    /** Not part of a word. Letters keep their marks: "थॉर" is one word, not "थ" and "र". */
    private static final Pattern BETWEEN_WORDS = Pattern.compile("[^\\p{L}\\p{M}\\p{N}]+");

    private static String normalized(String text) {
        String k = spaced(text);
        for (Phrase phrase : PHRASES) k = phrase.words().matcher(k).replaceAll(phrase.joined());
        return k;
    }

    private static String spaced(String text) {
        String k = text.toLowerCase(Locale.ROOT).replace("'", "").replace("’", "").replace("&", " ");
        return BETWEEN_WORDS.matcher(k).replaceAll(" ").trim();
    }

    private static String folded(String w) {
        return w.length() > 3 && w.endsWith("s") && !w.endsWith("ss") ? w.substring(0, w.length() - 1) : w;
    }

    /** Each searched word as typed ("hoddies", "iron man"), by the word searched ("hoddie", "ironman"): what a search reports back. */
    static Map<String, String> typed(String text) {
        Map<String, String> out = new HashMap<>();
        String k = spaced(text);
        for (Phrase phrase : PHRASES) {
            Matcher m = phrase.words().matcher(k);
            while (m.find()) out.putIfAbsent(phrase.joined(), m.group());
            k = m.replaceAll(phrase.joined());
        }
        for (String w : k.split(" ")) if (!w.isEmpty()) out.putIfAbsent(folded(w), w);
        return out;
    }

    /** Words that don't narrow a search, English and Hinglish ("hoodie wali", "ladko ke liye"); never searched on their own. */
    private static final Set<String> STOP_WORDS = Set.of("a", "an", "and", "for", "in", "of", "the", "with", "on", "to", "by", "my",
            "online", "buy", "wali", "wala", "wale", "vala", "vali", "ke", "ki", "ka", "liye", "mein", "aur", "ko", "se", "hai");
    /** Clothes in general ("superhero clothing"): dropped too, but searched when nothing else is asked ("merch"). Plurals are folded: "clothe". */
    private static final Set<String> CLOTHES_WORDS = Set.of("clothing", "clothe", "cloth", "apparel", "merch", "outfit", "item", "stuff");
    private static final Map<String, String> FIT_WORDS = Map.ofEntries(Map.entry("men", "MEN"), Map.entry("man", "MEN"),
            Map.entry("guy", "MEN"), Map.entry("boy", "MEN"), Map.entry("male", "MEN"), Map.entry("him", "MEN"),
            Map.entry("gent", "MEN"), Map.entry("ladka", "MEN"), Map.entry("ladke", "MEN"), Map.entry("ladko", "MEN"),
            Map.entry("ladkon", "MEN"), Map.entry("mard", "MEN"),
            Map.entry("women", "WOMEN"), Map.entry("woman", "WOMEN"), Map.entry("girl", "WOMEN"), Map.entry("ladie", "WOMEN"),
            Map.entry("lady", "WOMEN"), Map.entry("female", "WOMEN"), Map.entry("her", "WOMEN"), Map.entry("ladki", "WOMEN"),
            Map.entry("ladkiyon", "WOMEN"), Map.entry("ladkiya", "WOMEN"), Map.entry("ladkiyan", "WOMEN"),
            Map.entry("aurat", "WOMEN"), Map.entry("mahila", "WOMEN"), Map.entry("unisex", "UNISEX"));

    /**
     * A theme searched by name ("superhero"): the words it goes by ({@code keys}) and the names of what is in it
     * ("batman"), every one checked against the store titles of Dec 2026. A name that mostly meant something else there
     * is left out ("venom", "skyline", "drift", "cosmic") or kept only away from its other sense ("bleach" not on a dyed tee).
     * Keys are only words that mean the theme and nothing else: not "band", "rock", "metal" (watch bands, metal frames),
     * "game", "god", "myth" or "biker" (biker shorts and jackets). {@code written}: a word whose folded form differs, as written.
     */
    record Concept(String name, Set<String> keys, List<Alias> words, Map<String, String> written) {}

    /** {@code names} are space-separated; "word!a,b" is never met on a piece that also carries "a" or "b". */
    private static Concept concept(String name, String keys, String names) {
        List<Alias> words = new ArrayList<>();
        Set<String> keySet = new HashSet<>();
        Map<String, String> written = new HashMap<>();
        for (String key : keys.split(" ")) {
            keySet.add(folded(key));
            words.add(new Alias(folded(key), Set.of()));
            if (!folded(key).equals(key)) written.put(folded(key), key);
        }
        for (String w : names.split(" ")) {
            String[] parts = w.split("!");
            Set<String> unless = new HashSet<>();
            if (parts.length > 1) for (String u : parts[1].split(",")) unless.add(folded(u));
            words.add(new Alias(folded(parts[0]), Set.of(), Set.copyOf(unless)));
            if (!folded(parts[0]).equals(parts[0])) written.put(folded(parts[0]), parts[0]);
        }
        return new Concept(name, Set.copyOf(keySet), List.copyOf(words), Map.copyOf(written));
    }

    static final List<Concept> CONCEPTS = List.of(
            concept("superhero", "superhero superheroes", "spiderman spidey spiderverse deadpool wolverine hulk thor थॉर loki asgard "
                    + "asgardian avenger wakanda catwoman nightwing joker gotham shazam superman batman marvel ironman captainamerica "
                    + "manofsteel wonderwoman punisher!sneaker,shoe"),
            concept("anime", "anime", "naruto goku vegeta luffy zoro gojo sukuna itachi sasuke kakashi tanjiro nezuko zenitsu "
                    + "demonslayer jujutsu kaisen dragonball eren levi!strauss,jean,denim pokemon pikachu totoro ghibli berserk "
                    + "chainsawman denji makima saitama deku rukia ichigo sololeveling manga otaku akatsuki uchiha hokage "
                    + "onepiece!swimsuit,swimwear,bikini,monokini,dress,bodysuit bleach!dye,dyed,tie,jean,denim,wash,washed"),
            concept("cricket", "cricket", "ipl csk rcb kkr kohli virat dhoni msd rohit sachin thala"),
            concept("football", "football soccer", "messi ronaldo cr7 neymar mbappe barcelona barca realmadrid manutd liverpool "
                    + "arsenal chelsea!boot juventus psg"),
            concept("car", "car", "supercar jdm supra porsche 911!emergency gt3 gtr nissan bmw lamborghini lambo ferrari mclaren "
                    + "hotwheel racing motorsport f1"),
            concept("bike", "bike motorcycle", "superbike ducati enfield ktm yamaha kawasaki"),
            concept("music", "music", "metallica nirvana acdc beatle ramone slipknot ironmaiden pinkfloyd tupac "
                    + "eminem kanye weeknd drake hiphop rapper concert aujla diljit sidhu moosewala cobain"),
            concept("gaming", "gaming gamer", "gta playstation xbox nintendo zelda minecraft fortnite valorant pubg bgmi"),
            concept("cartoon", "cartoon", "snoopy garfield mickey simpson spongebob popeye scooby looney jerry"),
            concept("mythology", "mythology spiritual devotional", "shiva mahadev krishna hanuman ganesh ganesha ganpati "
                    + "kali durga buddha trishul zeus odin om karna rudra kalki bhairav ramayan mahabharat अर्जुन कर्ण इंद्र "
                    + "अभिमन्यु महाबली"),
            concept("space", "space", "astronaut nasa planet saturn rocket"));

    /** Themes by the words they go by ("superhero", "anime"). */
    static final Map<String, Concept> CONCEPT_KEYS = byWord(true);
    /** Themes by the names inside them ("batman" in superhero). */
    static final Map<String, Concept> CONCEPT_NAMES = byWord(false);

    private static Map<String, Concept> byWord(boolean keys) {
        Map<String, Concept> out = new HashMap<>();
        for (Concept c : CONCEPTS) {
            for (Alias w : c.words()) if (c.keys().contains(w.word()) == keys) out.put(w.word(), c);
        }
        return Map.copyOf(out);
    }

    /** Alias and theme words as written, by their folded form ("mercede" is "mercedes"): what a correction names. */
    private static final Map<String, String> WRITTEN = written();

    private static Map<String, String> written() {
        Map<String, String> out = new HashMap<>();
        for (String w : ALIAS_TABLE.keySet()) if (!folded(w).equals(w)) out.put(folded(w), w);
        for (Concept c : CONCEPTS) out.putAll(c.written());
        return Map.copyOf(out);
    }

    /** How a piece answered a searched word: the word itself, another name for it, its theme, a stand-in, a near spelling. */
    enum Route { WORD, ALIAS, CONCEPT, FALLBACK, NEAR }

    /**
     * One way a piece can answer a searched word, and how sure that is (1 = the word itself); with a context, only on
     * pieces that also carry one of it; never on pieces carrying a word in {@code unless}. {@code shown} is the word a
     * correction names (NEAR) or the theme a stand-in comes from (FALLBACK). {@code titleOnly}: met only in a piece's
     * title, never by its brand name, store type or subcategory (brand "GOKU", subcategory {@code "Racing & Biker Jackets"}
     * are not themes): every theme and stand-in name.
     */
    record Option(String word, double weight, Set<String> context, Set<String> unless, Route route, String shown, boolean titleOnly) {
        Option(String word, double weight, Route route) {
            this(word, weight, Set.of(), Set.of(), route, word, false);
        }

        Option(String word, double weight, Set<String> context, Set<String> unless, Route route, String shown) {
            this(word, weight, context, unless, route, shown, route == Route.CONCEPT || route == Route.FALLBACK);
        }

        boolean fits(Piece p) {
            boolean near = context.isEmpty();
            for (String c : context) {
                if (p.has(c)) { near = true; break; }
            }
            if (!near) return false;
            for (String u : unless) if (p.has(u)) return false;
            return true;
        }
    }

    /** Fewer pieces than this carrying a word (or its aliases) and near spellings are tried too: a store's "Hoddie". */
    static final int RARE = 5;

    /**
     * The ways a searched word can be met: itself and its aliases; a theme ("superhero") also by the names inside it
     * ("Deadpool"); a name no piece carries ("superman") by others of its theme instead, never by a near spelling
     * ("supercar"); and any other word that is rare or in no store, by the words it could be a typo of ("hoddie",
     * "ferari") or the start of ("jack").
     */
    static List<Option> options(String word, Map<String, Integer> vocabulary) {
        List<Option> out = new ArrayList<>();
        out.add(new Option(word, 1.0, Route.WORD));
        for (Alias alias : ALIASES.getOrDefault(word, List.of())) {
            out.add(new Option(alias.word(), 0.9, alias.context(), alias.unless(), Route.ALIAS, alias.word()));
        }
        Concept theme = CONCEPT_KEYS.get(word);
        if (theme != null) {
            for (Alias w : theme.words()) {
                if (!w.word().equals(word)) out.add(new Option(w.word(), 0.6, w.context(), w.unless(), Route.CONCEPT, theme.name()));
            }
            return out;
        }
        int found = 0;
        for (Option o : out) found += vocabulary.getOrDefault(o.word(), 0);
        Concept home = CONCEPT_NAMES.get(word);
        if (home != null) {
            if (found > 0) return out;
            for (Alias w : home.words()) {
                if (!w.word().equals(word)) out.add(new Option(w.word(), 0.5, w.context(), w.unless(), Route.FALLBACK, home.name()));
            }
            return out;
        }
        if (found >= RARE) return out;
        int typos = SearchText.allowedTypos(word);
        if (typos > 0) {
            // A misspelt nickname ("ferari") still reaches what stores call it ("SF", "Scuderia").
            for (Map.Entry<String, List<Alias>> known : ALIASES.entrySet()) {
                if (known.getKey().equals(word) || SearchText.distance(word, known.getKey(), typos) > typos) continue;
                out.add(new Option(known.getKey(), 0.7, Route.NEAR));
                for (Alias alias : known.getValue()) {
                    out.add(new Option(alias.word(), 0.65, alias.context(), alias.unless(), Route.NEAR, known.getKey()));
                }
            }
            // And a misspelt theme its names ("supperhero"); short theme words are left alone ("spade" is not "space").
            for (Map.Entry<String, Concept> key : CONCEPT_KEYS.entrySet()) {
                if (key.getKey().length() < 6 || SearchText.distance(word, key.getKey(), typos) > typos) continue;
                for (Alias w : key.getValue().words()) {
                    boolean itself = w.word().equals(key.getKey());
                    out.add(new Option(w.word(), itself ? 0.7 : 0.55, w.context(), w.unless(), Route.NEAR, key.getKey(), !itself));
                }
            }
        }
        for (String v : vocabulary.keySet()) {
            if (v.equals(word)) continue;
            if (word.length() >= 3 && found == 0 && v.startsWith(word) && v.length() <= word.length() + 6) out.add(new Option(v, 0.75, Route.NEAR));
            else if (typos > 0 && SearchText.distance(word, v, typos) <= typos) out.add(new Option(v, 0.7, Route.NEAR));
        }
        return out;
    }

    /** One searched word and its options by the piece word that meets them, so a piece is read once per searched word. */
    record Term(String word, Map<String, List<Option>> byWord, boolean guessed) {
        static Term of(String word, Map<String, Integer> vocabulary) {
            Map<String, List<Option>> byWord = new HashMap<>();
            boolean guessed = false;
            for (Option o : options(word, vocabulary)) {
                byWord.computeIfAbsent(o.word(), w -> new ArrayList<>(1)).add(o);
                guessed |= o.route() == Route.NEAR || o.route() == Route.FALLBACK;
            }
            return new Term(word, byWord, guessed);
        }
    }

    /** How well a piece answers one searched word: 0 when it doesn't; a word in its title counts more than in its type. */
    private static double answer(Piece p, Term term) {
        double best = 0;
        String[] w = p.words();
        for (int i = 0; i < w.length; i++) {
            List<Option> met = term.byWord().get(w[i]);
            if (met == null) continue;
            boolean inTitle = i < p.titleCount();
            for (Option o : met) {
                if ((inTitle || !o.titleOnly()) && o.fits(p)) best = Math.max(best, inTitle ? o.weight() : o.weight() * 0.8);
            }
        }
        return best;
    }

    /** The option that gave a piece its {@link #answer} for a searched word, or null. */
    private static Option answeredBy(Piece p, Term term) {
        Option best = null;
        double top = 0;
        String[] w = p.words();
        for (int i = 0; i < w.length; i++) {
            List<Option> met = term.byWord().get(w[i]);
            if (met == null) continue;
            boolean inTitle = i < p.titleCount();
            for (Option o : met) {
                if (!inTitle && o.titleOnly()) continue;
                double weight = inTitle ? o.weight() : o.weight() * 0.8;
                if (weight > top && o.fits(p)) { top = weight; best = o; }
            }
        }
        return best;
    }

    /** A label people search for by name that TrendXee doesn't list yet, and the search run for pieces like its own. */
    record Label(String name, String similar, List<Set<String>> askedAs, Set<String> words) {}

    /** Said around a label's name ("souled store", "bewakoof official"), and dropped with it. */
    private static final Set<String> STORE_WORDS = Set.of("store", "shop", "official", "brand", "website", "site");

    private static Label label(String name, String similar, String askedAs) {
        List<Set<String>> ways = new ArrayList<>();
        Set<String> words = new HashSet<>(STORE_WORDS);
        for (String way : askedAs.split("\\|")) {
            ways.add(Set.of(way.split(" ")));
            words.addAll(ways.get(ways.size() - 1));
        }
        return new Label(name, similar, List.copyOf(ways), Set.copyOf(words));
    }

    /** Only the label's own words call it up: "store" or "house" alone never do. Joined spellings too ("thesouledstore"). */
    static final List<Label> NOT_CARRIED = List.of(
            label("The Souled Store", "graphic tshirt", "souled|tss store|souledstore|thesouledstore"),
            label("Bewakoof", "oversized tshirt", "bewakoof"),
            label("Redwolf", "graphic tshirt", "redwolf"),
            label("Nobero", "oversized tshirt", "nobero"),
            label("Rare Rabbit", "shirt", "rarerabbit|rare rabbit"),
            label("The Bear House", "shirt", "bearhouse|thebearhouse|bear house"),
            label("Almost Gods", "graphic tshirt", "almostgod|almost god"));

    private static final Pattern NOT_LETTER = Pattern.compile("[^\\p{L}\\p{N}]+");

    /** The label a search names that is not listed (once it is, its own pieces show as usual), or null. */
    static Label notCarried(List<String> words, List<String> listed) {
        for (Label label : NOT_CARRIED) {
            if (label.askedAs().stream().noneMatch(words::containsAll)) continue;
            String name = NOT_LETTER.matcher(label.name().toLowerCase(Locale.ROOT)).replaceAll("");
            for (String brand : listed) {
                String key = NOT_LETTER.matcher(brand.toLowerCase(Locale.ROOT)).replaceAll("");
                if (key.equals(name) || ("the" + key).equals(name) || key.equals("the" + name)) return null;
            }
            return label;
        }
        return null;
    }

    static boolean fits(String pieceAudience, String audience) {
        return audience == null || audience.isEmpty() || "ALL".equals(audience)
                || audience.equals(pieceAudience) || "UNISEX".equals(pieceAudience);
    }

    static String requestedFit(List<String> words, String selected) {
        if (selected != null && !"ALL".equals(selected)) return selected;
        return words.stream().map(FIT_WORDS::get).filter(Objects::nonNull).findFirst().orElse("ALL");
    }

    /** The first {@code limit} brands for every audience, highest hype first. */
    public Map<String, Object> search(String query, int limit, int perBrand) {
        return search(query, "ALL", 0, limit, perBrand, null);
    }

    public Map<String, Object> search(String query, String audience, int offset, int limit, int perBrand) {
        return search(query, audience, offset, limit, perBrand, null);
    }

    /** A matching piece; a near match ({@code missed} >= 0) lacks that searched word. */
    private record Hit(Piece piece, double score, int missed) {}

    /** How much a brand's closest, second and third closest pieces count toward its place. */
    private static final double[] CLOSEST = {0.6, 0.25, 0.15};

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
     * A piece against every searched word, marking in {@code answered} each word it answers: an exact match
     * ({@code missed} -1), a near one lacking one word of two or more, or null when it lacks more.
     */
    private static Hit scored(Piece p, List<Term> terms, List<String> q, boolean[] answered) {
        double score = 0;
        int missed = -1;
        for (int i = 0; i < terms.size(); i++) {
            double a = answer(p, terms.get(i));
            if (a > 0) {
                answered[i] = true;
                score += a;
            } else if (missed >= 0 || terms.size() < 2) {
                return null;
            } else {
                missed = i;
            }
        }
        return new Hit(p, score / q.size() + closeness(p, q), missed);
    }

    /** Whether any piece at all, of any fit or brand, answers a searched word by any route: what "missing" denies. */
    private static boolean anyAnswers(List<Piece> all, Term term, Map<String, Integer> vocabulary) {
        // No piece carries a word that could meet it: nothing to read.
        if (term.byWord().keySet().stream().noneMatch(vocabulary::containsKey)) return false;
        for (Piece p : all) if (answer(p, term) > 0) return true;
        return false;
    }

    /** Not part of a word, at either end of a title's word ("(joggers)", "tee."). */
    private static final Pattern WORD_EDGES = Pattern.compile("^[^\\p{L}\\p{M}\\p{N}]+|[^\\p{L}\\p{M}\\p{N}]+$");
    private static final Pattern SPACES = Pattern.compile("\\s+");

    /** Only the letters, marks and digits of a text: "t-shirt" is "tshirt", "(joggers)" is "joggers". */
    private static String squeezed(String text) {
        StringBuilder out = new StringBuilder(text.length());
        text.codePoints().filter(c -> Character.isLetterOrDigit(c) || Character.getType(c) == Character.NON_SPACING_MARK
                        || Character.getType(c) == Character.COMBINING_SPACING_MARK || Character.getType(c) == Character.ENCLOSING_MARK)
                .forEach(out::appendCodePoint);
        return out.toString();
    }

    /**
     * How a title writes one of its words, in lower case: "t-shirt" (searched as "tshirt"), "joggers" ("jogger"),
     * "mercedes" ("mercede"), "spider man" ("spiderman"); null when the title doesn't have it.
     */
    static String spelling(String title, String word) {
        String lower = title.toLowerCase(Locale.ROOT);
        for (String token : SPACES.split(lower)) {
            String letters = squeezed(token);
            if (letters.equals(word) || folded(letters).equals(word)) return WORD_EDGES.matcher(token).replaceAll("");
        }
        // Written as several words ("spider man", "mercedes-amg"): read the title as a search would.
        return squeezed(lower).contains(word) ? typed(title).get(word) : null;
    }

    /** Titles read per corrected word, spread over every brand shown, to find how stores write it. */
    private static final int SPELLING_SAMPLES = 60;

    /**
     * Brands with pieces matching every word of the query (by the word itself, an alias, its theme's names, or a near
     * spelling), the best-matching brands first and then by hype score, each with its matching pieces best first. When
     * nothing matches every word, pieces lacking only the least-found word show instead ("relaxed"). The result says
     * which words were read as near spellings ("corrections"), which names were stood in for by their theme
     * ("fallbacks"), which words no piece on TrendXee answers at all ("missing"), and which label named in the query
     * isn't listed ("notCarried"). {@code brand} keeps one brand only, read exactly as in the full search (its "Show
     * all"); {@code offset} pages through the brands.
     */
    public Map<String, Object> search(String query, String audience, int offset, int limit, int perBrand, String brand) {
        List<String> asked = orderedWords(query);
        final String fit = requestedFit(asked, audience);
        boolean fitOnly = asked.stream().anyMatch(FIT_WORDS::containsKey);
        List<String> q = new ArrayList<>(asked);
        q.removeIf(w -> FIT_WORDS.containsKey(w) || STOP_WORDS.contains(w) || CLOTHES_WORDS.contains(w));
        // Clothes words are dropped unless there is nothing else ("merch" on its own); stop words always are.
        if (q.isEmpty() && !fitOnly) asked.stream().filter(CLOTHES_WORDS::contains).forEach(q::add);
        Snapshot index = snapshot;
        List<Piece> all = index.pieces();
        List<String> names = index.brands();
        List<Double> hype = index.scores();
        Map<String, Integer> vocabulary = index.words();
        String onlyBrand = brand == null || brand.isBlank() ? null : brand.trim().toLowerCase(Locale.ROOT);
        // "souled store hoodie": a label not listed yet. Its name is dropped; with nothing else asked, pieces like its own.
        // The same with one brand asked, so a row's "Show all" finds what the row showed.
        Label unlisted = notCarried(q, names);
        if (unlisted != null) {
            q.removeAll(unlisted.words());
            if (q.isEmpty()) q.addAll(orderedWords(unlisted.similar()));
        }
        List<Term> terms = q.stream().map(w -> Term.of(w, vocabulary)).toList();

        List<Hit> exact = new ArrayList<>(), near = new ArrayList<>();
        Predicate<Piece> inBrand = p -> onlyBrand == null || names.get(p.brand()).toLowerCase(Locale.ROOT).equals(onlyBrand);
        // Each searched word some piece of this fit answers (as far as read: a piece lacking two words is left there).
        boolean[] answered = new boolean[terms.size()];
        if (fitOnly || !q.isEmpty()) {
            for (Piece p : all) {
                if (!fits(p.audience(), fit) || !inBrand.test(p)) continue;
                if (q.isEmpty()) { exact.add(new Hit(p, 1.0, -1)); continue; }
                Hit h = scored(p, terms, q, answered);
                if (h != null) (h.missed() < 0 ? exact : near).add(h);
            }
        }
        boolean relaxed = exact.isEmpty() && !near.isEmpty();
        List<Hit> hits = exact;
        // Relaxed: only pieces lacking the word most near matches lack, counted over every brand, so one brand's
        // "Show all" keeps the word its row in the full search kept.
        if (relaxed) {
            int[] lackedBy = new int[terms.size()];
            for (Hit h : near) lackedBy[h.missed()]++;
            boolean exactElsewhere = false;
            if (onlyBrand != null) {
                for (Piece p : all) {
                    if (!fits(p.audience(), fit) || inBrand.test(p)) continue;
                    Hit h = scored(p, terms, q, answered);
                    if (h == null) continue;
                    if (h.missed() < 0) { exactElsewhere = true; break; }
                    lackedBy[h.missed()]++;
                }
            }
            if (exactElsewhere) {
                // The full search wasn't relaxed, so it showed nothing of this brand.
                relaxed = false;
            } else {
                int most = 0;
                for (int n : lackedBy) most = Math.max(most, n);
                List<Integer> lacking = new ArrayList<>();
                for (int i = 0; i < lackedBy.length; i++) if (lackedBy[i] == most) lacking.add(i);
                hits = near.stream().filter(h -> lacking.contains(h.missed())).toList();
            }
        }
        // Words nothing on TrendXee answers by any route, in any fit or brand. Relaxed, these are only the words the
        // shown pieces lack that no other piece has either ("batman" in "batman hoodie"), never one that other pieces
        // do have ("bomber" in "red bomber shirt").
        Map<String, String> typed = typed(query);
        List<String> missing = new ArrayList<>();
        if (exact.isEmpty()) {
            Set<Integer> lacked = new HashSet<>();
            for (Hit h : hits) lacked.add(h.missed());
            for (int i = 0; i < terms.size(); i++) {
                if ((relaxed && !lacked.contains(i)) || answered[i] || anyAnswers(all, terms.get(i), vocabulary)) continue;
                missing.add(typed.getOrDefault(q.get(i), q.get(i)));
            }
        }
        List<Map<String, Object>> corrections = new ArrayList<>(), fallbacks = new ArrayList<>();
        for (Term term : terms) {
            if (!term.guessed()) continue;
            Map<String, Integer> nearWords = new HashMap<>();
            List<Piece> nearPieces = new ArrayList<>();
            List<String> nearKeys = new ArrayList<>();
            int literal = 0;
            String theme = null;
            for (Hit h : hits) {
                Option o = answeredBy(h.piece(), term);
                if (o == null) continue;
                if (o.route() == Route.NEAR) {
                    nearWords.merge(o.shown(), 1, Integer::sum);
                    nearPieces.add(h.piece());
                    nearKeys.add(o.shown());
                } else {
                    literal++;
                    if (o.route() == Route.FALLBACK) theme = o.shown();
                }
            }
            String asTyped = typed.getOrDefault(term.word(), term.word());
            // Only when most of what it found came by near spellings: a store's own "Hoddie" among many hoodies still
            // reads as "hoodie", but a word whose own pieces lead is not "corrected".
            if (nearPieces.size() > literal) {
                List<String> top = nearWords.entrySet().stream()
                        .sorted(Map.Entry.<String, Integer>comparingByValue().reversed().thenComparing(Map.Entry.comparingByKey()))
                        .limit(3).map(Map.Entry::getKey).toList();
                // Named as stores write it ("t-shirt", "joggers", "mercedes"), not as it is searched ("tshirt", "jogger",
                // "mercede"): the most common spelling in titles read evenly across every piece it found.
                Map<String, Map<String, Integer>> spellings = new HashMap<>();
                Map<String, Integer> seen = new HashMap<>();
                for (int i = 0; i < nearPieces.size(); i++) {
                    String key = nearKeys.get(i);
                    if (!top.contains(key)) continue;
                    int n = seen.merge(key, 1, Integer::sum) - 1;
                    if (n % Math.max(1, nearWords.get(key) / SPELLING_SAMPLES) != 0) continue;
                    String spelt = spelling(nearPieces.get(i).title(), key);
                    if (spelt != null) spellings.computeIfAbsent(key, k -> new HashMap<>()).merge(spelt, 1, Integer::sum);
                }
                Map<String, Object> correction = new LinkedHashMap<>();
                correction.put("word", asTyped);
                correction.put("to", top.stream()
                        .map(key -> spellings.getOrDefault(key, Map.of()).entrySet().stream()
                                .max(Map.Entry.<String, Integer>comparingByValue().thenComparing(Map.Entry.<String, Integer>comparingByKey().reversed()))
                                .map(Map.Entry::getKey).orElse(WRITTEN.getOrDefault(key, key)))
                        .distinct().toList());
                corrections.add(correction);
            }
            if (theme != null) {
                Map<String, Object> fallback = new LinkedHashMap<>();
                fallback.put("word", asTyped);
                fallback.put("concept", theme);
                fallbacks.add(fallback);
            }
        }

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
        // The brands whose pieces are most like the search come first: each brand's three closest pieces, the closest
        // counting most (one exact piece beats three loose theme matches; several close pieces beat one). Hype only
        // breaks ties.
        Map<String, Double> relevance = new HashMap<>();
        byBrand.forEach((key, list) -> {
            double[] closest = list.stream().mapToDouble(Hit::score).boxed().sorted(Comparator.reverseOrder()).limit(CLOSEST.length)
                    .mapToDouble(Double::doubleValue).toArray();
            double weighted = 0;
            for (int i = 0; i < closest.length; i++) weighted += CLOSEST[i] * closest[i];
            relevance.put(key, Math.round(weighted * 100) / 100.0);
        });
        List<String> ranked = new ArrayList<>(byBrand.keySet());
        ranked.sort(Comparator.comparing((String k) -> byBrand.get(k).stream().noneMatch(h -> fit.equals(h.piece().audience())))
                .thenComparingDouble(k -> -relevance.get(k))
                .thenComparingDouble(k -> -score.getOrDefault(k, 0.0))
                .thenComparingInt(k -> -byBrand.get(k).size())
                .thenComparing(k -> k));
        List<Map<String, Object>> rows = new ArrayList<>();
        int from = Math.min(Math.max(0, offset), ranked.size());
        for (String key : ranked.subList(from, Math.min(from + limit, ranked.size()))) {
            List<Hit> matched = new ArrayList<>(byBrand.get(key));
            matched.sort(Comparator.comparing((Hit h) -> !fit.equals(h.piece().audience())).thenComparingDouble(h -> -h.score()));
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
                piece.put("audience", p.audience());
                piece.put("imageUrl", p.imageUrl());
                piece.put("shopUrl", p.shopUrl());
                piece.put("price", p.price());
                piece.put("currency", p.currency());
                piece.put("category", p.category());
                String retailerGroup = matchingCollection(p.retailerGroups(), terms);
                piece.put("retailerGroup", retailerGroup);
                piece.put("subcategory", retailerGroup);
                shown.add(piece);
            }
            row.put("pieces", shown);
            rows.add(row);
        }
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("query", query);
        result.put("ready", !all.isEmpty());
        result.put("relaxed", relaxed);
        result.put("audience", fit);
        result.put("totalPieces", hits.size());
        result.put("totalBrands", byBrand.size());
        result.put("offset", from);
        result.put("brands", rows);
        result.put("corrections", corrections);
        result.put("fallbacks", fallbacks);
        result.put("missing", missing);
        Map<String, Object> notCarried = null;
        if (unlisted != null) {
            notCarried = new LinkedHashMap<>();
            notCarried.put("brand", unlisted.name());
            notCarried.put("similar", unlisted.similar());
        }
        result.put("notCarried", notCarried);
        return result;
    }

    private static String matchingCollection(List<String> groups, List<Term> terms) {
        String best = null;
        long bestMatches = -1;
        int bestLength = Integer.MAX_VALUE;
        for (String label : groups) {
            Set<String> labelWords = words(label);
            long matches = terms.stream().filter(term -> labelWords.stream().anyMatch(term.byWord()::containsKey)).count();
            if (matches > bestMatches || (matches == bestMatches && matches > 0 && labelWords.size() < bestLength)) {
                best = label;
                bestMatches = matches;
                bestLength = labelWords.size();
            }
        }
        return best;
    }
}
