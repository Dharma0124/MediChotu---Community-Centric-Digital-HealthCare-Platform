package com.myapps.healthcare.security;

import com.myapps.healthcare.model.Doctor;
import com.myapps.healthcare.model.Patient;
import com.myapps.healthcare.model.Receptionist;
import com.myapps.healthcare.repository.DoctorRepository;
import com.myapps.healthcare.repository.PatientRepository;
import com.myapps.healthcare.repository.ReceptionistRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.userdetails.User;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
// Disabled: ApplicationConfig.userDetailsService() @Bean is the active provider.
// This class is kept for reference but not registered as a Spring bean.
// import org.springframework.stereotype.Service;

import java.util.Collections;
import java.util.Optional;
import org.springframework.security.core.authority.SimpleGrantedAuthority;

// @Service  — DISABLED to avoid duplicate UserDetailsService bean conflict
@RequiredArgsConstructor
public class CustomUserDetailsService implements UserDetailsService {

    private final ReceptionistRepository receptionistRepository;
    private final DoctorRepository doctorRepository;
    private final PatientRepository patientRepository;

    @Override
    public UserDetails loadUserByUsername(String email) throws UsernameNotFoundException {
        System.out.println("--- LOGIN ATTEMPT: " + email + " ---");

        // 1. Check Receptionist
        Optional<Receptionist> receptionist = receptionistRepository.findByEmail(email);
        if (receptionist.isPresent()) {
            return new User(receptionist.get().getEmail(), receptionist.get().getPassword(),
                    Collections.singletonList(new SimpleGrantedAuthority("ROLE_RECEPTIONIST")));
        }

        // 2. Check Doctor
        Optional<Doctor> doctor = doctorRepository.findByEmail(email);
        if (doctor.isPresent()) {
            return new User(doctor.get().getEmail(), doctor.get().getPassword(),
                    Collections.singletonList(new SimpleGrantedAuthority("ROLE_DOCTOR")));
        }

        // 3. Check Patient
        Optional<Patient> patient = patientRepository.findByEmail(email);
        if (patient.isPresent()) {
            return new User(patient.get().getEmail(), patient.get().getPassword(),
                    Collections.singletonList(new SimpleGrantedAuthority("ROLE_PATIENT")));
        }

        System.out.println("User NOT FOUND in any collection.");
        throw new UsernameNotFoundException("User not found with email: " + email);
    }
}