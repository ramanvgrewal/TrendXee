package com.trendzy.api.model;

import org.junit.jupiter.api.Test;
import java.util.Arrays;
import java.util.List;
import static org.junit.jupiter.api.Assertions.*;

class ProductAudienceTest {
    @Test void legacyUnclassifiedProductsStayUnknown() {
        for (String value : Arrays.asList(null, "", " ", "UNKNOWN", "unknown", "unclassified")) {
            var product = Trend.ProductDetail.builder().audience(value).build();
            assertEquals("UNKNOWN", product.getAudience());
        }
    }

    @Test void knownAudiencesAndExistingEvidenceArePreserved() {
        for (String value : List.of("MEN", "WOMEN", "UNISEX")) {
            var product = Trend.ProductDetail.builder().audience(" " + value.toLowerCase() + " ")
                    .audienceSource("manual:product-override").build();
            assertEquals(value, product.getAudience());
            assertEquals("manual:product-override", product.getAudienceSource());
        }
        var legacy = Trend.ProductDetail.builder().audience("UNKNOWN").audienceSource("retailer:unclassified").build();
        assertEquals("UNKNOWN", legacy.getAudience());
        assertEquals("retailer:unclassified", legacy.getAudienceSource());
        assertEquals("UNKNOWN", Trend.ProductDetail.builder().audience("UNISEX").audienceSource("default:unknown-as-unisex").build().getAudience());
    }
}
