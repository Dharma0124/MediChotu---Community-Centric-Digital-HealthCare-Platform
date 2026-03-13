package com.myapps.healthcare.repository;

import com.myapps.healthcare.model.Receptionist;
import org.springframework.data.mongodb.repository.MongoRepository;
import java.util.Optional;

public interface ReceptionistRepository extends MongoRepository<Receptionist, String> {
    Optional<Receptionist> findByEmail(String email);
}