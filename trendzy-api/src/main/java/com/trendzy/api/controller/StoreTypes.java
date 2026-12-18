package com.trendzy.api.controller;

import com.trendzy.api.model.ApprovedTaxonomy;
import java.net.URI;
import java.util.ArrayList;
import java.util.Collections;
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
import org.bson.Document;

/**
 * Brand page tabs in the store's own words. Each product gets the brand's own product
 * type ("Shirts", "Cargo Pants"), tidied, as "type". A store with no usable types keeps
 * TrendXee's subcategories, and a product the store left untyped follows the type most
 * of its subcategory has.
 */
public final class StoreTypes {
    private StoreTypes() {}

    public static String productKey(String url) {
        if (url == null) return null;
        try {
            URI parsed = URI.create(url.trim());
            String host = parsed.getHost() == null ? "" : parsed.getHost().toLowerCase(Locale.ROOT).replaceFirst("^www\\.", "");
            String path = parsed.getPath() == null ? "" : parsed.getPath().toLowerCase(Locale.ROOT).replaceAll("/+$", "");
            int i = path.indexOf("/products/");
            return host + (i >= 0 ? path.substring(i) : path);
        } catch (IllegalArgumentException e) {
            return url;
        }
    }

    /** Longer than this is a product description, not a category. */
    private static final int MAX_LENGTH = 30;
    private static final Pattern BRACKETS = Pattern.compile("\\[[^\\]]*\\]|\\([^)]*\\)|\\{[^}]*\\}");
    private static final Pattern COLOUR_CODE = Pattern.compile("#[0-9a-fA-F]{3,8}\\b");
    private static final Pattern DISPLAY_BADGE = Pattern.compile("(?i)^\\s*label\\s*\\|");
    private static final Pattern PRICE = Pattern.compile("(?i)(?:@|\\brs\\.?|\\binr|₹)\\s*\\d[\\d,]*");
    private static final Pattern MEASURE = Pattern.compile("(?i)\\b\\d+(?:\\.\\d+)?\\s*(?:%|gsm\\b|k\\b)");
    private static final Pattern NUMBER = Pattern.compile("\\b\\d+\\b");
    private static final Pattern GENDER = Pattern.compile("(?i)\\b(?:for\\s+)?(?:men|man|women|woman|unisex|ladies|gents|boys|girls)(?:'?s)?\\b");
    /** "Acc_bags", "Apparel Shirt": a store's filing word in front of the real type. */
    private static final Pattern ACC_PREFIX = Pattern.compile("(?i)^\\s*(?:acc|apparel|clothing|fashion)\\s+(?=\\p{L})");
    private static final Pattern POSSESSIVE = Pattern.compile("(?<=\\p{L})'s\\b");
    /** "regular-tshirt" -> "regular tshirt", but "T-Shirt" and "Co-ord" keep their hyphen. */
    private static final Pattern WORD_HYPHEN = Pattern.compile("(?<=\\p{L}{3})-(?=\\p{L}{3})");
    private static final Pattern SKU = Pattern.compile("(?i)\\b[a-z]{1,6}\\d{2,}[a-z\\d]*\\b");
    private static final Pattern EDGES = Pattern.compile("^[\\s\\-,/&.:+]+|[\\s\\-,/&.:+]+$");
    private static final Set<String> GENERIC = Set.of("", "clothing", "clothes", "apparel", "apparels", "product", "products",
            "default", "all", "new", "new arrival", "new arrivals", "sale", "fashion", "other", "others", "misc", "general",
            "item", "items", "label", "collection", "shop", "wear", "garment", "garments", "outfit", "outfits", "winter",
            "summer", "season", "na", "n/a", "none", "null", "test", "merch");
    /** Broad words a store writes before the real type: "Bottom | Shorts". */
    private static final Set<String> LEADING = Set.of("top", "tops", "bottom", "bottoms", "accessories");

    /** The store's product type as a tab label, or null when it says nothing useful. */
    static String clean(String raw) {
        if (raw == null || raw.isBlank()) return null;
        String text = raw.replace('’', '\'').replace('‘', '\'').replace('_', ' ');
        List<String> parts = new ArrayList<>();
        // "T-Shirt | Oversized | Printed | BAU": the first segment is the type, the rest describe it.
        for (String segment : text.split("\\|")) {
            String part = tidy(segment);
            if (part != null) parts.add(part);
        }
        for (int i = 0; i < parts.size(); i++) {
            if (i < parts.size() - 1 && LEADING.contains(parts.get(i).toLowerCase(Locale.ROOT))) continue;
            return parts.get(i);
        }
        return null;
    }

    private static String tidy(String segment) {
        String t = BRACKETS.matcher(segment).replaceAll(" ");
        t = COLOUR_CODE.matcher(t).replaceAll(" ");
        t = PRICE.matcher(t).replaceAll(" ");
        t = MEASURE.matcher(t).replaceAll(" ");
        t = NUMBER.matcher(t).replaceAll(" ");
        t = GENDER.matcher(t).replaceAll(" ");
        t = ACC_PREFIX.matcher(t).replaceAll(" ");
        t = POSSESSIVE.matcher(t).replaceAll("s");
        t = WORD_HYPHEN.matcher(t).replaceAll(" ");
        t = t.replaceAll("\\s*/\\s*", " / ").replaceAll("\\s+", " ");
        t = EDGES.matcher(t).replaceAll("");
        if (t.length() < 2 || t.length() > MAX_LENGTH || GENERIC.contains(t.toLowerCase(Locale.ROOT))) return null;
        // Stock codes ("AMTS330", "AWFP902") are not categories.
        if (SKU.matcher(t).find()) return null;
        return casing(t);
    }

    /** "T-SHIRT" and "t-shirt" -> "T-Shirt"; a store's own mixed case is kept. */
    static String casing(String text) {
        boolean upper = text.equals(text.toUpperCase(Locale.ROOT));
        boolean lower = text.equals(text.toLowerCase(Locale.ROOT));
        if (!upper && !lower) return text;
        StringBuilder out = new StringBuilder(text.length());
        boolean start = true;
        for (char ch : text.toLowerCase(Locale.ROOT).toCharArray()) {
            out.append(start ? Character.toUpperCase(ch) : ch);
            start = !Character.isLetterOrDigit(ch) && ch != '\'';
        }
        return out.toString();
    }

    /** One key for spellings of the same type: "T-Shirts", "Tshirt" and "T-SHIRT" match. */
    static String key(String label) {
        String k = label.toLowerCase(Locale.ROOT).replace("'", "").replace("&", " and ");
        k = k.replaceAll("[^\\p{L}\\p{N}]+", " ").trim().replaceAll("\\bt shirt", "tshirt");
        StringBuilder out = new StringBuilder();
        for (String word : k.split(" ")) {
            if (word.isEmpty()) continue;
            if (word.length() > 3 && word.endsWith("s") && !word.endsWith("ss")) word = word.substring(0, word.length() - 1);
            if (out.length() > 0) out.append(' ');
            out.append(word);
        }
        return out.toString();
    }

    private record Item(Map<String, Object> product, String sub, String type) {}
    record CollectionMembership(String label, String url) {}
    record RetailerLabels(String type, String collection, String collectionUrl, List<CollectionMembership> memberships) {}

    private static final Pattern TOP_TYPE = Pattern.compile("\\b(tshirt|tee|shirt|polo)\\b");
    /** Categories whose pieces are never tees, shirts or polos. */
    private static final Set<String> NOT_TOPS = Set.of("OUTERWEAR", "JEANS", "BOTTOMS", "SNEAKERS", "CAPS", "ACCESSORIES");

    /** True when the store's type names a top but TrendXee filed the piece as outerwear, bottoms, shoes or accessories. */
    static boolean contradicts(String type, Object category) {
        return category != null && NOT_TOPS.contains(category.toString().trim().toUpperCase(Locale.ROOT)) && TOP_TYPE.matcher(key(type)).find();
    }

    private static final Set<String> BROAD_TYPES = Set.of(
            "jean", "denim", "all denim", "tshirt", "tee", "shirt", "top", "pant", "bottom",
            "footwear", "shoe", "accessorie", "outerwear");

    private static boolean specific(String cleaned, String category) {
        if (cleaned == null || contradicts(cleaned, category)) return false;
        String normalized = key(cleaned);
        return !BROAD_TYPES.contains(normalized) && !normalized.equals(key(ApprovedTaxonomy.laneLabel(category)));
    }

    private static boolean verifiedCollection(String source, String cleaned, String category) {
        if (source == null || cleaned == null || contradicts(cleaned, category)) return false;
        try {
            URI url = URI.create(source);
            return "https".equalsIgnoreCase(url.getScheme()) && url.getHost() != null && url.getUserInfo() == null
                    && url.getPath().matches("/collections/[^/]+/?");
        } catch (IllegalArgumentException e) {
            return false;
        }
    }

    /** An offer or price in a collection name ("Men Shirts @499", "Buy 2 @999", "Bags at Flat 50%"): a promotion, not a category. */
    private static final Pattern OFFER = Pattern.compile(
            "(?i)(?:@|\u20b9)\\s*\\d|\\b(?:rs|inr)\\.?\\s*\\d|\\d+\\s*%|\\bbuy\\s*\\d|\\bflat\\s*\\d|\\b(?:markdown|gifting|sale|offers?|deals?|clearance|bogo)\\b");
    /** A product count the store prints after the name: "Oversized T-Shirts (310)". */
    private static final Pattern COUNT_SUFFIX = Pattern.compile("\\s*\\(\\s*\\d[\\d,]*\\s*\\)\\s*$");
    /** "All Shirts" names the same tab as "Shirts"; "All Things Denim" and "All Black Sneakers" are real names and stay. */
    private static final Pattern ALL_GARMENT = Pattern.compile("(?i)^all\\s+(?=(?:t-?shirts?|tshirts?|tees?|shirts?|polos?|pants?|trousers?"
            + "|jeans|denims?|jackets?|hoodies?|sweatshirts?|sweaters?|joggers?|cargos?|shorts|bottoms?|sneakers?|shoes|footwear"
            + "|caps?|hats?|bags?|jewell?ery|accessories|eyewear|sunglasses|watches|outerwear|knitwear|co-?ords?|tops?)\\b)");
    private static final Pattern TRAILING_NUMBER = Pattern.compile("\\s+\\d{1,4}$");

    /** A retailer collection name as a tab: no offers, no product counts, no "All" before a garment. Null for a promotion. */
    static String shown(String label) {
        if (label == null) return null;
        String text = label.strip();
        if (text.isEmpty() || OFFER.matcher(text).find()) return null;
        text = COUNT_SUFFIX.matcher(text).replaceAll("");
        java.util.regex.Matcher all = ALL_GARMENT.matcher(text);
        if (all.find()) {
            text = TRAILING_NUMBER.matcher(all.replaceFirst("")).replaceAll("");  // "All Jackets 64" -> "Jackets"
            text = Character.toUpperCase(text.charAt(0)) + text.substring(1);    // "All shirts" -> "Shirts"
        }
        return text.isBlank() ? null : text;
    }

    private static List<String> collectionGroups(RetailerLabels labels, String category) {
        if (labels == null) return List.of();
        List<CollectionMembership> candidates = new ArrayList<>();
        if (labels.collection() != null) candidates.add(new CollectionMembership(labels.collection(), labels.collectionUrl()));
        candidates.addAll(labels.memberships());
        Map<String, String> names = new LinkedHashMap<>();
        for (CollectionMembership entry : candidates) {
            String label = shown(entry.label());
            if (label != null && !DISPLAY_BADGE.matcher(label).find() && verifiedCollection(entry.url(), clean(label), category)) {
                names.putIfAbsent(label.toLowerCase(Locale.ROOT), label);
            }
        }
        return List.copyOf(names.values());
    }

    static List<String> browseGroups(Map<String, Object> product) {
        if (product.get("browseGroups") instanceof List<?> groups && !groups.isEmpty()) {
            return groups.stream().filter(String.class::isInstance).map(String.class::cast).toList();
        }
        return product.get("browseGroup") instanceof String label ? List.of(label) : List.of();
    }

    /** The same retailer labels used for brand-page tabs, in the retailer's spelling. */
    public static List<String> retailerGroups(Document product, String rawType, String category) {
        RetailerLabels labels = retailerLabels(product, rawType);
        List<String> verified = collectionGroups(labels, category);
        if (!verified.isEmpty()) return verified;
        String fallback = fallbackGroup(labels, category);
        return fallback == null ? List.of() : List.of(fallback);
    }

    private static String fallbackGroup(RetailerLabels labels, String category) {
        if (labels == null) return null;
        String collection = Objects.toString(shown(labels.collection()), "");
        if (!DISPLAY_BADGE.matcher(collection).find() && specific(clean(collection), category)) return collection;
        String type = Objects.toString(labels.type(), "").strip();
        return !DISPLAY_BADGE.matcher(type).find() && specific(clean(type), category) ? type : null;
    }

    private static RetailerLabels retailerLabels(Document product, String type) {
        String collection = product.get("retailerCollection") instanceof String value ? value : null;
        String collectionUrl = product.get("retailerCollectionUrl") instanceof String value ? value : null;
        List<CollectionMembership> memberships = new ArrayList<>();
        if (product.get("retailerCollections") instanceof List<?> entries) {
            for (Object entry : entries) {
                if (entry instanceof Document membership && membership.get("label") instanceof String label
                        && membership.get("url") instanceof String source) {
                    memberships.add(new CollectionMembership(label, source));
                }
            }
        }
        return new RetailerLabels(type, collection, collectionUrl, memberships);
    }

    /** Puts "type" on every product of a brand page's groups. */
    static void label(List<Map<String, Object>> groups, List<Document> catalogues) {
        label(groups, rawTypes(catalogues, "products"));
    }

    /** Each store product's own type, by product key, from store documents whose products sit in {@code field}. */
    static Map<String, RetailerLabels> rawTypes(List<Document> stores, String field) {
        Map<String, RetailerLabels> raw = new HashMap<>();
        for (Document store : stores) {
            if (!(store.get(field) instanceof List<?> list)) continue;
            for (Object o : list) {
                if (o instanceof Document d && d.get("shopUrl") instanceof String url) {
                    String type = d.get("productType") instanceof String value ? value : null;
                    RetailerLabels labels = retailerLabels(d, type);
                    if (type != null || labels.collection() != null || !labels.memberships().isEmpty()) {
                        raw.putIfAbsent(productKey(url), labels);
                    }
                }
            }
        }
        return raw;
    }

    /** Puts "type" on every product of the groups (each with "subcategory" and "products"), from the store types given. */
    @SuppressWarnings("unchecked")
    static void label(List<Map<String, Object>> groups, Map<String, RetailerLabels> raw) {
        List<Item> items = new ArrayList<>();
        Set<String> subs = new HashSet<>();
        Map<String, Map<String, Integer>> spellings = new HashMap<>();
        for (Map<String, Object> group : groups) {
            String sub = Objects.toString(group.get("subcategory"), "");
            String category = Objects.toString(group.get("category"), "");
            subs.add(sub);
            for (Map<String, Object> product : (List<Map<String, Object>>) group.get("products")) {
                RetailerLabels labels = raw.get(productKey(String.valueOf(product.get("shopUrl"))));
                String rawType = labels == null ? "" : Objects.toString(labels.type(), "").strip();
                String type = DISPLAY_BADGE.matcher(rawType).find() ? null : clean(rawType);
                // A store that files its sweaters under "T-Shirt" is wrong about that piece: it goes by our name instead.
                if (type != null && contradicts(type, category)) type = null;
                List<String> verified = collectionGroups(labels, category);
                if (!verified.isEmpty()) {
                    product.put("browseGroup", verified.get(0));
                    product.put("browseGroups", verified);
                } else {
                    String fallback = fallbackGroup(labels, category);
                    if (fallback != null) product.put("browseGroup", fallback);
                }
                if (type != null) spellings.computeIfAbsent(key(type), k -> new HashMap<>()).merge(type, 1, Integer::sum);
                items.add(new Item(product, sub, type));
            }
        }
        // One label per type: the store's most used spelling.
        Map<String, String> names = new HashMap<>();
        spellings.forEach((k, counts) -> names.put(k, top(counts)));
        // One catch-all type over several of our subcategories ("Tops" for tees, polos and shirts) says nothing.
        long typed = items.stream().filter(item -> item.type() != null).count();
        // Types that are nearly all one-offs (a type per product) are labels or codes, not categories.
        boolean oneOffs = names.size() > 8 && names.size() > typed * 0.6;
        boolean useStore = !oneOffs && (names.size() > 1 || (names.size() == 1 && subs.size() < 3));
        Map<String, Map<String, Integer>> votes = new HashMap<>();
        if (useStore) {
            for (Item item : items) {
                if (item.type() != null) votes.computeIfAbsent(item.sub(), s -> new HashMap<>()).merge(key(item.type()), 1, Integer::sum);
            }
        }
        for (Item item : items) {
            String label;
            if (!useStore) label = item.sub();
            else if (item.type() != null) label = names.get(key(item.type()));
            else {
                Map<String, Integer> vote = votes.get(item.sub());
                label = vote != null ? names.get(top(vote)) : names.getOrDefault(key(item.sub()), item.sub());
            }
            item.product().put("type", label == null || label.isBlank() ? item.sub() : label);
        }
    }

    /** The most counted entry; ties go to the alphabetically first, so results are stable. */
    private static String top(Map<String, Integer> counts) {
        return Collections.max(counts.entrySet(), Map.Entry.<String, Integer>comparingByValue()
                .thenComparing(Map.Entry.comparingByKey(Comparator.reverseOrder()))).getKey();
    }
}
