package com.trendzy.api.controller;

import org.bson.Document;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;

class BestOfSeasonTest {

    private static Document product(String url, String title) {
        return new Document("shopUrl", url).append("title", title).append("imageUrl", "https://cdn.shopify.com/a.jpg")
                .append("price", 1999).append("subcategory", "Hoodies & Sweatshirts").append("category", "OUTERWEAR");
    }

    private static Document store(String brand, Document... products) {
        return new Document("brand", brand).append("products", List.of(products));
    }

    @Test void highestScoreFirstAndOnePiecePerLabel() {
        var live = BestOfSeasonController.live(List.of(
                store("Odd Grab", product("https://oddgrab.in/products/venom", "Venom Spikes Hoodie"),
                        product("https://oddgrab.in/products/mesh", "Green Mesh Hoodie")),
                store("ZAMS", product("https://www.zams.in/products/aot", "Eren Yeager Sweatshirt"))));
        var scored = List.of(
                new Document("_id", "oddgrab.in/products/venom").append("score", 99.3),
                new Document("_id", "oddgrab.in/products/mesh").append("score", 99.1),
                new Document("_id", "zams.in/products/aot").append("score", 99.0));
        List<Map<String, Object>> best = BestOfSeasonController.pick(scored, live, 10);
        assertEquals(List.of("Venom Spikes Hoodie", "Eren Yeager Sweatshirt"), best.stream().map(p -> p.get("title")).toList());
        assertEquals(99L, best.get(0).get("score"));
        assertEquals("Odd Grab", best.get(0).get("brand"));
    }

    @Test void piecesTheStoreNoLongerListsAreSkipped() {
        var live = BestOfSeasonController.live(List.of(store("Toffle", product("https://toffle.in/products/b", "Rider Jacket"))));
        var scored = List.of(new Document("_id", "toffle.in/products/gone").append("score", 99.9),
                new Document("_id", "toffle.in/products/b").append("score", 90.0));
        assertEquals("Rider Jacket", BestOfSeasonController.pick(scored, live, 5).get(0).get("title"));
    }

    @Test void soldOutAndPhotolessProductsAreNotLive() {
        assertNull(BestOfSeasonController.piece(product("https://a.in/products/x", "X").append("available", false), "A"));
        assertNull(BestOfSeasonController.piece(product("https://a.in/products/x", "X").append("imageUrl", " "), "A"));
        assertNotNull(BestOfSeasonController.piece(product("https://a.in/products/x", "X"), "A"));
    }

    @Test void piecesOverFiveThousandRupeesAreLeftOut() {
        var live = BestOfSeasonController.live(List.of(
                store("Huemn", product("https://huemn.shop/products/coat", "Wool Overcoat").append("price", 8999),
                        product("https://huemn.shop/products/tee", "Waffle Tee").append("price", 5000)),
                store("Toffle", product("https://toffle.in/products/puffer", "Puffer").append("price", 5001.5))));
        var scored = List.of(new Document("_id", "huemn.shop/products/coat").append("score", 99.9),
                new Document("_id", "toffle.in/products/puffer").append("score", 99.5),
                new Document("_id", "huemn.shop/products/tee").append("score", 80.0));
        assertEquals(List.of("Waffle Tee"), BestOfSeasonController.pick(scored, live, 5).stream().map(p -> p.get("title")).toList());
        assertFalse(BestOfSeasonController.affordable(null));
        assertFalse(BestOfSeasonController.affordable(0));
    }

    @Test void stopsAtTheLimit() {
        var live = BestOfSeasonController.live(List.of(store("A", product("https://a.in/products/1", "One")),
                store("B", product("https://b.in/products/2", "Two"))));
        var scored = List.of(new Document("_id", "a.in/products/1").append("score", 80), new Document("_id", "b.in/products/2").append("score", 70));
        assertEquals(1, BestOfSeasonController.pick(scored, live, 1).size());
    }
}
