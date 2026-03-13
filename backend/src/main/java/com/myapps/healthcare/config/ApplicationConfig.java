package com.myapps.healthcare.config;

import com.myapps.healthcare.repository.DoctorRepository;
import com.myapps.healthcare.repository.PatientRepository;
import com.myapps.healthcare.repository.ReceptionistRepository;
import com.myapps.healthcare.security.SecurityAdapters; // Import the new file
import lombok.RequiredArgsConstructor;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.AuthenticationProvider;
import org.springframework.security.authentication.dao.DaoAuthenticationProvider;
import org.springframework.security.config.annotation.authentication.configuration.AuthenticationConfiguration;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;

@Configuration
@RequiredArgsConstructor
public class ApplicationConfig {

    private final PatientRepository patientRepository;
    private final DoctorRepository doctorRepository;       
    private final ReceptionistRepository receptionistRepository; 

    @Bean
    public UserDetailsService userDetailsService() {
        return username -> {
            // 1. Try Patient
            var patient = patientRepository.findByEmail(username);
            if (patient.isPresent()) {
                return patient.get(); // Patient implements UserDetails directly
            }

            // 2. Try Doctor
            var doctor = doctorRepository.findByEmail(username);
            if (doctor.isPresent()) {
                // Use the new public Adapter
                return new SecurityAdapters.DoctorAdapter(doctor.get());
            }

            // 3. Try Receptionist
            var receptionist = receptionistRepository.findByEmail(username);
            if (receptionist.isPresent()) {
                // Use the new public Adapter
                return new SecurityAdapters.ReceptionistAdapter(receptionist.get());
            }

            throw new UsernameNotFoundException("User not found");
        };
    }

    @Bean
    public AuthenticationProvider authenticationProvider() {
        DaoAuthenticationProvider authProvider = new DaoAuthenticationProvider();
        authProvider.setUserDetailsService(userDetailsService());
        authProvider.setPasswordEncoder(passwordEncoder());
        return authProvider;
    }

    @Bean
    public AuthenticationManager authenticationManager(AuthenticationConfiguration config) throws Exception {
        return config.getAuthenticationManager();
    }

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }
}