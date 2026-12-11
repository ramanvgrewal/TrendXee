package com.trendzy.api.model;

import java.util.Locale;

/** Product discovery audience. Missing evidence belongs only in All. */
public final class ProductAudience {
    private ProductAudience() {}

    public static String normalize(String value) {
        String normalized = value == null ? "" : value.trim().toUpperCase(Locale.ROOT);
        return normalized.equals("MEN") || normalized.equals("WOMEN") || normalized.equals("UNISEX") ? normalized : "UNKNOWN";
    }
}
