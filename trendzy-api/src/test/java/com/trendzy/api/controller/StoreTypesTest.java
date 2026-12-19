package com.trendzy.api.controller;

import org.bson.Document;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;

class StoreTypesTest {

    @Test void codRequiresPositiveEvidenceAndSurvivesTheCatalogueMerge() {
        var picked = group("Jackets", "known");
        var groups = new ArrayList<>(List.of(picked));
        var product = new Document("shopUrl", "https://www.store.in/products/known?variant=2")
                .append("title", "Jacket").append("imageUrl", "https://store.in/jacket.jpg")
                .append("subcategory", "Jackets");
        var catalogue = new Document("products", List.of(product));
        EditController.mergeCatalogue(groups, List.of(catalogue));
        assertFalse(EditController.offersCod(groups));
        product.put("codAvailable", false);
        EditController.mergeCatalogue(groups, List.of(catalogue));
        assertFalse(EditController.offersCod(groups));
        product.put("codAvailable", true);
        EditController.mergeCatalogue(groups, List.of(catalogue));
        assertTrue(EditController.offersCod(groups));
    }

    @Test void keepsTheStoresOwnNames() {
        assertEquals("Shirts", StoreTypes.clean("Shirts"));
        assertEquals("Cargo Pants", StoreTypes.clean("Cargo Pants"));
        assertEquals("Y2K Fitted Shirt", StoreTypes.clean("Y2K Fitted Shirt"));
        assertEquals("Co-ord Sets", StoreTypes.clean("Co-ord Sets"));
    }

    @Test void tidiesShoutingAndLowercase() {
        assertEquals("T-Shirt", StoreTypes.clean("T-SHIRT"));
        assertEquals("Caps", StoreTypes.clean("CAPS"));
        assertEquals("Jacket", StoreTypes.clean("jacket"));
    }

    /** Real types from the stores we read. */
    @Test void stripsCodesPricesAndGender() {
        assertEquals("Sweatshirt", StoreTypes.clean("sweatshirt-300"));
        assertEquals("Regular Tshirt", StoreTypes.clean("regular-tshirt-180"));
        assertEquals("Shirt", StoreTypes.clean("Shirt, Men"));
        assertEquals("T-shirts", StoreTypes.clean("T-shirts @799"));
        assertEquals("Bracelet", StoreTypes.clean("Bracelet [22k gold plated ]"));
        assertEquals("Compression Fit", StoreTypes.clean("Women’s Compression Fit"));
        assertEquals("Handbag / Sling Bag", StoreTypes.clean("Women Handbag/ Sling Bag"));
        assertEquals("Joggers", StoreTypes.clean("Jogger's"));
        assertEquals("Bags", StoreTypes.clean("Acc_bags"));
        assertEquals("T-Shirt", StoreTypes.clean("Apparel T-Shirt"));
        assertEquals("Shirt", StoreTypes.clean("Apparel Shirt"));
        assertEquals("Linen", StoreTypes.clean("label | 100% Linen - #000000"));
    }

    @Test void takesTheTypeFromDescriptivePipes() {
        assertEquals("T-Shirt", StoreTypes.clean("T-Shirt | Oversized | Printed | Print Club | BAU"));
        assertEquals("Sneakers", StoreTypes.clean("Sneakers for men | Casual Shoes for men"));
        assertEquals("Hoodie", StoreTypes.clean("Winter | Hoodie | Oversized | Puff Printed | Centre Stage"));
        assertEquals("Shorts", StoreTypes.clean("Bottom | Shorts | Centre Stage"));
        assertEquals("Jacket", StoreTypes.clean("WINTER | JACKET | BOMBER | PLAIN | CENTRE STAGE"));
        assertEquals("Oversized Fit", StoreTypes.clean("label | Oversized Fit - #000000"));
        assertEquals("Bottoms", StoreTypes.clean("Bottoms"));
    }

    @Test void dropsTypesThatSayNothing() {
        assertEquals("Y2K Fitted Shirt", StoreTypes.clean("Y2K Fitted Shirt"));
        for (String junk : new String[] {"AMTS330", "AWFP902", "Amrs18"}) assertNull(StoreTypes.clean(junk), junk);
        for (String junk : new String[] {null, "", "  ", "T", "Clothing", "Men", "men", "Women's", "Apparel", "product", "Others",
                "100% cotton 240GSM standard oversized T-shirt"}) {
            assertNull(StoreTypes.clean(junk), junk);
        }
    }

    @Test void spellingsOfOneTypeShareAKey() {
        assertEquals(StoreTypes.key("T-Shirts"), StoreTypes.key("Tshirt"));
        assertEquals(StoreTypes.key("T-Shirt"), StoreTypes.key("T Shirts"));
        assertEquals(StoreTypes.key("Tote Bags"), StoreTypes.key("Tote bag"));
        assertEquals(StoreTypes.key("Jeans"), StoreTypes.key("jean"));
        assertNotEquals(StoreTypes.key("Dress"), StoreTypes.key("Dres"));
        assertNotEquals(StoreTypes.key("Shirts"), StoreTypes.key("T-Shirts"));
    }

    private static Map<String, Object> group(String sub, String... urls) {
        Map<String, Object> g = new LinkedHashMap<>();
        g.put("subcategory", sub);
        List<Map<String, Object>> products = new ArrayList<>();
        for (String url : urls) products.add(new LinkedHashMap<>(Map.of("shopUrl", "https://store.in/products/" + url)));
        g.put("products", products);
        return g;
    }

    private static Document catalogue(String... urlAndType) {
        List<Document> products = new ArrayList<>();
        for (int i = 0; i < urlAndType.length; i += 2) {
            Document d = new Document("shopUrl", "https://www.store.in/products/" + urlAndType[i]);
            if (urlAndType[i + 1] != null) d.put("productType", urlAndType[i + 1]);
            products.add(d);
        }
        return new Document("products", products);
    }

    @SuppressWarnings("unchecked")
    private static List<String> types(Map<String, Object> group) {
        return ((List<Map<String, Object>>) group.get("products")).stream().map(p -> String.valueOf(p.get("type"))).toList();
    }

    @Test void productsTakeTheStoresTypeAndMergeSpellings() {
        var tees = group("Graphic Tees", "a", "b", "c");
        var shirts = group("Casual & Cuban Collar Shirts", "d");
        StoreTypes.label(List.of(tees, shirts), List.of(catalogue("a", "T-Shirt", "b", "T-SHIRT", "c", "Oversized T-Shirt", "d", "SHIRT")));
        assertEquals(List.of("T-Shirt", "T-Shirt", "Oversized T-Shirt"), types(tees));
        assertEquals(List.of("Shirt"), types(shirts));
    }

    @Test
    @SuppressWarnings("unchecked")
    void browseGroupsUseRetailerCollectionsAndKeepFallbacks() {
        var group = group("Anime & Pop-Culture Tees", "sun", "moon", "polo", "untyped");
        group.put("category", "TEES");
        Document store = catalogue("sun", "Oversized T-shirt", "moon", "Oversized T-shirt", "polo", "Polo Tees");
        store.getList("products", Document.class).get(0).put("retailerCollection", "Oversized Tees");

        StoreTypes.label(List.of(group), List.of(store));

        var items = (List<Map<String, Object>>) group.get("products");
        assertEquals("Oversized Tees", items.get(0).get("browseGroup"));
        assertEquals("Oversized T-shirt", items.get(1).get("browseGroup"));
        assertEquals("Polo Tees", items.get(2).get("browseGroup"));
        assertNull(items.get(3).get("browseGroup"));
        assertEquals("Anime & Pop-Culture Tees", group.get("subcategory"));
    }

    @Test
    @SuppressWarnings("unchecked")
    void denimBrowseGroupsKeepTheRetailersExactCollectionNames() {
        var group = group("Bootcut & Flared Jeans", "bootcut", "flare", "wide", "unknown");
        group.put("category", "JEANS");
        var items = (List<Map<String, Object>>) group.get("products");
        Document store = catalogue("bootcut", "Jeans", "flare", "Jeans", "wide", "WIDE LEG DENIM", "unknown", "Jeans");
        store.getList("products", Document.class).get(0).put("retailerCollection", "Bootcut Jeans");
        store.getList("products", Document.class).get(1).put("retailerCollection", "Bootcut Flare");

        StoreTypes.label(List.of(group), List.of(store));

        assertEquals("Bootcut Jeans", items.get(0).get("browseGroup"));
        assertEquals("Bootcut Flare", items.get(1).get("browseGroup"));
        assertEquals("WIDE LEG DENIM", items.get(2).get("browseGroup"));
        assertNull(items.get(3).get("browseGroup"));
    }

    @Test void untypedProductsFollowTheirSubcategorysType() {
        var tees = group("Graphic Tees", "a", "b", "c");
        var caps = group("Caps & Headwear", "d");
        StoreTypes.label(List.of(tees, caps), List.of(catalogue("a", "T-Shirts", "b", "T-Shirts", "c", null, "d", "Caps")));
        assertEquals(List.of("T-Shirts", "T-Shirts", "T-Shirts"), types(tees));
        assertEquals(List.of("Caps"), types(caps));
    }

    @Test void storesWithoutUsableTypesKeepOurSubcategories() {
        var tees = group("Graphic Tees", "a");
        var polos = group("Polo Tees", "b");
        var shorts = group("Shorts & Jorts", "c");
        StoreTypes.label(List.of(tees, polos, shorts), List.of(catalogue("a", "Clothing", "b", null, "c", "Men")));
        assertEquals(List.of("Graphic Tees"), types(tees));
        assertEquals(List.of("Shorts & Jorts"), types(shorts));
        // One catch-all store type over three of our subcategories is no better.
        var t2 = group("Graphic Tees", "a");
        var p2 = group("Polo Tees", "b");
        var s2 = group("Shorts & Jorts", "c");
        StoreTypes.label(List.of(t2, p2, s2), List.of(catalogue("a", "Tops", "b", "Tops", "c", "Tops")));
        assertEquals(List.of("Polo Tees"), types(p2));
    }

    @Test void aStoreCallingSweatersTShirtsIsOverruled() {
        var sweaters = group("Sweaters & Knitwear", "a", "b");
        sweaters.put("category", "OUTERWEAR");
        var tees = group("Graphic Tees", "c");
        tees.put("category", "TEES");
        StoreTypes.label(List.of(sweaters, tees), List.of(catalogue("a", "T-Shirt", "b", "T-Shirt", "c", "T-Shirt")));
        assertEquals(List.of("Sweaters & Knitwear", "Sweaters & Knitwear"), types(sweaters));
        assertEquals(List.of("T-Shirt"), types(tees));
        assertFalse(StoreTypes.contradicts("Overshirt", "OUTERWEAR"));
        assertTrue(StoreTypes.contradicts("Polo T-Shirt", "BOTTOMS"));
    }

    @Test void aSingleTypeIsFineForASingleKindOfProduct() {
        var sneakers = group("Sneakers", "a", "b");
        StoreTypes.label(List.of(sneakers), List.of(catalogue("a", "Sneaker", "b", "Sneaker")));
        assertEquals(List.of("Sneaker", "Sneaker"), types(sneakers));
    }

    @Test
    @SuppressWarnings("unchecked")
    void storeDisplayBadgesAreNotBrowseCategories() {
        var shirts = group("Linen Shirts", "a", "b");
        shirts.put("category", "SHIRTS");
        StoreTypes.label(List.of(shirts), List.of(catalogue(
                "a", "label | Oversized Fit - #000000", "b", "label | Pre Order - #000000")));
        var items = (List<Map<String, Object>>) shirts.get("products");
        assertNull(items.get(0).get("browseGroup"));
        assertNull(items.get(1).get("browseGroup"));
        assertEquals(List.of("Linen Shirts", "Linen Shirts"), types(shirts));
    }

    @Test
    @SuppressWarnings("unchecked")
    void exactPublishedPantsCollectionIsKeptEvenThoughItsNameIsBroad() {
        var group = group("Trousers & Pants", "verified", "generic");
        group.put("category", "BOTTOMS");
        Document store = catalogue("verified", "PANTS", "generic", "PANTS");
        store.getList("products", Document.class).get(0).append("retailerCollection", "Pants")
                .append("retailerCollectionUrl", "https://www.store.in/collections/pants");

        StoreTypes.label(List.of(group), List.of(store));

        var items = (List<Map<String, Object>>) group.get("products");
        assertEquals("Pants", items.get(0).get("browseGroup"));
        assertNull(items.get(1).get("browseGroup"));
    }

    @Test
    @SuppressWarnings("unchecked")
    void showsTwoVerifiedCollectionsWithoutRepeatingThePrimaryLabel() {
        var group = group("Baggy Jeans", "jeans");
        group.put("category", "JEANS");
        Document store = catalogue("jeans", "Jeans");
        store.getList("products", Document.class).get(0).append("retailerCollection", "Wide Leg")
                .append("retailerCollectionUrl", "https://www.store.in/collections/wide-leg")
                .append("retailerCollections", List.of(
                        new Document("label", "Baggy Fit Jeans").append("url", "https://www.store.in/collections/baggy-fit"),
                        new Document("label", "WIDE LEG").append("url", "https://www.store.in/collections/wide-leg")));

        StoreTypes.label(List.of(group), List.of(store));

        var item = ((List<Map<String, Object>>) group.get("products")).get(0);
        assertEquals("Wide Leg", item.get("browseGroup"));
        assertEquals(List.of("Wide Leg", "Baggy Fit Jeans"), StoreTypes.browseGroups(item));
    }

    @Test
    void collectionNamesLoseOffersCountsAndAllBeforeAGarment() {
        assertNull(StoreTypes.shown("Men Shirts @499"));
        assertNull(StoreTypes.shown("Buy 2 Straight Fit Jeans @ 1799"));
        assertNull(StoreTypes.shown("Bags Accessories at Flat 50%"));
        assertNull(StoreTypes.shown("Buy 3 Oversized T-shirt at \u20b9 1599"));
        assertNull(StoreTypes.shown("Markdown - Outerwear"));
        assertEquals("Oversized T-Shirts", StoreTypes.shown("Oversized T-Shirts (310)"));
        assertEquals("Shirts", StoreTypes.shown("All shirts"));
        assertEquals("Jackets", StoreTypes.shown("All Jackets 64"));
        assertEquals("JACKETS", StoreTypes.shown("ALL JACKETS"));
        assertEquals("All Things Denim", StoreTypes.shown("All Things Denim"));
        assertEquals("All Black Sneakers", StoreTypes.shown("All Black Sneakers"));
        assertEquals("All-Over Print Tees", StoreTypes.shown("All-Over Print Tees"));
        assertEquals("Hunter 350 Sneakers", StoreTypes.shown("Hunter 350 Sneakers"));
    }

    @Test
    @SuppressWarnings("unchecked")
    void anOfferCollectionNeverBecomesATab() {
        var group = group("Relaxed & Straight Fit", "a", "b");
        group.put("category", "JEANS");
        Document store = catalogue("a", "Jeans", "b", "Jeans");
        store.getList("products", Document.class).get(0).append("retailerCollections", List.of(
                new Document("label", "Buy 2 Straight Fit Jeans @ 1799").append("url", "https://www.store.in/collections/buy-2-jeans"),
                new Document("label", "All Jeans (260)").append("url", "https://www.store.in/collections/jeans")));
        store.getList("products", Document.class).get(1).append("retailerCollections", List.of(
                new Document("label", "Buy 2 Straight Fit Jeans @ 1799").append("url", "https://www.store.in/collections/buy-2-jeans")));

        StoreTypes.label(List.of(group), List.of(store));

        var items = (List<Map<String, Object>>) group.get("products");
        assertEquals(List.of("Jeans"), StoreTypes.browseGroups(items.get(0)));
        assertTrue(StoreTypes.browseGroups(items.get(1)).isEmpty());
    }
}
