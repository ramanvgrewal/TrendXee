package com.trendzy.api.repository;

import com.trendzy.api.model.ArchivedPiece;
import org.springframework.data.mongodb.repository.ReactiveMongoRepository;
import reactor.core.publisher.Flux;

public interface ArchivedPieceRepository extends ReactiveMongoRepository<ArchivedPiece, String> {
    Flux<ArchivedPiece> findByUserIdOrderByArchivedAtDesc(String userId);
}
