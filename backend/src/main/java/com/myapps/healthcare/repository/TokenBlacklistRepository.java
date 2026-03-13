package com.myapps.healthcare.repository;

import com.myapps.healthcare.model.TokenBlacklist;
import org.springframework.data.mongodb.repository.MongoRepository;

public interface TokenBlacklistRepository extends MongoRepository<TokenBlacklist, String> {
    boolean existsByJti(String jti);
}
