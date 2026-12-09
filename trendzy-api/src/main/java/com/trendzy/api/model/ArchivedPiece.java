package com.trendzy.api.model;

import com.fasterxml.jackson.annotation.JsonIgnore;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.Instant;
import java.util.Map;

/** A saved catalogue product with its last known listing details. */
@Document("archived_pieces")
public record ArchivedPiece(
        @Id String id,
        @JsonIgnore @Indexed String userId,
        String productKey,
        String brand,
        String category,
        String subcategory,
        Map<String, Object> product,
        Instant archivedAt
) {}
