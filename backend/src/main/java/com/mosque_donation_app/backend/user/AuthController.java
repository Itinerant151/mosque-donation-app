package com.mosque_donation_app.backend.user;

import com.mosque_donation_app.backend.email.EmailService;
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

    private static final SecureRandom RANDOM = new SecureRandom();
    private static final long CODE_MINUTES = 15;     // how long a reset code works
    private static final long RESEND_SECONDS = 60;   // the shortest gap between two codes
    private static final int MAX_CODE_TRIES = 5;     // wrong guesses before the code is useless

    private final UserRepository users;
    private final PasswordEncoder encoder;
    private final MosqueRepository mosques;
    private final EmailService emails;

    public AuthController(UserRepository users, PasswordEncoder encoder,
                          MosqueRepository mosques, EmailService emails) {
        this.users = users;
        this.encoder = encoder;
        this.mosques = mosques;
        this.emails = emails;
    }

    record RegisterRequest(String name, String email, String password) {
    }

    record LoginRequest(String email, String password) {
    }

    record ChangePasswordRequest(String currentPassword, String newPassword) {
    }

    record ForgotPasswordRequest(String email) {
    }

    record ResetPasswordRequest(String email, String code, String newPassword) {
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
        RANDOM.nextBytes(bytes);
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

    // Emails a 6-digit code. The answer is the same whether or not the email has an account,
    // so this cannot be used to find out who is registered.
    @PostMapping("/forgot-password")
    public void forgotPassword(@RequestBody ForgotPasswordRequest request) {
        if (!Validation.email(request.email())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        }
        users.findByEmail(request.email().trim().toLowerCase()).ifPresent(user -> {
            Instant now = Instant.now();
            // Asking again within a minute sends nothing, so nobody can flood an inbox
            if (user.getResetSentAt() != null
                    && user.getResetSentAt().plusSeconds(RESEND_SECONDS).isAfter(now)) {
                return;
            }
            String code = String.format("%06d", RANDOM.nextInt(1_000_000));
            user.setResetCode(encoder.encode(code), now, now.plus(Duration.ofMinutes(CODE_MINUTES)));
            users.save(user);
            emails.sendResetCode(user.getEmail(), user.getName(), code);
        });
    }

    // Every failure gives the same 400, so the answer says nothing about the account
    @PostMapping("/reset-password")
    public void resetPassword(@RequestBody ResetPasswordRequest request) {
        if (!Validation.email(request.email()) || request.code() == null
                || !Validation.password(request.newPassword())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        }
        User user = users.findByEmail(request.email().trim().toLowerCase())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST));
        Instant now = Instant.now();
        if (user.getResetCodeHash() == null || user.getResetExpiry() == null
                || now.isAfter(user.getResetExpiry())
                || user.getResetAttempts() >= MAX_CODE_TRIES) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        }
        if (!encoder.matches(request.code().trim(), user.getResetCodeHash())) {
            user.addResetAttempt();
            users.save(user);
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        }
        user.setPasswordHash(encoder.encode(request.newPassword()));
        user.clearResetCode();
        // Anyone logged in with the old password is logged out
        user.setToken(null, null);
        users.save(user);
    }
}