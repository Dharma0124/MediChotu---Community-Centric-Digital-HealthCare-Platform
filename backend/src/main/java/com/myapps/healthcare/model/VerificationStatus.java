package com.myapps.healthcare.model;

/**
 * Verification status for hospitals.
 * Hospitals start as PENDING and must be verified by an admin.
 */
public enum VerificationStatus {
    PENDING,
    VERIFIED,
    REJECTED
}
