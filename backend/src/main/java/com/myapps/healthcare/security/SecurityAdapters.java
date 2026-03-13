package com.myapps.healthcare.security;

import com.myapps.healthcare.model.Doctor;
import com.myapps.healthcare.model.Receptionist;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.userdetails.UserDetails;

import java.util.Collection;
import java.util.List;

public class SecurityAdapters {

    @RequiredArgsConstructor
    public static class DoctorAdapter implements UserDetails {
        private final Doctor doctor;

        @Override
        public Collection<? extends GrantedAuthority> getAuthorities() {
            return List.of(new SimpleGrantedAuthority("ROLE_DOCTOR"));
        }

        @Override
        public String getPassword() {
            return doctor.getPassword();
        }

        @Override
        public String getUsername() {
            return doctor.getEmail();
        }

        @Override
        public boolean isAccountNonExpired() { return true; }

        @Override
        public boolean isAccountNonLocked() { return true; }

        @Override
        public boolean isCredentialsNonExpired() { return true; }

        @Override
        public boolean isEnabled() { return true; }
    }

    @RequiredArgsConstructor
    public static class ReceptionistAdapter implements UserDetails {
        private final Receptionist receptionist;

        @Override
        public Collection<? extends GrantedAuthority> getAuthorities() {
            return List.of(new SimpleGrantedAuthority("ROLE_RECEPTIONIST"));
        }

        @Override
        public String getPassword() {
            return receptionist.getPassword();
        }

        @Override
        public String getUsername() {
            return receptionist.getEmail();
        }

        @Override
        public boolean isAccountNonExpired() { return true; }

        @Override
        public boolean isAccountNonLocked() { return true; }

        @Override
        public boolean isCredentialsNonExpired() { return true; }

        @Override
        public boolean isEnabled() { return true; }
    }
}