package com.trendzy.api.controller;

import com.trendzy.api.model.BrandRating;
import com.trendzy.api.model.BrandReview;
import com.trendzy.api.repository.BrandReviewRepository;
import com.trendzy.api.service.BrandRatingService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Sort;
import org.springframework.data.mongodb.core.ReactiveMongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.context.ReactiveSecurityContextHolder;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import reactor.core.publisher.Flux;
import reactor.core.publisher.Mono;

import java.time.Instant;
import java.time.LocalDateTime;
import java.util.*;
import java.util.regex.Pattern;

@RestController
@RequestMapping("/api/brands")
@RequiredArgsConstructor
@Slf4j
public class BrandController {

    static final int MAX_COMMENT_LENGTH = 1000;
    static final int MAX_AUTHOR_LENGTH = 40;
    static final int MAX_REVIEWS_SHOWN = 60;

    private final BrandReviewRepository brandReviewRepository;
    private final BrandRatingService ratingService;
    private final ReactiveMongoTemplate mongo;

    private Mono<String> getAuthenticatedUserId() {
        return ReactiveSecurityContextHolder.getContext()
                .flatMap(context -> {
                    if (context.getAuthentication() == null || !context.getAuthentication().isAuthenticated() || "anonymousUser".equals(context.getAuthentication().getPrincipal())) {
                        return Mono.empty();
                    }
                    return Mono.just((String) context.getAuthentication().getPrincipal());
                });
    }

    @GetMapping("/{brandName}/comments")
    public Flux<BrandReview> getBrandComments(@PathVariable String brandName) {
        log.info("[CTRL] Fetching comments for brand: {}", brandName);
        return brandReviewRepository.findByBrandNameOrderByCreatedAtDesc(brandName);
    }

    /**
     * Only the comment text is taken from the request. The ID, author and date
     * are set here, so a client cannot overwrite another person's review.
     */
    @PostMapping("/{brandName}/comments")
    public Mono<BrandReview> addBrandComment(@PathVariable String brandName, @RequestBody Map<String, Object> body) {
        Object raw = body == null ? null : body.get("comment");
        String comment = raw instanceof String text ? text.strip() : "";
        if (comment.isEmpty() || comment.length() > MAX_COMMENT_LENGTH || comment.indexOf('\0') >= 0) {
            return Mono.error(new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "comment must be 1-" + MAX_COMMENT_LENGTH + " characters"));
        }
        return getAuthenticatedUserId()
                .switchIfEmpty(Mono.error(new ResponseStatusException(HttpStatus.UNAUTHORIZED)))
                .flatMap(userId -> brandReviewRepository.save(BrandReview.builder()
                        .brandName(brandName)
                        .userId(userId)
                        .comment(comment)
                        .createdAt(LocalDateTime.now())
                        .build()));
    }

    @PreAuthorize("hasRole('ADMIN')")
    @DeleteMapping("/{brandName}/comments/{commentId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public Mono<Void> deleteBrandComment(@PathVariable String brandName, @PathVariable String commentId) {
        return brandReviewRepository.findById(commentId)
                .filter(review -> brandName.equals(review.getBrandName()))
                .switchIfEmpty(Mono.error(new ResponseStatusException(HttpStatus.NOT_FOUND)))
                .flatMap(review -> {
                    log.info("[ADMIN] Deleted review {} for brand {}", commentId, brandName);
                    return brandReviewRepository.delete(review);
                });
    }

    /* ---------------- Brand reviews: one star rating and one written review per shopper ---------------- */

    /**
     * The brand's shopper rating (average, count and spread of 1-5 stars) and its written reviews,
     * newest first. For a signed-in shopper, "mine" is their own rating and review. User ids and
     * emails are never returned.
     */
    @GetMapping("/{brandName}/reviews")
    public Mono<Map<String, Object>> getReviews(@PathVariable String brandName) {
        String brand = checkBrand(brandName);
        Pattern exact = BrandRatingService.exact(brand);
        Mono<List<BrandRating>> ratings = mongo.find(Query.query(Criteria.where("ratingKey").regex(exact)), BrandRating.class).collectList();
        Mono<List<BrandReview>> texts = mongo.find(Query.query(Criteria.where("brandName").regex(exact))
                .with(Sort.by(Sort.Direction.DESC, "createdAt")), BrandReview.class).collectList();
        return Mono.zip(getAuthenticatedUserId().defaultIfEmpty(""), ratings, texts)
                .map(t -> summary(brand, t.getT1(), t.getT2(), t.getT3()));
    }

    /** Saves the shopper's stars (required) and, when "comment" is sent, their written review ("" removes it). */
    @PostMapping("/{brandName}/reviews")
    public Mono<Map<String, Object>> saveReview(@PathVariable String brandName, @RequestBody Map<String, Object> body) {
        String brand = checkBrand(brandName);
        Object stars = body == null ? null : body.get("rating");
        if (!(stars instanceof Number n) || n.doubleValue() != Math.rint(n.doubleValue()) || n.intValue() < 1 || n.intValue() > 5) {
            return Mono.error(new ResponseStatusException(HttpStatus.BAD_REQUEST, "rating must be a whole number from 1 to 5"));
        }
        int rating = n.intValue();
        boolean hasComment = body.containsKey("comment");
        Object raw = body.get("comment");
        if (hasComment && raw != null && !(raw instanceof String)) {
            return Mono.error(new ResponseStatusException(HttpStatus.BAD_REQUEST, "comment must be text"));
        }
        String comment = raw instanceof String text ? text.strip() : "";
        if (comment.length() > MAX_COMMENT_LENGTH || comment.indexOf('\0') >= 0) {
            return Mono.error(new ResponseStatusException(HttpStatus.BAD_REQUEST, "comment must be at most " + MAX_COMMENT_LENGTH + " characters"));
        }
        String author = cleanAuthor(body.get("authorName"));
        return getAuthenticatedUserId()
                .switchIfEmpty(Mono.error(new ResponseStatusException(HttpStatus.UNAUTHORIZED)))
                .flatMap(userId -> ratingService.rate(userId, brand, rating)
                        .then(hasComment ? saveText(userId, brand, comment, author) : Mono.<Void>empty())
                        .then(getReviews(brand)));
    }

    /** Takes back the shopper's own rating and review of this brand. */
    @DeleteMapping("/{brandName}/reviews/mine")
    public Mono<Map<String, Object>> deleteMyReview(@PathVariable String brandName) {
        String brand = checkBrand(brandName);
        return getAuthenticatedUserId()
                .switchIfEmpty(Mono.error(new ResponseStatusException(HttpStatus.UNAUTHORIZED)))
                .flatMap(userId -> ratingService.unrate(userId, brand)
                        .then(mongo.remove(Query.query(Criteria.where("userId").is(userId)
                                .and("brandName").regex(BrandRatingService.exact(brand))), BrandReview.class))
                        .then(getReviews(brand)));
    }

    private Mono<Void> saveText(String userId, String brand, String comment, String author) {
        Query theirs = Query.query(Criteria.where("userId").is(userId).and("brandName").regex(BrandRatingService.exact(brand)))
                .with(Sort.by(Sort.Direction.DESC, "createdAt"));
        LocalDateTime now = LocalDateTime.now();
        return mongo.find(theirs, BrandReview.class).collectList().flatMap(existing -> {
            if (comment.isEmpty()) return existing.isEmpty() ? Mono.<Void>empty() : mongo.remove(existing.get(0)).then();
            if (existing.isEmpty()) {
                return mongo.save(BrandReview.builder().brandName(brand).userId(userId).comment(comment)
                        .authorName(author).createdAt(now).updatedAt(now).build()).then();
            }
            BrandReview latest = existing.get(0);
            latest.setComment(comment);
            if (author != null) latest.setAuthorName(author);
            latest.setUpdatedAt(now);
            return mongo.save(latest).then();
        });
    }

    static Map<String, Object> summary(String brand, String me, List<BrandRating> ratings, List<BrandReview> texts) {
        // One rating per shopper; if an old one exists under another spelling, the newest counts.
        Map<String, Integer> stars = new HashMap<>();
        Map<String, Instant> when = new HashMap<>();
        for (BrandRating r : ratings) {
            if (r.getUserId() == null || r.getRating() < 1 || r.getRating() > 5) continue;
            Instant at = r.getUpdatedAt() == null ? Instant.EPOCH : r.getUpdatedAt();
            Instant seen = when.get(r.getUserId());
            if (seen == null || at.isAfter(seen)) {
                stars.put(r.getUserId(), r.getRating());
                when.put(r.getUserId(), at);
            }
        }
        int[] spread = new int[6];
        long sum = 0;
        for (int v : stars.values()) { spread[v]++; sum += v; }
        int count = stars.size();

        List<Map<String, Object>> reviews = new ArrayList<>();
        Map<String, Object> mine = null;
        for (BrandReview r : texts) {
            if (r.getComment() == null || r.getComment().isBlank()) continue;
            boolean own = !me.isEmpty() && me.equals(r.getUserId());
            Map<String, Object> row = new LinkedHashMap<>();
            row.put("id", r.getId());
            row.put("rating", stars.get(r.getUserId()));
            row.put("comment", r.getComment());
            row.put("authorName", r.getAuthorName());
            row.put("createdAt", r.getCreatedAt());
            row.put("updatedAt", r.getUpdatedAt());
            row.put("mine", own);
            if (own && mine == null) mine = row;
            if (reviews.size() < MAX_REVIEWS_SHOWN) reviews.add(row);
        }
        if (mine == null && !me.isEmpty() && stars.containsKey(me)) {
            mine = new LinkedHashMap<>();
            mine.put("rating", stars.get(me));
        }
        Map<String, Object> spreadOut = new LinkedHashMap<>();
        for (int s = 5; s >= 1; s--) spreadOut.put(String.valueOf(s), spread[s]);

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("brand", brand);
        out.put("average", count == 0 ? null : Math.round(sum * 100.0 / count) / 100.0);
        out.put("count", count);
        out.put("spread", spreadOut);
        out.put("reviewCount", (int) texts.stream().filter(r -> r.getComment() != null && !r.getComment().isBlank()).count());
        out.put("reviews", reviews);
        out.put("mine", mine);
        return out;
    }

    static String checkBrand(String brandName) {
        String brand = brandName == null ? "" : brandName.strip();
        if (brand.isEmpty() || brand.length() > 80) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "brand is required");
        return brand;
    }

    /** A display name like "Raman G.": plain text, at most 40 characters, or null. */
    static String cleanAuthor(Object raw) {
        if (!(raw instanceof String text)) return null;
        String name = text.replaceAll("[\\p{Cntrl}<>]", "").replaceAll("\\s+", " ").strip();
        if (name.isEmpty()) return null;
        return name.length() > MAX_AUTHOR_LENGTH ? name.substring(0, MAX_AUTHOR_LENGTH).strip() : name;
    }
}
