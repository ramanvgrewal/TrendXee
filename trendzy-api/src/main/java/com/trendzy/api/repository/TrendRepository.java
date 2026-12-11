package com.trendzy.api.repository;

import com.trendzy.api.model.Trend;
import org.springframework.data.mongodb.repository.ReactiveMongoRepository;
import org.springframework.data.mongodb.repository.Query;
import org.springframework.stereotype.Repository;
import reactor.core.publisher.Flux;

import java.util.List;

@Repository
public interface TrendRepository extends ReactiveMongoRepository<Trend, String> {

    String VISIBLE = "'taxonomyReview': { '$ne': true }, 'taxonomyDuplicateOf': null, 'active': { '$ne': false }, '$or': [ { 'enrichmentStatus': 'COMPLETED' }, { 'enrichmentStatus': { '$in': ['PARTIAL', 'AWAITING_UNDERDOG', 'PENDING', 'IN_PROGRESS', 'PROCESSING', 'FAILED'] }, 'signalProducts.underdog.shopUrl': { '$type': 'string', '$ne': '' }, 'signalProducts.underdog.imageUrl': { '$type': 'string', '$ne': '' } } ]";
    // Normalize in Mongo before pagination, including older documents without audience.
    String AUDIENCE_VALUE = "{ '$toUpper': { '$trim': { 'input': { '$convert': { 'input': '$signalProducts.underdog.audience', 'to': 'string', 'onError': '', 'onNull': '' } } } } }";
    String EFFECTIVE_AUDIENCE = "{ '$cond': [ { '$eq': ['$signalProducts.underdog.audienceSource', 'default:unknown-as-unisex'] }, 'UNKNOWN', " + AUDIENCE_VALUE + " ] }";


    /** Never hydrate large scraper pools/marketplace stories to revalidate an outfit. */
    @Query(value = "{ '_id': { '$in': ?0 } }", fields = "{ 'category': 1, 'subcategory': 1, 'indianUnderdogBrand': 1, 'taxonomyReview': 1, 'taxonomyDuplicateOf': 1, 'active': 1, 'enrichmentStatus': 1, 'signalProducts.underdog': 1 }")
    Flux<Trend> findCurrentOutfitMembers(List<String> ids);
}
