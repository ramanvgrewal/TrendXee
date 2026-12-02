package com.trendzy.api.controller;

import org.bson.Document;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;

/** Men and Women on lane and directory lists: unisex pieces count for both, unstated ones follow their label. */
class AudienceSplitTest {

    private static Document piece(String title, String audience) {
        Document d = new Document("title", title).append("shopUrl", "https://shop.example/products/" + title)
                .append("imageUrl", "https://cdn.shopify.com/" + title + ".jpg").append("subcategory", "Graphic Tees").append("category", "TEES");
        if (audience != null) d.append("audience", audience);
        return d;
    }

    private static Map<String, Object> row(Document... pieces) {
        Document label = new Document("brand", "Label").append("handles", List.of("label")).append("followers", 1000).append("score", 80.0);
        Document store = new Document("items", new ArrayList<>(List.of(pieces)));
        return EditController.laneRow(label, List.of(), List.of(store), List.of("TEES"));
    }

    @Test void aLabelThatOnlyNamesMenIsAMensLabel() {
        Map<String, Object> row = row(piece("a", "MEN"), piece("b", null), piece("c", "unisex"));
        assertEquals(3, row.get("count"));
        assertEquals(3, row.get("men"));
        // Only the unisex piece is for women.
        assertEquals(1, row.get("women"));
        assertEquals(List.of("https://cdn.shopify.com/c.jpg"), row.get("womenImages"));
        assertNull(row.get("menImages"), "every piece is for men, so the usual photos serve");
        assertEquals("MEN", row.get("names"));
    }

    @Test void aLabelThatNamesBothOrNeitherCouldBeEither() {
        Map<String, Object> both = row(piece("a", "MEN"), piece("b", "WOMEN"), piece("c", null));
        assertEquals(2, both.get("men"));
        assertEquals(2, both.get("women"));
        assertEquals("BOTH", both.get("names"));
        Map<String, Object> neither = row(piece("a", null), piece("b", ""));
        assertEquals(2, neither.get("men"));
        assertEquals(2, neither.get("women"));
        assertNull(neither.get("names"), "a store that marks nothing names no audience");
    }

    @Test void theDirectorySplitsTheSameWay() {
        // 10 pieces: 4 say men, 1 unisex, 5 unstated, so it is a men's label.
        assertArrayEquals(new int[] {10, 1}, EditController.menAndWomen(10, 4, 0, 1));
        // Names both: unstated pieces count for both.
        assertArrayEquals(new int[] {8, 7}, EditController.menAndWomen(10, 3, 2, 0));
        // Names neither (or has no store catalogue): every piece counts for both.
        assertArrayEquals(new int[] {12, 12}, EditController.menAndWomen(12, 0, 0, 0));
    }

    @Test void aDefaultUnisexStatesNothing() {
        assertNull(EditController.statedBy(new Document("audience", "UNISEX").append("audienceSource", "default:unknown-as-unisex")));
        assertEquals("UNISEX", EditController.statedBy(new Document("audience", "UNISEX").append("audienceSource", "retailer:tags: Men | Women")));
        assertEquals("MEN", EditController.statedBy(new Document("audience", "MEN")));
    }

    @Test void theStoreSaysWhoACardPieceIsForWhenTheCardDoesNot() {
        Document pick = piece("a", "UNISEX").append("audienceSource", "default:unknown-as-unisex");
        Document card = new Document("lane", true).append("category", "TEES").append("sub", "Graphic Tees").append("pick", pick).append("pool", List.of());
        Document label = new Document("brand", "Label").append("handles", List.of("label")).append("followers", 1000).append("score", 80.0);
        Document store = new Document("items", new ArrayList<>(List.of(piece("a", "WOMEN"))));
        Map<String, Object> row = EditController.laneRow(label, List.of(card), List.of(store), List.of("TEES"));
        assertEquals(1, row.get("count"), "the store's copy is the same piece");
        assertEquals(0, row.get("men"));
        assertEquals(1, row.get("women"));
        assertEquals("WOMEN", row.get("names"));
    }

    @Test void onlyStatedAudiencesCount() {
        assertEquals("MEN", EditController.stated(" men "));
        assertEquals("UNISEX", EditController.stated("Unisex"));
        assertNull(EditController.stated("kids"));
        assertNull(EditController.stated(null));
    }
}
