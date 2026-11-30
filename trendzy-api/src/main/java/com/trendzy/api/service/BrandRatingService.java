package com.trendzy.api.service;

import com.mongodb.client.result.UpdateResult;
import com.trendzy.api.model.BrandRating;
import com.trendzy.api.model.BrandStats;
import lombok.RequiredArgsConstructor;
import org.bson.Document;
import org.springframework.data.mongodb.core.ReactiveMongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.stereotype.Service;
import reactor.core.publisher.Mono;

import java.time.Instant;
import java.util.List;
import java.util.regex.Pattern;

/**
 * Shopper star ratings of a brand. Each signed-in shopper has one rating per brand (a later one
 * replaces theirs); the brand's average is recounted from every rating and copied onto its cards,
 * so product cards and the brand page always show the same number.
 */
@Service
@RequiredArgsConstructor
public class BrandRatingService {

    private final ReactiveMongoTemplate mongo;

    /** The brand's name, ignoring case ("SNITCH" and "Snitch" are one brand). */
    public static Pattern exact(String brand) {
        return Pattern.compile("^" + Pattern.quote(brand.trim()) + "$", Pattern.CASE_INSENSITIVE);
    }

    public Mono<double[]> rate(String userId, String brand, int rating) {
        BrandRating vote = BrandRating.builder()
                .id(BrandRating.idFor(userId, brand)).userId(userId).ratingKey(brand)
                .rating(rating).updatedAt(Instant.now()).build();
        Query otherSpellings = Query.query(Criteria.where("userId").is(userId)
                .and("ratingKey").regex(exact(brand)).and("_id").ne(vote.getId()));
        return mongo.remove(otherSpellings, BrandRating.class).then(mongo.save(vote)).then(refresh(brand));
    }

    public Mono<double[]> unrate(String userId, String brand) {
        return mongo.remove(Query.query(Criteria.where("userId").is(userId).and("ratingKey").regex(exact(brand))), BrandRating.class)
                .then(refresh(brand));
    }

    /** Recounts the brand's average and count from every rating; returns {average, count}. */
    public Mono<double[]> refresh(String brand) {
        return mongo.find(Query.query(Criteria.where("ratingKey").regex(exact(brand))), BrandRating.class).collectList()
                .flatMap(list -> {
                    int count = list.size();
                    double average = list.stream().mapToInt(BrandRating::getRating).average().orElse(0);
                    BrandStats stats = BrandStats.builder().brandName(brand).userRatingAverage(average).userRatingCount(count).build();
                    return mongo.save(stats).then(syncCards(brand, average, count)).thenReturn(new double[] {average, count});
                });
    }

    /** Same fields the product cards always used: userRatingAverage/Count, and the store rating blended in. */
    private Mono<Long> syncCards(String brand, double average, int count) {
        Document filter = new Document("signalProducts.underdog.brandName", exact(brand));
        Document change;
        if (count == 0) {
            change = new Document("$unset", List.of("userRatingAverage", "userRatingCount"));
        } else {
            Document storeRating = new Document("$convert", new Document("input", "$ratingSignals.rating")
                    .append("to", "double").append("onError", 5.0).append("onNull", 5.0));
            Document blended = new Document("$divide", List.of(new Document("$add", List.of(storeRating, average * count)), 1 + count));
            change = new Document("$set", new Document("userRatingAverage", average).append("userRatingCount", count)
                    .append("underdogRating", blended));
        }
        return mongo.getCollection("trends")
                .flatMap(c -> Mono.from(c.updateMany(filter, List.of(change))))
                .map(UpdateResult::getModifiedCount);
    }
}
