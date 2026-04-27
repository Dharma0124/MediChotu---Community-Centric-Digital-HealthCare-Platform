package com.myapps.healthcare.config;

import com.myapps.healthcare.repository.TokenBlacklistRepository;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.lang.NonNull;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.User;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.web.authentication.WebAuthenticationDetailsSource;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import com.myapps.healthcare.security.JwtService;

import java.io.IOException;
import java.util.List;

@Component
@RequiredArgsConstructor
public class JwtAuthenticationFilter extends OncePerRequestFilter {

    private final JwtService jwtService;
    private final TokenBlacklistRepository tokenBlacklistRepository;

    /**
     * Skip JWT validation entirely for public/auth endpoints.
     * Without this, an expired token in the Authorization header
     * causes a 401 even on permitAll() paths like /api/auth/login.
     */
    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        String path = request.getServletPath();
        // change-password requires a valid JWT — do NOT skip it
        if (path.equals("/auth/change-password")) {
            return false;
        }
        // Skip JWT for public endpoints (auth, public data, actuator, error, file serving)
        // NOTE: context-path=/api is stripped before filter, so no /api prefix
        return path.startsWith("/auth/")
            || path.startsWith("/public/")
            || path.startsWith("/actuator/")
            || (request.getMethod().equals("GET") && path.startsWith("/files/"))
            || (request.getMethod().equals("GET") && path.startsWith("/uploads/"))
            || path.equals("/error");
    }

    @Override
    protected void doFilterInternal(
            @NonNull HttpServletRequest request,
            @NonNull HttpServletResponse response,
            @NonNull FilterChain filterChain
    ) throws ServletException, IOException {
        
        final String authHeader = request.getHeader("Authorization");
        
        if (authHeader == null || !authHeader.startsWith("Bearer ")) {
            filterChain.doFilter(request, response);
            return;
        }

        try {
            final String jwt = authHeader.substring(7);
            final String userEmail = jwtService.extractUsername(jwt);

            if (userEmail != null && SecurityContextHolder.getContext().getAuthentication() == null) {
                
                // Check if token is blacklisted (logout)
                String jti = jwtService.extractJti(jwt);
                if (jti != null && tokenBlacklistRepository.existsByJti(jti)) {
                    response.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
                    response.setContentType("application/json");
                    response.getWriter().write("{\"status\":\"UNAUTHORIZED\",\"message\":\"Token has been revoked\"}");
                    return;
                }

                // Extract role from JWT claims — no DB lookup needed
                String role = jwtService.extractRole(jwt);
                String authority = (role != null && !role.isBlank()) ? "ROLE_" + role : "ROLE_UNKNOWN";

                UserDetails userDetails = new User(
                        userEmail,
                        "", // password not needed for token-based auth
                        List.of(new SimpleGrantedAuthority(authority))
                );

                if (jwtService.isTokenValid(jwt, userDetails)) {
                    
                    UsernamePasswordAuthenticationToken authToken = new UsernamePasswordAuthenticationToken(
                            userDetails,
                            null,
                            userDetails.getAuthorities()
                    );
                    authToken.setDetails(
                            new WebAuthenticationDetailsSource().buildDetails(request)
                    );
                    
                    SecurityContextHolder.getContext().setAuthentication(authToken);
                }
            }
        } catch (io.jsonwebtoken.ExpiredJwtException e) {
            response.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
            response.setContentType("application/json");
            response.getWriter().write("{\"status\":\"UNAUTHORIZED\",\"message\":\"Token has expired\"}");
            return;
        } catch (io.jsonwebtoken.JwtException | IllegalArgumentException e) {
            response.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
            response.setContentType("application/json");
            response.getWriter().write("{\"status\":\"UNAUTHORIZED\",\"message\":\"Invalid token\"}");
            return;
        }
        filterChain.doFilter(request, response);
    }
}