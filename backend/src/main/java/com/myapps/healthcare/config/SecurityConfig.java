package com.myapps.healthcare.config;

import lombok.RequiredArgsConstructor;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.security.web.header.writers.ReferrerPolicyHeaderWriter;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import org.springframework.beans.factory.annotation.Value;
import java.util.Arrays;
import java.util.List;

@Configuration
@EnableWebSecurity
@RequiredArgsConstructor
public class SecurityConfig {

    private final JwtAuthenticationFilter jwtAuthFilter;
    private final RateLimitingFilter rateLimitingFilter;

    @Value("${cors.allowed-origins:http://localhost:5173,http://127.0.0.1:5173}")
    private String allowedOrigins;

    @Bean
    CorsConfigurationSource corsConfigurationSource() {
        CorsConfiguration configuration = new CorsConfiguration();
        // Parse CORS origins and trim whitespace
        List<String> origins = Arrays.stream(allowedOrigins.split(","))
            .map(String::trim)
            .filter(s -> !s.isEmpty())
            .toList();
        configuration.setAllowedOrigins(origins);
        configuration.setAllowedMethods(Arrays.asList("GET", "POST", "PUT", "DELETE", "OPTIONS", "PATCH"));
        configuration.setAllowedHeaders(List.of("*"));
        configuration.setExposedHeaders(List.of("Authorization", "Content-Type"));
        configuration.setAllowCredentials(true);
        configuration.setMaxAge(3600L); // Cache preflight for 1 hour
        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", configuration);
        return source;
    }

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
        http
            .cors(cors -> cors.configurationSource(corsConfigurationSource()))
            .csrf(csrf -> csrf.disable()) // Stateless JWT — no CSRF needed
            .headers(headers -> headers
                .contentTypeOptions(Customizer.withDefaults())   // X-Content-Type-Options: nosniff
                .frameOptions(frame -> frame.deny())             // X-Frame-Options: DENY
                .httpStrictTransportSecurity(hsts -> hsts
                    .includeSubDomains(true)
                    .maxAgeInSeconds(31536000))                   // HSTS: 1 year
                .referrerPolicy(referrer -> referrer
                    .policy(ReferrerPolicyHeaderWriter.ReferrerPolicy.STRICT_ORIGIN_WHEN_CROSS_ORIGIN))
                .permissionsPolicy(permissions -> permissions
                    .policy("camera=(), microphone=(), geolocation=()"))
            )
            .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .formLogin(form -> form.disable())
            .httpBasic(basic -> basic.disable())
            .authorizeHttpRequests(auth -> auth
                // 1. Allow Pre-flight checks
                .requestMatchers(HttpMethod.OPTIONS, "/**").permitAll()
                
                // 2. Allow Actuator (Health checks for Render/Kubernetes)
                .requestMatchers("/api/actuator/**").permitAll()
                
                // 3. Allow Authentication (Login, Register, Password Recovery)
                .requestMatchers("/api/auth/login", "/api/auth/register/**").permitAll()
                .requestMatchers("/api/auth/verify-email", "/api/auth/resend-verification").permitAll()
                .requestMatchers("/api/auth/forgot-password", "/api/auth/reset-password").permitAll()
                .requestMatchers("/api/auth/refresh", "/api/auth/logout").permitAll()
                
                // 4. Allow Public Data (Hospitals, Doctors List)
                .requestMatchers("/api/public/**").permitAll()

                // 5. File serving is public; upload requires auth
                .requestMatchers(HttpMethod.GET, "/api/files/**").permitAll()
                .requestMatchers(HttpMethod.POST, "/api/files/upload").authenticated()
                
                // 6. Profile pictures - public GET access for frontend display
                .requestMatchers(HttpMethod.GET, "/api/uploads/profile-pictures/**").permitAll()
                .requestMatchers(HttpMethod.POST, "/api/uploads/**").authenticated()
                
                // 7. Admin endpoints: require JWT auth + X-Admin-Key header in controller
                .requestMatchers("/api/admin/**").authenticated()
                
                // 8. Allow Error Page
                .requestMatchers("/error").permitAll()
                
                // 9. Role-based access control — strict per resource
                .requestMatchers("/api/hospital/**").hasRole("RECEPTIONIST")
                .requestMatchers("/api/doctor/**").hasRole("DOCTOR")
                .requestMatchers("/api/patient/**").hasRole("PATIENT")

                // 10. Appointments — only PATIENT can book/cancel/reschedule; DOCTOR/RECEPTIONIST can confirm/complete
                .requestMatchers(HttpMethod.POST, "/api/appointments/book").hasRole("PATIENT")
                .requestMatchers(HttpMethod.PUT, "/api/appointments/*/cancel").hasRole("PATIENT")
                .requestMatchers(HttpMethod.PUT, "/api/appointments/*/reschedule").hasRole("PATIENT")
                .requestMatchers(HttpMethod.GET, "/api/appointments/patient/**").hasRole("PATIENT")
                .requestMatchers(HttpMethod.PUT, "/api/appointments/*/confirm").hasAnyRole("DOCTOR", "RECEPTIONIST")
                .requestMatchers(HttpMethod.PUT, "/api/appointments/*/complete").hasAnyRole("DOCTOR", "RECEPTIONIST")
                .requestMatchers(HttpMethod.GET, "/api/appointments/doctor/**").hasAnyRole("DOCTOR", "RECEPTIONIST")

                // 11. Reviews — patients submit, anyone authenticated can view
                .requestMatchers(HttpMethod.POST, "/api/reviews/add").hasRole("PATIENT")
                .requestMatchers(HttpMethod.GET, "/api/reviews/**").authenticated()

                // 12. Chat — only patients
                .requestMatchers("/api/chat/**").hasRole("PATIENT")

                // 13. Notifications — must be authenticated (ownership enforced in controller)
                .requestMatchers("/api/notifications/**").authenticated()
                
                // 14. Everything else requires a valid Token
                .anyRequest().authenticated()
            )
            .addFilterBefore(rateLimitingFilter, UsernamePasswordAuthenticationFilter.class)
            .addFilterBefore(jwtAuthFilter, UsernamePasswordAuthenticationFilter.class);

        return http.build();
    }
}