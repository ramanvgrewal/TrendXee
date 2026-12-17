package com.trendzy.api.search;

import org.bson.Document;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Map;
import java.util.Set;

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
        Document womens = item("Black Flared Jeans", "Jeans").append("g", "WOMEN")
                .append("retailerCollection", "Bootcut & Flared Jeans");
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

    @Test void hoodieSearchUsesRetailerMembershipAndOpensTheMatchingTab() {
        CatalogSearch search = new CatalogSearch(null);
        var hoodie = item("Firestarter Hoodie", "Outerwear").append("k", "OUTERWEAR").append("s", "Hoodies & Sweatshirts")
                .append("retailerCollection", "Winter Layers").append("retailerCollectionUrl", "https://x/collections/winter")
                .append("retailerCollections", List.of(new Document("label", "Hoodies").append("url", "https://x/collections/hoodies")));
        var sweatshirt = item("Classic Sweatshirt", "Men Sweatshirt").append("k", "OUTERWEAR").append("s", "Hoodies & Sweatshirts");
        var otherHoodie = item("Heavyweight Fleece", "Men Hoodies").append("k", "OUTERWEAR").append("s", "Hoodies & Sweatshirts");
        search.index(List.of(
                new Document("brand", "Bonkers Corner").append("items", List.of(hoodie)),
                new Document("brand", "Nobero").append("items", List.of(sweatshirt, otherHoodie))), Map.of());
        var client = org.springframework.test.web.reactive.server.WebTestClient
                .bindToController(new SearchController(null, search)).build();
        client.get().uri("/api/v2/search/brands?q=hoodie").exchange().expectStatus().isOk().expectBody()
                .jsonPath("$.totalBrands").isEqualTo(2)
                .jsonPath("$.totalPieces").isEqualTo(2)
                .jsonPath("$.brands[0].pieces[0].retailerGroup").isEqualTo("Hoodies")
                .jsonPath("$.brands[0].pieces[0].category").isEqualTo("OUTERWEAR")
                .jsonPath("$.brands[1].pieces[0].retailerGroup").isEqualTo("Men Hoodies");
        assertEquals(List.of("Classic Sweatshirt"), titles(search.search("sweatshirt", 10, 4)));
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
        // Each lacks a different word, as many of either, so both show; each word is on one of them, so neither is
        // "missing" (nothing would match it): the page says only that each matches all but one word.
        assertEquals(List.of(), result.get("missing"));
        Map<String, Object> exact = search.search("maroon hoodie", 10, 20);
        assertEquals(Boolean.FALSE, exact.get("relaxed"));
        assertEquals(List.of(), exact.get("missing"));
        assertNull(exact.get("notCarried"));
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

    private static CatalogSearch stores(Map<String, List<Document>> items) {
        CatalogSearch search = new CatalogSearch(null);
        List<Document> stores = new java.util.ArrayList<>();
        Map<String, String> names = new java.util.HashMap<>();
        items.forEach((name, list) -> {
            stores.add(new Document("brandKey", name.toLowerCase()).append("brand", name).append("items", list));
            names.put(name.toLowerCase(), name);
        });
        search.index(stores, names);
        return search;
    }

    @Test void hindiTitlesKeepTheirWordsWhole() {
        // U+0949 (ॉ) is a combining mark: "थॉर" is one word, not "थ" + "र" (which also matched "इंद्र थंडर").
        assertEquals(List.of("थॉर", "retro", "comic", "tee"), CatalogSearch.orderedWords("थॉर Retro Comic Tee"));
        assertEquals(List.of("spiderman", "tshirt"), CatalogSearch.orderedWords("स्पाइडर-मैन  T-Shirt"));
        CatalogSearch search = store(item("थॉर Retro Comic Graphic T-Shirt", "T-Shirt"),
                item("इंद्र थंडर Maroon Acid Washed T-shirt", "T-Shirt"), item("Thor Heavyweight Sweatshirt", "Sweatshirt"));
        assertEquals(List.of("थॉर Retro Comic Graphic T-Shirt", "Thor Heavyweight Sweatshirt"), titles(search.search("थॉर", 10, 20)));
    }

    @Test void clothingWordsAndHinglishFillerAreIgnored() {
        CatalogSearch search = store(item("Deadpool Oversized Tee", "T-Shirt"), item("Superhero Graphic Tee", "T-Shirt"),
                item("Plain Black Tee", "T-Shirt"));
        Map<String, Object> plain = search.search("superhero", 10, 20);
        for (String query : List.of("superhero clothing", "superhero clothes", "superhero merch", "superhero wali tshirt")) {
            Map<String, Object> result = search.search(query, 10, 20);
            assertEquals(titles(plain), titles(result), query);
            assertEquals(Boolean.FALSE, result.get("relaxed"), query);
            assertEquals(List.of(), result.get("missing"), query);
        }
        // Nothing else asked: the word itself is searched.
        assertEquals(List.of(), titles(search.search("merch", 10, 20)));
        assertEquals("merch", ((List<?>) search.search("merch", 10, 20).get("missing")).get(0));
    }

    @Test void hinglishFitWordsChooseTheFit() {
        CatalogSearch search = store(item("Black Hoodie", "Hoodie").append("g", "MEN"), item("Pink Hoodie", "Hoodie").append("g", "WOMEN"));
        Map<String, Object> men = search.search("ladko ke liye hoodie", "ALL", 0, 10, 20, null);
        assertEquals("MEN", men.get("audience"));
        assertEquals(List.of("Black Hoodie"), titles(men));
        Map<String, Object> women = search.search("ladkiyon ke liye hoodies", "ALL", 0, 10, 20, null);
        assertEquals("WOMEN", women.get("audience"));
        assertEquals(List.of("Pink Hoodie"), titles(women));
        assertEquals("MEN", search.search("gents hoodie", "ALL", 0, 10, 20, null).get("audience"));
    }

    @Test void aThemeFindsThePiecesInsideIt() {
        CatalogSearch search = store(item("Superhero Graphic Tee", "T-Shirt"), item("Deadpool Attitude Hoodie", "Hoodie"),
                item("Captain America Printed Sweatpants", "Joggers"), item("SUPERCAR LOVER TEE", "T-Shirt"),
                item("911 GT3 OVERSIZED T-SHIRT", "T-Shirt"), item("Venom Lips Pants", "Pants"), item("Plain Hoodie", "Hoodie"),
                item("Bleach Anime Hoodie", "Hoodie"), item("Olive Bleach Dyed Sweatshirt", "Sweatshirt"));
        List<String> heroes = titles(search.search("superhero", 10, 20));
        assertEquals("Superhero Graphic Tee", heroes.get(0));
        assertEquals(Set.of("Superhero Graphic Tee", "Deadpool Attitude Hoodie", "Captain America Printed Sweatpants"), Set.copyOf(heroes));
        assertEquals(Set.of("SUPERCAR LOVER TEE", "911 GT3 OVERSIZED T-SHIRT"), Set.copyOf(titles(search.search("car t-shirt", 10, 20))));
        // "bleach" is anime, but not on a bleach-dyed sweatshirt.
        assertEquals(List.of("Bleach Anime Hoodie"), titles(search.search("anime", 10, 20)));
        assertEquals(List.of(), search.search("superhero", 10, 20).get("corrections"));
    }

    @Test void everyThemeWordBelongsToOneTheme() {
        Map<String, String> seen = new java.util.HashMap<>();
        for (CatalogSearch.Concept c : CatalogSearch.CONCEPTS) {
            for (CatalogSearch.Alias w : c.words()) {
                assertNull(seen.put(w.word(), c.name()), w.word() + " is in " + seen.get(w.word()) + " and " + c.name());
                assertEquals(List.of(w.word()), CatalogSearch.orderedWords(w.word()), "theme words are written as searched");
            }
        }
    }

    @SuppressWarnings("unchecked")
    @Test void aNameNoPieceCarriesShowsItsThemeNeverANearSpelling() {
        CatalogSearch search = store(item("SUPERCAR LOVER TEE", "T-Shirt"), item("Orange Marbel Printed Shirt", "Shirt"),
                item("Deadpool Attitude Hoodie", "Hoodie"), item("Shazam Oversized Tee", "T-Shirt"), item("Plain Hoodie", "Hoodie"));
        Map<String, Object> superman = search.search("superman", 10, 20);
        assertEquals(Set.of("Deadpool Attitude Hoodie", "Shazam Oversized Tee"), Set.copyOf(titles(superman)));
        assertEquals(List.of(Map.of("word", "superman", "concept", "superhero")), superman.get("fallbacks"));
        assertEquals(List.of(), superman.get("corrections"));
        assertEquals(List.of(), superman.get("missing"));
        assertFalse(titles(search.search("marvel", 10, 20)).contains("Orange Marbel Printed Shirt"));
        // Reported as typed; "man" inside the name doesn't pick the men's fit.
        Map<String, Object> ironMan = search.search("iron man", 10, 20);
        assertEquals(List.of(Map.of("word", "iron man", "concept", "superhero")), ironMan.get("fallbacks"));
        assertEquals("ALL", ironMan.get("audience"));
        Map<String, Object> hoodie = search.search("batman hoodie", 10, 20);
        assertEquals(List.of("Deadpool Attitude Hoodie"), titles(hoodie));
        assertEquals(Boolean.FALSE, hoodie.get("relaxed"));
        assertEquals("batman", ((List<Map<String, Object>>) hoodie.get("fallbacks")).get(0).get("word"));
    }

    @Test void nearSpellingsAreReported() {
        CatalogSearch search = store(item("Black Oversized Hoodie", "Hoodie"), item("Denim Jacket", "Jacket"),
                item("Kurt Cobain Oversized T-Shirt", "T-Shirt"));
        Map<String, Object> result = search.search("hoddies", 10, 20);
        assertEquals(List.of("Black Oversized Hoodie"), titles(result));
        assertEquals(List.of(Map.of("word", "hoddies", "to", List.of("hoodie"))), result.get("corrections"));
        assertEquals(List.of(Map.of("word", "jack", "to", List.of("jacket"))), search.search("jack", 10, 20).get("corrections"));
        // A garment no store sells still reaches a rare near spelling, and says so.
        assertEquals(List.of(Map.of("word", "kurta", "to", List.of("kurt"))), search.search("kurta", 10, 20).get("corrections"));
        assertEquals(List.of(), search.search("hoodie", 10, 20).get("corrections"));
    }

    @Test void relaxedSearchesSayWhichWordNothingHas() {
        CatalogSearch search = store(item("Black Hoodie", "Hoodie"), item("Black Zip Hoodie", "Hoodie"), item("Grey Hoodie", "Hoodie"),
                item("Black Cargo Pants", "Cargo"));
        // No superhero piece to stand in for Batman: plain hoodies, and the search says Batman is what they lack.
        Map<String, Object> batman = search.search("batman hoodie", 10, 20);
        assertEquals(Boolean.TRUE, batman.get("relaxed"));
        assertEquals(List.of("batman"), batman.get("missing"));
        assertEquals(List.of(), batman.get("fallbacks"));
        assertEquals(Set.of("Black Hoodie", "Black Zip Hoodie", "Grey Hoodie"), Set.copyOf(titles(batman)));
        // Only pieces lacking the least-found word show: black hoodies, not the black cargo pants that lack "hoodie".
        // Cargo pants exist, so "cargo" is not said to match nothing.
        Map<String, Object> cargo = search.search("black cargo hoodie", 10, 20);
        assertEquals(Boolean.TRUE, cargo.get("relaxed"));
        assertEquals(List.of(), cargo.get("missing"));
        assertEquals(Set.of("Black Hoodie", "Black Zip Hoodie"), Set.copyOf(titles(cargo)));
        Map<String, Object> nothing = search.search("zyxwv", 10, 20);
        assertEquals(List.of("zyxwv"), nothing.get("missing"));
        assertEquals(0, nothing.get("totalPieces"));
        assertNull(nothing.get("notCarried"));
    }

    @Test void aLabelNotListedYetShowsSimilarPiecesNotStoresNamedStore() {
        CatalogSearch search = stores(Map.of(
                "The Short Store", List.of(item("Dares Only Neon Run Shorts", "Shorts")),
                "KRAUS", List.of(item("Moon Graphic Oversized Tee", "T-Shirt"), item("Black Graphic Hoodie", "Hoodie"))));
        Map<String, Object> souled = search.search("souled store", 10, 20);
        assertEquals(Map.of("brand", "The Souled Store", "similar", "graphic tshirt"), souled.get("notCarried"));
        assertEquals(List.of("Moon Graphic Oversized Tee"), titles(souled));
        // Other words asked are searched without the label's name.
        assertEquals(List.of("Black Graphic Hoodie"), titles(search.search("souled store hoodie", 10, 20)));
        assertNull(search.search("store", 10, 20).get("notCarried"));
        // A row's "Show all" (one brand asked) reads the search the same way, so it finds what the row showed.
        assertEquals(List.of("Moon Graphic Oversized Tee"), titles(search.search("souled store", "ALL", 0, 1, 400, "KRAUS")));
        assertEquals(List.of("Black Graphic Hoodie"), titles(search.search("souled store hoodie", "ALL", 0, 1, 400, "KRAUS")));
        // Written as one word.
        assertEquals("The Souled Store", ((Map<?, ?>) search.search("thesouledstore", 10, 20).get("notCarried")).get("brand"));
        // Once the label is listed, its own pieces show.
        CatalogSearch listed = stores(Map.of("The Souled Store", List.of(item("Batman Logo Tee", "T-Shirt")),
                "KRAUS", List.of(item("Moon Graphic Oversized Tee", "T-Shirt"))));
        Map<String, Object> own = listed.search("souled store", 10, 20);
        assertNull(own.get("notCarried"));
        assertEquals(List.of("Batman Logo Tee"), titles(own));
    }

    @Test void ordinaryGarmentWordsAreNotThemes() {
        CatalogSearch search = store(item("Owl Watch, Metal Link Strap", "Watch"), item("Leather Watch Band", "Watch"),
                item("Metallica Band Tee", "T-Shirt"), item("Elevate Biker Shorts", "Shorts"), item("Ducati Racing Tee", "T-Shirt"),
                item("Rock Wash Hoodie", "Hoodie"), item("Plain Hoodie", "Hoodie"));
        // "band", "metal", "rock" and "biker" are what the piece is, not music or motorcycles.
        assertEquals(List.of("Leather Watch Band"), titles(search.search("watch band", 10, 20)));
        assertEquals(List.of("Metallica Band Tee"), titles(search.search("music", 10, 20)));
        assertEquals(List.of("Rock Wash Hoodie"), titles(search.search("rock hoodie", 10, 20)));
        assertEquals(List.of("Ducati Racing Tee"), titles(search.search("motorcycle", 10, 20)));
    }

    @Test void themesAreReadFromTitlesNotBrandNamesOrSubcategories() {
        CatalogSearch search = stores(Map.of(
                "GOKU", List.of(item("Solid Relaxed Fit Hoodie", "Hoodie")),
                "Mecnex", List.of(item("Croc Textured Leather Jacket", "Jacket").append("s", "Racing & Biker Jackets")),
                "KRAUS", List.of(item("Naruto Graphic Tee", "T-Shirt"), item("Supercar Lover Tee", "T-Shirt"))));
        assertEquals(List.of("Naruto Graphic Tee"), titles(search.search("anime", 10, 20)));
        assertEquals(List.of("Supercar Lover Tee"), titles(search.search("car", 10, 20)));
        // A brand's own name still finds its pieces.
        assertEquals(List.of("Solid Relaxed Fit Hoodie"), titles(search.search("goku hoodie", 10, 20)));
    }

    @Test void showAllForOneBrandKeepsTheWordItsRowKept() {
        CatalogSearch search = stores(Map.of(
                "Urban Pitara", List.of(item("Red Doodle Shirt", "Shirt"), item("Geometric Red Bomber Jacket", "Jacket")),
                "SNITCH", List.of(item("Red Linen Shirt", "Shirt"), item("Red Check Shirt", "Shirt"))));
        Map<String, Object> all = search.search("red bomber shirt", 10, 20);
        assertEquals(Boolean.TRUE, all.get("relaxed"));
        assertEquals(Set.of("Red Doodle Shirt", "Red Linen Shirt", "Red Check Shirt"), Set.copyOf(titles(all)));
        // A bomber jacket exists, so "bomber" is not said to match nothing.
        assertEquals(List.of(), all.get("missing"));
        Map<String, Object> one = search.search("red bomber shirt", "ALL", 0, 1, 400, "Urban Pitara");
        assertEquals(List.of("Red Doodle Shirt"), titles(one));
        assertEquals(Boolean.TRUE, one.get("relaxed"));
    }

    @Test void correctionsNameWordsAsStoresWriteThem() {
        CatalogSearch search = store(item("Mercedes AMG Petronas Tee", "T-Shirt"), item("Black T-Shirt", "T-Shirt"),
                item("Grey Joggers", "Joggers"), item("SF Track Tee", "T-Shirt"));
        assertEquals(List.of(Map.of("word", "mercedez", "to", List.of("mercedes"))), search.search("mercedez", 10, 20).get("corrections"));
        assertEquals(List.of(Map.of("word", "joggars", "to", List.of("joggers"))), search.search("joggars", 10, 20).get("corrections"));
        assertEquals("t-shirt", ((List<?>) ((Map<?, ?>) ((List<?>) search.search("black tshrt", 10, 20).get("corrections")).get(0)).get("to")).get(0));
        assertEquals("spider man", CatalogSearch.spelling("Spider Man Oversized Tee", "spiderman"));
        // A nickname found only by what stores call it is named as the nickname is written.
        assertEquals(List.of(Map.of("word", "ferarri", "to", List.of("ferrari"))), search.search("ferarri", 10, 20).get("corrections"));
        assertEquals(List.of(Map.of("word", "mercedez", "to", List.of("mercedes"))),
                store(item("AMG Petronas Tee", "T-Shirt")).search("mercedez", 10, 20).get("corrections"));
        // The spelling most of its pieces use, wherever they come in the index.
        CatalogSearch joggers = store(item("Cargo Jogger", "Pants"), item("Grey Joggers", "Pants"), item("Black Joggers", "Pants"),
                item("Navy Joggers", "Pants"));
        assertEquals(List.of(Map.of("word", "joggars", "to", List.of("joggers"))), joggers.search("joggars", 10, 20).get("corrections"));
    }

    @Test void aWordWhoseOwnPiecesLeadIsNotCorrected() {
        CatalogSearch search = store(item("Hoddie One", "Top"), item("Hoddie Two", "Top"), item("Hoddie Three", "Top"),
                item("Black Hoodie", "Hoodie"));
        Map<String, Object> result = search.search("hoddie", 10, 20);
        assertEquals(4, result.get("totalPieces"));
        assertEquals(List.of(), result.get("corrections"));
    }

    @Test void stopWordsAloneSearchNothing() {
        CatalogSearch search = store(item("The Black Hoodie", "Hoodie"), item("Tee For Men", "T-Shirt"));
        for (String query : List.of("the", "with my", "ke liye")) {
            Map<String, Object> result = search.search(query, 10, 20);
            assertEquals(0, result.get("totalPieces"), query);
            assertEquals(List.of(), result.get("missing"), query);
        }
    }

    @SuppressWarnings("unchecked")
    @Test void oneExactPieceBeatsThreeLooseThemeMatches() {
        CatalogSearch search = new CatalogSearch(null);
        search.index(List.of(
                new Document("brandKey", "loose").append("brand", "Loose").append("items", List.of(
                        item("Deadpool Tee", "T-Shirt"), item("Hulk Tee", "T-Shirt"), item("Shazam Tee", "T-Shirt"))),
                new Document("brandKey", "exact").append("brand", "Exact").append("items", List.of(item("Superhero Tee", "T-Shirt")))),
                Map.of("loose", "Loose", "exact", "Exact"), Map.of("loose", 90.0, "exact", 10.0));
        List<Map<String, Object>> brands = (List<Map<String, Object>>) search.search("superhero", 10, 4).get("brands");
        assertEquals(List.of("Exact", "Loose"), brands.stream().map(b -> b.get("brand")).toList());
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
