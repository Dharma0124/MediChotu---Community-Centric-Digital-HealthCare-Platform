package com.myapps.healthcare.service;

import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;

/**
 * Geocoding service using Nominatim (OpenStreetMap).
 * - Forward geocode: address → {lat, lng}
 * - Reverse geocode: {lat, lng} → display name
 * - In-memory cache with 24-hour TTL
 * - Rate-limited to 1 request/second (Nominatim policy)
 */
@Service
@Slf4j
public class GeocodingService {

    private static final String NOMINATIM_BASE = "https://nominatim.openstreetmap.org";
    private static final String USER_AGENT = "MediChotu-Healthcare/1.0";
    private static final long CACHE_TTL_MS = 24 * 60 * 60 * 1000L; // 24 hours

    private final HttpClient httpClient;
    private final ObjectMapper objectMapper;

    // Cache: key → {result, timestamp}
    private final ConcurrentHashMap<String, CacheEntry> cache = new ConcurrentHashMap<>();

    // Rate limiter: track last request time
    private volatile long lastRequestTime = 0;

    public GeocodingService() {
        this.httpClient = HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(10))
                .build();
        this.objectMapper = new ObjectMapper();
    }

    /**
     * Forward geocode: address string → coordinates.
     * Returns null if geocoding fails or no results found.
     */
    public double[] forwardGeocode(String address) {
        if (address == null || address.isBlank()) return null;

        String cacheKey = "fwd:" + address.trim().toLowerCase();
        CacheEntry cached = cache.get(cacheKey);
        if (cached != null && !cached.isExpired()) {
            return cached.coordinates;
        }

        try {
            respectRateLimit();
            String encoded = URLEncoder.encode(address.trim(), StandardCharsets.UTF_8);
            String url = NOMINATIM_BASE + "/search?format=json&limit=1&q=" + encoded;

            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create(url))
                    .header("User-Agent", USER_AGENT)
                    .GET()
                    .build();

            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());

            if (response.statusCode() == 200) {
                JsonNode results = objectMapper.readTree(response.body());
                if (results.isArray() && results.size() > 0) {
                    JsonNode first = results.get(0);
                    double lat = first.get("lat").asDouble();
                    double lon = first.get("lon").asDouble();
                    double[] coords = new double[]{lat, lon};
                    cache.put(cacheKey, new CacheEntry(coords, System.currentTimeMillis()));
                    return coords;
                }
            }
        } catch (Exception e) {
            log.warn("Forward geocoding failed for '{}': {}", address, e.getMessage());
        }
        return null;
    }

    /**
     * Reverse geocode: coordinates → display name.
     * Returns null if reverse geocoding fails.
     */
    public String reverseGeocode(double latitude, double longitude) {
        String cacheKey = "rev:" + latitude + "," + longitude;
        CacheEntry cached = cache.get(cacheKey);
        if (cached != null && !cached.isExpired()) {
            return cached.displayName;
        }

        try {
            respectRateLimit();
            String url = NOMINATIM_BASE + "/reverse?format=json&lat=" + latitude + "&lon=" + longitude;

            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create(url))
                    .header("User-Agent", USER_AGENT)
                    .GET()
                    .build();

            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());

            if (response.statusCode() == 200) {
                JsonNode result = objectMapper.readTree(response.body());
                if (result.has("display_name")) {
                    String displayName = result.get("display_name").asText();
                    CacheEntry entry = new CacheEntry(null, System.currentTimeMillis());
                    entry.displayName = displayName;
                    cache.put(cacheKey, entry);
                    return displayName;
                }
            }
        } catch (Exception e) {
            log.warn("Reverse geocoding failed for ({}, {}): {}", latitude, longitude, e.getMessage());
        }
        return null;
    }

    /**
     * Haversine distance between two geo-coordinates in kilometers.
     */
    public static double haversineKm(double lat1, double lng1, double lat2, double lng2) {
        final double R = 6371.0; // Earth radius in km
        double dLat = Math.toRadians(lat2 - lat1);
        double dLng = Math.toRadians(lng2 - lng1);
        double a = Math.sin(dLat / 2) * Math.sin(dLat / 2)
                + Math.cos(Math.toRadians(lat1)) * Math.cos(Math.toRadians(lat2))
                * Math.sin(dLng / 2) * Math.sin(dLng / 2);
        double c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
        return R * c;
    }

    /**
     * Validate latitude and longitude ranges.
     */
    public static boolean isValidCoordinate(Double lat, Double lng) {
        if (lat == null || lng == null) return false;
        if (lat < -90 || lat > 90) return false;
        if (lng < -180 || lng > 180) return false;
        // Reject (0, 0) — likely default/unset
        return !(lat == 0.0 && lng == 0.0);
    }

    // --- Rate limiter: ensure at least 1 second between requests ---
    private synchronized void respectRateLimit() {
        long now = System.currentTimeMillis();
        long elapsed = now - lastRequestTime;
        if (elapsed < 1000) {
            try {
                Thread.sleep(1000 - elapsed);
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
            }
        }
        lastRequestTime = System.currentTimeMillis();
    }

    // --- Cache entry ---
    private static class CacheEntry {
        double[] coordinates;
        String displayName;
        long timestamp;

        CacheEntry(double[] coordinates, long timestamp) {
            this.coordinates = coordinates;
            this.timestamp = timestamp;
        }

        boolean isExpired() {
            return (System.currentTimeMillis() - timestamp) > CACHE_TTL_MS;
        }
    }
}
