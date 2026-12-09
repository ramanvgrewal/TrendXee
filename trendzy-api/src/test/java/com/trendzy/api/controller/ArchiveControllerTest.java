package com.trendzy.api.controller;

import com.trendzy.api.model.ArchivedPiece;
import com.trendzy.api.model.ArchivedTrend;
import com.trendzy.api.repository.ArchivedPieceRepository;
import com.trendzy.api.repository.ArchivedTrendRepository;
import com.trendzy.api.repository.TrendRepository;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.ReactiveSecurityContextHolder;
import org.springframework.web.server.ResponseStatusException;
import reactor.core.publisher.Mono;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class ArchiveControllerTest {
    private static final String KEY = "store.in/products/jacket";
    private final ArchivedPieceRepository pieces = mock(ArchivedPieceRepository.class);
    private final ArchivedTrendRepository trends = mock(ArchivedTrendRepository.class);
    private final EditController catalogue = mock(EditController.class);
    private final ArchiveController controller = new ArchiveController(trends, mock(TrendRepository.class), pieces, catalogue);

    private static <T> T as(String user, Mono<T> action) {
        var auth = UsernamePasswordAuthenticationToken.authenticated(user, null, List.of());
        return action.contextWrite(ReactiveSecurityContextHolder.withAuthentication(auth)).block();
    }

    private void catalogueFor(String brand) {
        when(catalogue.brand(brand)).thenReturn(Mono.just(Map.of("brand", brand, "groups", List.of(
                Map.of("category", "OUTERWEAR", "subcategory", "Jackets",
                        "products", List.of(Map.of("title", "Black jacket", "shopUrl", "https://www.store.in/products/jacket?variant=4")))))));
    }

    @Test void canonicalPieceBelongsToTheAccountAndKeepsTheVerifiedSnapshot() {
        catalogueFor("Label");
        Map<String, ArchivedPiece> saved = new HashMap<>();
        when(pieces.findById(anyString())).thenAnswer(call -> Mono.justOrEmpty(saved.get(call.getArgument(0))));
        when(pieces.insert(any(ArchivedPiece.class))).thenAnswer(call -> {
            ArchivedPiece entry = call.getArgument(0);
            saved.put(entry.id(), entry);
            return Mono.just(entry);
        });
        when(pieces.deleteById(anyString())).thenAnswer(call -> {
            saved.remove(call.getArgument(0));
            return Mono.empty();
        });
        var request = new ArchiveController.PieceRequest("Label", KEY);
        var first = as("first", controller.savePiece(request));
        assertEquals(KEY, first.productKey());
        assertEquals("Black jacket", first.product().get("title"));
        assertEquals("Jackets", first.subcategory());
        assertEquals(first.id(), as("first", controller.savePiece(request)).id());
        var second = as("second", controller.savePiece(request));
        assertNotEquals(first.id(), second.id());
        as("first", controller.removePiece(KEY));
        assertFalse(saved.containsKey(first.id()));
        assertEquals(second, saved.get(second.id()));
        verify(pieces, times(2)).insert(any(ArchivedPiece.class));
    }

    @Test void unknownPieceAndSignedOutRequestsNeverCreateASnapshot() {
        catalogueFor("Label");
        when(pieces.findById(anyString())).thenReturn(Mono.empty());
        var request = new ArchiveController.PieceRequest("Label", "store.in/products/missing");
        assertEquals(404, assertThrows(ResponseStatusException.class, () -> as("user", controller.savePiece(request))).getStatusCode().value());
        assertEquals(401, assertThrows(ResponseStatusException.class, () -> as("anonymousUser", controller.savePiece(request))).getStatusCode().value());
        verify(pieces, never()).insert(any(ArchivedPiece.class));
    }

    @Test void aConcurrentInsertReturnsTheExistingSnapshot() {
        catalogueFor("Label");
        ArchivedPiece[] inserted = new ArchivedPiece[1];
        when(pieces.findById(anyString())).thenAnswer(call -> Mono.justOrEmpty(inserted[0]));
        when(pieces.insert(any(ArchivedPiece.class))).thenAnswer(call -> {
            inserted[0] = call.getArgument(0);
            return Mono.error(new DuplicateKeyException("already saved"));
        });
        assertEquals(KEY, as("user", controller.savePiece(new ArchiveController.PieceRequest("Label", KEY))).productKey());
    }

    @Test void legacySnapshotRemovalChecksOwnershipWithoutReadingTheCurrentTrend() {
        var entry = ArchivedTrend.builder().id("old-id").userId("owner").build();
        when(trends.findById("old-id")).thenReturn(Mono.just(entry));
        when(trends.delete(entry)).thenReturn(Mono.empty());
        as("different-user", controller.removeSavedTrend("old-id"));
        verify(trends, never()).delete(entry);
        as("owner", controller.removeSavedTrend("old-id"));
        verify(trends).delete(entry);
    }
}
