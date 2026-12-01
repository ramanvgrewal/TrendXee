package com.trendzy.api.service;

import lombok.extern.slf4j.Slf4j;
import reactor.core.publisher.Mono;

import java.time.Duration;
import java.time.Instant;
import java.util.Comparator;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.function.Supplier;

/**
 * Stale-while-revalidate cache for read-only feeds that change once a week but take seconds to build.
 * A caller gets the last good value at once; a value older than {@code fresh} is rebuilt in the
 * background, and only one build per key runs at a time. Failed builds are not cached: the last good
 * value keeps being served, and a key with no value yet waits for its build.
 */
@Slf4j
public final class FeedCache {

    private record Entry(Object value, Instant at) {}

    private final Map<String, Entry> values = new ConcurrentHashMap<>();
    private final Map<String, Mono<Object>> building = new ConcurrentHashMap<>();
    private final Duration fresh;
    private final int maxEntries;

    public FeedCache(Duration fresh, int maxEntries) {
        this.fresh = fresh;
        this.maxEntries = maxEntries;
    }

    @SuppressWarnings("unchecked")
    public <T> Mono<T> get(String key, Supplier<Mono<T>> build) {
        Entry entry = values.get(key);
        if (entry != null) {
            if (entry.at().plus(fresh).isBefore(Instant.now())) {
                rebuild(key, build).subscribe(v -> { }, e -> log.warn("[FEEDS] Refresh of {} failed: {}", key, e.toString()));
            }
            return Mono.just((T) entry.value());
        }
        return (Mono<T>) rebuild(key, build);
    }

    /** The last good value without building one: empty until the first build has finished. */
    @SuppressWarnings("unchecked")
    public <T> Mono<T> peek(String key) {
        Entry entry = values.get(key);
        return entry == null ? Mono.empty() : Mono.just((T) entry.value());
    }

    /** Builds the value now (joining a build already running) and stores it when it succeeds. */
    @SuppressWarnings("unchecked")
    public <T> Mono<Object> rebuild(String key, Supplier<Mono<T>> build) {
        return building.computeIfAbsent(key, k -> Mono.defer(() -> (Mono<Object>) build.get())
                .doOnNext(value -> store(k, value))
                .doFinally(signal -> building.remove(k))
                .cache());
    }

    private void store(String key, Object value) {
        if (!values.containsKey(key) && values.size() >= maxEntries) {
            values.entrySet().stream()
                    .min(Comparator.comparing(e -> e.getValue().at()))
                    .ifPresent(oldest -> values.remove(oldest.getKey()));
        }
        values.put(key, new Entry(value, Instant.now()));
    }
}
