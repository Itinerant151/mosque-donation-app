package com.mosque_donation_app.backend.user;

import com.mosque_donation_app.backend.mosque.Mosque;
import com.mosque_donation_app.backend.mosque.MosqueRepository;
import com.mosque_donation_app.backend.mosque.MosqueStatus;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@CrossOrigin(origins = "http://localhost:8082")
@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final UserRepository users;
    private final PasswordEncoder encoder;
    private final MosqueRepository mosques;

    public AuthController(UserRepository users, PasswordEncoder encoder,
                          MosqueRepository mosques) {
        this.users = users;
        this.encoder = encoder;
        this.mosques = mosques;
    }

    record RegisterRequest(String name, String email, String password) {
    }

    record LoginRequest(String email, String password) {
    }

    record ChangePasswordRequest(String currentPassword, String newPassword) {
    }

    // mosqueName is only filled in for a mosque representative
    record UserResponse(Long id, String name, String email, Role role, String mosqueName) {
        static UserResponse from(User user, String mosqueName) {
            return new UserResponse(user.getId(), user.getName(), user.getEmail(),
                    user.getRole(), mosqueName);
        }
    }

    record LoginResponse(String token, UserResponse user) {
    }

    private UserResponse respond(User user) {
        String mosqueName = null;
        if (user.getRole() == Role.MOSQUE_ADMIN) {
            mosqueName = mosques.findFirstByRepresentativeAndStatus(user, MosqueStatus.APPROVED)
                    .map(Mosque::getName)
                    .orElse(null);
        }
        return UserResponse.from(user, mosqueName);
    }

    @PostMapping("/register")
    @ResponseStatus(HttpStatus.CREATED)
    public UserResponse register(@RequestBody RegisterRequest request) {
        if (request.name() == null || request.name().isBlank()
                || !Validation.email(request.email())
                || !Validation.password(request.password())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        }
        String email = request.email().trim().toLowerCase();
        if (users.existsByEmail(email)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT);
        }
        User user = users.save(new User(request.name().trim(), email,
                encoder.encode(request.password()), Role.DONOR));
        return respond(user);
    }

    @PostMapping("/login")
    public LoginResponse login(@RequestBody LoginRequest request) {
        if (request.email() == null || request.password() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        }
        User user = users.findByEmail(request.email().trim().toLowerCase())
                .filter(u -> encoder.matches(request.password(), u.getPasswordHash()))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED));

        byte[] bytes = new byte[32];
        new SecureRandom().nextBytes(bytes);
        String token = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
        user.setToken(Tokens.hash(token), Instant.now().plus(Duration.ofDays(7)));
        users.save(user);
        return new LoginResponse(token, respond(user));
    }

    @GetMapping("/me")
    public UserResponse me(@AuthenticationPrincipal User user) {
        return respond(user);
    }

    @PostMapping("/change-password")
    public void changePassword(@RequestBody ChangePasswordRequest request,
                               @AuthenticationPrincipal User user) {
        if (request.currentPassword() == null || !Validation.password(request.newPassword())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        }
        // 403, not 401, so the app does not think the donor was logged out
        if (!encoder.matches(request.currentPassword(), user.getPasswordHash())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        }
        if (request.currentPassword().equals(request.newPassword())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        }
        user.setPasswordHash(encoder.encode(request.newPassword()));
        users.save(user);
    }
}