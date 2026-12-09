package com.trendzy.api.controller;

import com.trendzy.api.model.ArchivedTrend;
import com.trendzy.api.model.ArchivedPiece;
import com.trendzy.api.repository.ArchivedPieceRepository;
import com.trendzy.api.repository.ArchivedTrendRepository;
import com.trendzy.api.repository.TrendRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.security.core.context.ReactiveSecurityContextHolder;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import reactor.core.publisher.Flux;
import reactor.core.publisher.Mono;

import java.time.LocalDateTime;
import java.time.Instant;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v2/archive")
@RequiredArgsConstructor
@Slf4j
public class ArchiveController {

    private final ArchivedTrendRepository archivedTrendRepository;
    private final TrendRepository trendRepository;
    private final ArchivedPieceRepository archivedPieceRepository;
    private final EditController catalogue;

    private Mono<String> getAuthenticatedUserId() {
        return ReactiveSecurityContextHolder.getContext()
                .flatMap(context -> {
                    if (context.getAuthentication() == null || !context.getAuthentication().isAuthenticated() || "anonymousUser".equals(context.getAuthentication().getPrincipal())) {
                        return Mono.error(new ResponseStatusException(HttpStatus.UNAUTHORIZED, "User not authenticated"));
                    }
                    return Mono.just((String) context.getAuthentication().getPrincipal());
                });
    }

    private String getProductIdentifier(com.trendzy.api.model.Trend trend) {
        if (trend == null || trend.getSignalProducts() == null) return "";
        if (trend.getSignalProducts().getUnderdog() != null && trend.getSignalProducts().getUnderdog().getTitle() != null) {
            return trend.getSignalProducts().getUnderdog().getTitle();
        }
        return trend.getTrendName();
    }

    @GetMapping("/trends")
    public Flux<ArchivedTrend> getArchivedTrends() {
        return getAuthenticatedUserId()
                .flatMapMany(userId -> archivedTrendRepository.findByUserIdOrderByArchivedAtDesc(userId));
    }

    @PostMapping("/trends/{trendId}")
    public Mono<ArchivedTrend> archiveTrend(@PathVariable String trendId) {
        return getAuthenticatedUserId()
                .flatMap(userId -> trendRepository.findById(trendId)
                        .switchIfEmpty(Mono.error(new ResponseStatusException(HttpStatus.NOT_FOUND, "Trend not found")))
                        .flatMap(currentTrend -> {
                            String currentIdStr = getProductIdentifier(currentTrend);
                            return archivedTrendRepository.findByUserIdAndOriginalTrendId(userId, trendId)
                                    .filter(at -> getProductIdentifier(at.getTrendSnapshot()).equals(currentIdStr))
                                    .next()
                                    .switchIfEmpty(Mono.defer(() -> {
                                        ArchivedTrend archivedTrend = ArchivedTrend.builder()
                                                .userId(userId)
                                                .originalTrendId(trendId)
                                                .trendSnapshot(currentTrend)
                                                .archivedAt(LocalDateTime.now())
                                                .build();
                                        log.info("[ARCHIVE] User {} archived trend {} with product '{}'", userId, trendId, currentIdStr);
                                        return archivedTrendRepository.save(archivedTrend);
                                    }));
                        }));
    }

    @DeleteMapping("/trends/{trendId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public Mono<Void> unarchiveTrend(@PathVariable String trendId) {
        return getAuthenticatedUserId()
                .flatMap(userId -> trendRepository.findById(trendId)
                        .flatMap(currentTrend -> {
                            String currentIdStr = getProductIdentifier(currentTrend);
                            return archivedTrendRepository.findByUserIdAndOriginalTrendId(userId, trendId)
                                    .filter(at -> getProductIdentifier(at.getTrendSnapshot()).equals(currentIdStr))
                                    .flatMap(at -> {
                                        log.info("[ARCHIVE] User {} unarchived trend {} with product '{}'", userId, trendId, currentIdStr);
                                        return archivedTrendRepository.delete(at);
                                    })
                                    .then();
                        })
                );
    }
    
    @GetMapping("/trends/{trendId}/status")
    public Mono<Boolean> getArchiveStatus(@PathVariable String trendId) {
        return getAuthenticatedUserId()
                .flatMap(userId -> trendRepository.findById(trendId)
                        .flatMap(currentTrend -> {
                            String currentIdStr = getProductIdentifier(currentTrend);
                            return archivedTrendRepository.findByUserIdAndOriginalTrendId(userId, trendId)
                                    .filter(at -> getProductIdentifier(at.getTrendSnapshot()).equals(currentIdStr))
                                    .hasElements();
                        })
                        .defaultIfEmpty(false)
                )
                .onErrorReturn(false);
    }

    @DeleteMapping("/trends/saved/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public Mono<Void> removeSavedTrend(@PathVariable String id) {
        return getAuthenticatedUserId().flatMap(userId -> archivedTrendRepository.findById(id)
                .filter(entry -> userId.equals(entry.getUserId()))
                .flatMap(archivedTrendRepository::delete));
    }

    public record PieceRequest(String brand, String productKey) {}

    @GetMapping("/pieces")
    public Flux<ArchivedPiece> pieces() {
        return getAuthenticatedUserId().flatMapMany(archivedPieceRepository::findByUserIdOrderByArchivedAtDesc);
    }

    @PostMapping("/pieces")
    public Mono<ArchivedPiece> savePiece(@RequestBody PieceRequest request) {
        String key = required(request.productKey(), 500);
        String brand = required(request.brand(), 80);
        return getAuthenticatedUserId().flatMap(userId -> {
            String id = pieceId(userId, key);
            return archivedPieceRepository.findById(id).switchIfEmpty(Mono.defer(() -> catalogue.brand(brand)
                    .flatMap(page -> cataloguePiece(page, userId, id, key))
                    .flatMap(archivedPieceRepository::insert)
                    .onErrorResume(DuplicateKeyException.class, error -> archivedPieceRepository.findById(id))));
        });
    }

    @DeleteMapping("/pieces")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public Mono<Void> removePiece(@RequestParam String key) {
        String productKey = required(key, 500);
        return getAuthenticatedUserId().flatMap(userId -> archivedPieceRepository.deleteById(pieceId(userId, productKey)));
    }

    @SuppressWarnings("unchecked")
    private static Mono<ArchivedPiece> cataloguePiece(Map<String, Object> page, String userId, String id, String key) {
        for (var group : (List<Map<String, Object>>) page.get("groups")) {
            for (var product : (List<Map<String, Object>>) group.get("products")) {
                if (!(product.get("shopUrl") instanceof String url) || !EditController.productKey(url).equals(key)) continue;
                return Mono.just(new ArchivedPiece(id, userId, key, (String) page.get("brand"),
                        (String) group.get("category"), (String) group.get("subcategory"), product, Instant.now()));
            }
        }
        return Mono.error(new ResponseStatusException(HttpStatus.NOT_FOUND, "Catalogue piece not found"));
    }

    private static String required(String value, int maxLength) {
        if (value == null || value.isBlank() || value.length() > maxLength || value.indexOf('\0') >= 0)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid catalogue piece");
        return value.trim();
    }

    private static String pieceId(String userId, String key) {
        byte[] identity = (userId.length() + ":" + userId + key).getBytes(StandardCharsets.UTF_8);
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(identity));
        } catch (NoSuchAlgorithmException error) {
            throw new IllegalStateException(error);
        }
    }
}
