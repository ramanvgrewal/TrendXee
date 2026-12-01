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
}
