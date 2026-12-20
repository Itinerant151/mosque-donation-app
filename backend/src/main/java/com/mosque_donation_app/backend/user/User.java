package com.mosque_donation_app.backend.user;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "users")
public class User {


    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private String name;

    @Column(unique = true, nullable = false)
    private String email;

    private String passwordHash;

    @Enumerated(EnumType.STRING)
    private Role role;

    private String tokenHash;
    private Instant tokenExpiry;

    // The forgot-password code: only its hash is kept. resetAttempts is an Integer (not int)
    // so the column can be added to a table that already has users in it.
    private String resetCodeHash;
    private Instant resetSentAt;
    private Instant resetExpiry;
    private Integer resetAttempts;

    protected User() {
    }

    public User(String name, String email, String passwordHash, Role role) {
        this.name = name;
        this.email = email;
        this.passwordHash = passwordHash;
        this.role = role;
    }

    public void setToken(String tokenHash, Instant tokenExpiry) {
        this.tokenHash = tokenHash;
        this.tokenExpiry = tokenExpiry;
    }

    public void setResetCode(String codeHash, Instant sentAt, Instant expiry) {
        this.resetCodeHash = codeHash;
        this.resetSentAt = sentAt;
        this.resetExpiry = expiry;
        this.resetAttempts = 0;
    }

    public void clearResetCode() {
        this.resetCodeHash = null;
        this.resetSentAt = null;
        this.resetExpiry = null;
        this.resetAttempts = 0;
    }

    public void addResetAttempt() {
        this.resetAttempts = getResetAttempts() + 1;
    }

    public void setRole(Role role) { this.role = role; }
    public void setPasswordHash(String passwordHash) { this.passwordHash = passwordHash; }

    public Long getId() { return id; }
    public String getName() { return name; }
    public String getEmail() { return email; }
    public void setEmail(String email) { this.email = email; }
    public String getPasswordHash() { return passwordHash; }
    public void setName(String name) { this.name = name; }
    public Role getRole() { return role; }
    public Instant getTokenExpiry() { return tokenExpiry; }
    public String getResetCodeHash() { return resetCodeHash; }
    public Instant getResetSentAt() { return resetSentAt; }
    public Instant getResetExpiry() { return resetExpiry; }
    public int getResetAttempts() { return resetAttempts == null ? 0 : resetAttempts; }
}