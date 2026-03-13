package com.myapps.healthcare.config;

import org.springframework.cache.annotation.EnableCaching;
import org.springframework.context.annotation.Configuration;

/**
 * MongoDB + caching configuration.
 * MongoTransactionManager intentionally omitted — Atlas connections
 * with flaky SSL reject the extra session handshake it requires.
 * The @Transactional annotations on services are no-ops without it
 * (same behavior as before Phase 1).
 */
@Configuration
@EnableCaching
public class MongoConfig {
}
