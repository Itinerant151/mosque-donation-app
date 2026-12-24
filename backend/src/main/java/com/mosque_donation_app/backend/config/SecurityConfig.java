package com.mosque_donation_app.backend.config;

import com.mosque_donation_app.backend.user.UserRepository;
import org.springframework.context.annotation.*;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.HttpStatusEntryPoint;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;

@Configuration
public class SecurityConfig {

    @Bean
    PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    SecurityFilterChain filterChain(HttpSecurity http, UserRepository users) throws Exception {
        return http
                .csrf(csrf -> csrf.disable())
                .cors(Customizer.withDefaults())
                .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .exceptionHandling(e -> e.authenticationEntryPoint(
                        new HttpStatusEntryPoint(HttpStatus.UNAUTHORIZED)))
                .authorizeHttpRequests(auth -> auth
                        .requestMatchers(HttpMethod.GET, "/api/campaigns",
                                "/api/campaigns/*/updates", "/api/mosques/*/public",
                                "/api/mosques/*/events",
                                "/api/donations/callback").permitAll()
                        .requestMatchers("/api/auth/register", "/api/auth/login",
                                "/api/auth/forgot-password", "/api/auth/reset-password",
                                "/api/mosques/register", "/admin.html", "/error").permitAll()
                        .requestMatchers(HttpMethod.GET, "/actuator/health/**").permitAll()
                        .requestMatchers("/api/admin/**").hasRole("GENERAL_ADMIN")
                        .requestMatchers(HttpMethod.POST, "/api/campaigns").hasRole("MOSQUE_ADMIN")
                        .requestMatchers(HttpMethod.GET, "/api/campaigns/mine").hasRole("MOSQUE_ADMIN")
                        .requestMatchers(HttpMethod.POST, "/api/campaigns/*/close").hasRole("MOSQUE_ADMIN")
                        .anyRequest().authenticated())
                .addFilterBefore(new TokenFilter(users), UsernamePasswordAuthenticationFilter.class)
                .build();
    }
}