package com.trendzy.api.search;

import org.bson.Document;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;

class CatalogSearchTest {

    private static Document item(String title, String type) {
        return new Document("t", title).append("y", type).append("s", null).append("i", "https://x/i.jpg")
                .append("u", "https://x/products/" + title.toLowerCase().replace(' ', '-')).append("p", 999).append("a", true);
    }

    @SuppressWarnings("unchecked")
    @Test void groupsMatchesByBrandMostFirst() {
        CatalogSearch search = new CatalogSearch(null);
        search.index(List.of(
                new Document("brandKey", "snitch").append("brand", "snitch").append("items", List.of(
                        item("Black Baggy Jeans", "Jeans"), item("Black Slim Jeans", "Jeans"), item("Blue Jeans", "Jeans"))),
                new Document("brandKey", "kraus").append("brand", "KRAUS").append("items", List.of(
                        item("Black Wide Leg Denim", "Wide Leg"), item("Black Tee", "T-Shirt"))),
                new Document("brandKey", "kids co").append("brand", "Kids Co").append("items", List.of(
                        item("Kids Black Jeans", "Jeans")))),
                Map.of("snitch", "SNITCH"));
        Map<String, Object> result = search.search("black jeans", 10, 4);
        List<Map<String, Object>> brands = (List<Map<String, Object>>) result.get("brands");
        assertEquals(List.of("SNITCH", "KRAUS"), brands.stream().map(b -> b.get("brand")).toList());
        assertEquals(2, brands.get(0).get("count"));
        // "denim" counts as jeans; kids pieces are left out.
        assertEquals(1, brands.get(1).get("count"));
        assertEquals(3, result.get("totalPieces"));
        // "tees" finds T-Shirts.
        List<Map<String, Object>> tees = (List<Map<String, Object>>) search.search("black tees", 10, 4).get("brands");
        assertEquals("KRAUS", tees.get(0).get("brand"));
    }

    @SuppressWarnings("unchecked")
    @Test void ranksByCloseMatchesThenHypeThenPagesAndFiltersByFit() {
        CatalogSearch search = new CatalogSearch(null);
        Document womens = item("Black Flared Jeans", "Jeans").append("g", "WOMEN").append("s", "Bootcut & Flared Jeans");
        search.index(List.of(
                new Document("brandKey", "snitch").append("brand", "snitch").append("items", List.of(
                        item("Black Baggy Jeans", "Jeans"), item("Black Slim Jeans", "Jeans"))),
                new Document("brandKey", "offduty").append("brand", "Offduty").append("items", List.of(womens)),
                // No live card: never shown, as it has no brand page to open.
                new Document("brandKey", "ghost").append("brand", "Ghost").append("items", List.of(item("Black Jeans", "Jeans")))),
                Map.of("snitch", "SNITCH", "offduty", "Offduty"),
                Map.of("snitch", 40.0, "offduty", 72.5));
        Map<String, Object> result = search.search("black jeans", "ALL", 0, 10, 4);
        List<Map<String, Object>> brands = (List<Map<String, Object>>) result.get("brands");
        // More pieces just like the search beats more hype.
        assertEquals(List.of("SNITCH", "Offduty"), brands.stream().map(b -> b.get("brand")).toList());
        assertEquals(72.5, brands.get(1).get("score"));
        Map<String, Object> piece = ((List<Map<String, Object>>) brands.get(1).get("pieces")).get(0);
        assertEquals("Bootcut & Flared Jeans", piece.get("subcategory"));
        // Paging.
        List<Map<String, Object>> second = (List<Map<String, Object>>) search.search("black jeans", "ALL", 1, 1, 4).get("brands");
        assertEquals(List.of("Offduty"), second.stream().map(b -> b.get("brand")).toList());
        assertEquals(2, search.search("black jeans", "ALL", 1, 1, 4).get("totalBrands"));
        // Men's fit leaves out women-only pieces; untagged pieces stay in All.
        List<Map<String, Object>> men = (List<Map<String, Object>>) search.search("black jeans", "MEN", 0, 10, 4).get("brands");
        assertEquals(List.of(), men.stream().map(b -> b.get("brand")).toList());
    }

    @SuppressWarnings("unchecked")
    private static List<String> titles(Map<String, Object> result) {
        return ((List<Map<String, Object>>) result.get("brands")).stream()
                .flatMap(b -> ((List<Map<String, Object>>) b.get("pieces")).stream()).map(p -> (String) p.get("title")).toList();
    }

    private static CatalogSearch store(Document... items) {
        CatalogSearch search = new CatalogSearch(null);
        search.index(List.of(new Document("brandKey", "armadio india").append("brand", "Armadio India").append("items", List.of(items))),
                Map.of("armadio india", "Armadio India"));
        return search;
    }

    @Test void nicknamesFindWhatStoresCallIt() {
        CatalogSearch search = store(item("SF Pit Lane Hoodie - Red", "Hoodie"), item("SF Track Tee", "T-Shirt"),
                item("Indian Army SF Soft Cotton T-shirt", "T-Shirt"), item("Mercedes AMG Petronas Tee", "T-Shirt"));
        // Ferrari's "SF" is found next to racing words, never on an army "SF" (Special Forces) tee.
        assertEquals(List.of("SF Track Tee"), titles(search.search("ferrari tshirt", 10, 20)));
        assertTrue(titles(search.search("ferrari", 10, 20)).contains("SF Pit Lane Hoodie - Red"));
        assertEquals(List.of("Mercedes AMG Petronas Tee"), titles(search.search("amg tee", 10, 20)));
    }

    @Test void typosAndHalfTypedWordsStillFind() {
        CatalogSearch search = store(item("Black Oversized Hoodie", "Hoodie"), item("Olive Cargo Pants", "Cargo"),
                item("Denim Jacket", "Jacket"));
        assertEquals(List.of("Black Oversized Hoodie"), titles(search.search("blak hoddie", 10, 20)));
        assertEquals(List.of("Denim Jacket"), titles(search.search("jack", 10, 20)));
        assertEquals(List.of("Olive Cargo Pants"), titles(search.search("olive cargo trousers", 10, 20)));
    }

    @SuppressWarnings("unchecked")
    @Test void fitWordsChooseTheFitAndFillerIsIgnored() {
        Document mens = item("Black Cargo Pants", "Cargo").append("g", "MEN");
        Document womens = item("Black Cargo Skirt", "Cargo").append("g", "WOMEN");
        CatalogSearch search = store(mens, womens);
        Map<String, Object> result = search.search("black cargo for men", "ALL", 0, 10, 20, null);
        assertEquals(List.of("Black Cargo Pants"), titles(result));
        assertEquals("MEN", result.get("audience"));
    }

    @Test void brandNamesNarrowASearchAndOneBrandCanBeAskedForInFull() {
        CatalogSearch search = new CatalogSearch(null);
        search.index(List.of(
                new Document("brandKey", "snitch").append("brand", "SNITCH").append("items", List.of(item("Linen Shirt", "Shirt"), item("Cuban Shirt", "Shirt"))),
                new Document("brandKey", "kraus").append("brand", "KRAUS").append("items", List.of(item("Denim Shirt", "Shirt")))),
                Map.of("snitch", "SNITCH", "kraus", "KRAUS"));
        assertEquals(List.of("Linen Shirt", "Cuban Shirt"), titles(search.search("snitch shirt", 10, 20)));
        assertEquals(List.of("Denim Shirt"), titles(search.search("shirt", "ALL", 0, 10, 20, "KRAUS")));
    }

    @Test void whenNothingHasEveryWordTheClosestShowAndSaySo() {
        CatalogSearch search = store(item("Maroon Varsity Jacket", "Jacket"), item("Maroon Hoodie", "Hoodie"));
        Map<String, Object> result = search.search("maroon varsity hoodie", 10, 20);
        assertEquals(Boolean.TRUE, result.get("relaxed"));
        assertEquals(2, result.get("totalPieces"));
        assertEquals(Boolean.FALSE, search.search("maroon hoodie", 10, 20).get("relaxed"));
    }

    @Test void unmarkedPiecesStayInAll() {
        CatalogSearch search = new CatalogSearch(null);
        search.index(List.of(
                new Document("brandKey", "littlebox india").append("brand", "Littlebox India")
                        .append("statedAudience", new Document("MEN", 0).append("WOMEN", 52)).append("items", List.of(item("Cargo Pants", "Cargo"))),
                new Document("brandKey", "snitch").append("brand", "SNITCH").append("items", List.of(item("Black Cargo Pants", "Cargo")))),
                Map.of("littlebox india", "Littlebox India", "snitch", "SNITCH"));
        assertEquals(List.of(), titles(search.search("cargo pants for men", "ALL", 0, 10, 20, null)));
        assertEquals(0, titles(search.search("cargo pants", "WOMEN", 0, 10, 20, null)).size());
    }

    @SuppressWarnings("unchecked")
    @Test void closerTitlesAndEqualMatchesFallBackToHype() {
        CatalogSearch search = new CatalogSearch(null);
        search.index(List.of(
                new Document("brandKey", "loud").append("brand", "Loud").append("items", List.of(
                        item("Baggy Black-Wash Relaxed Fit Denim Jeans With Pockets", "Jeans"))),
                new Document("brandKey", "exact").append("brand", "Exact").append("items", List.of(item("Black Baggy Jeans", "Jeans"))),
                new Document("brandKey", "twin").append("brand", "Twin").append("items", List.of(item("Black Baggy Jeans", "Jeans")))),
                Map.of("loud", "Loud", "exact", "Exact", "twin", "Twin"),
                Map.of("loud", 99.0, "exact", 60.0, "twin", 70.0));
        List<Map<String, Object>> brands = (List<Map<String, Object>>) search.search("black baggy jeans", "ALL", 0, 10, 4).get("brands");
        // The exact title beats the long one even at much lower hype; equal matches go by hype.
        assertEquals(List.of("Twin", "Exact", "Loud"), brands.stream().map(b -> b.get("brand")).toList());
    }

    @Test
    @org.junit.jupiter.api.condition.EnabledIfSystemProperty(named = "localAudience", matches = "true")
    @SuppressWarnings("unchecked")
    void localStoreSearchChecksEveryBrandAndProduct() {
        try (var client = com.mongodb.reactivestreams.client.MongoClients.create(
                "mongodb://localhost:27017/trendzy?directConnection=true")) {
            var search = new CatalogSearch(new org.springframework.data.mongodb.core.ReactiveMongoTemplate(client, "trendzy"));
            search.load().block();
            for (String fit : List.of("MEN", "WOMEN")) {
                var result = search.search(fit.toLowerCase(java.util.Locale.ROOT) + "'s jackets", "ALL", 0, 1000, 1000);
                assertEquals(fit, result.get("audience"));
                boolean sharedOnly = false;
                int count = 0;
                for (var brand : (List<Map<String, Object>>) result.get("brands")) {
                    boolean shared = false, specific = false;
                    for (var p : (List<Map<String, Object>>) brand.get("pieces")) {
                        if ("UNISEX".equals(p.get("audience"))) shared = true;
                        else {
                            assertEquals(fit, p.get("audience"));
                            assertFalse(shared || sharedOnly);
                            specific = true;
                        }
                        count++;
                    }
                    if (!specific) sharedOnly = true;
                }
                assertTrue(count > 0);
                assertEquals(result.get("totalPieces"), count);
                System.out.printf("LOCAL %s jackets search checked %d pieces%n", fit, count);
            }
        }
    }
}
