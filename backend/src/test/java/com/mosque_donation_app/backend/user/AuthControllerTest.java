package com.mosque_donation_app.backend.user;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.mosque_donation_app.backend.email.EmailService;
import com.mosque_donation_app.backend.mosque.MosqueRepository;
import java.time.Duration;
import java.time.Instant;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.function.Executable;
import org.mockito.ArgumentCaptor;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.server.ResponseStatusException;

class AuthControllerTest {

    private static final String NEW_PASSWORD = "NewPassw0rd!";

    private final UserRepository users = mock(UserRepository.class);
    private final PasswordEncoder encoder = new BCryptPasswordEncoder();
    private final MosqueRepository mosques = mock(MosqueRepository.class);
    private final EmailService emails = mock(EmailService.class);
    private final AuthController controller =
            new AuthController(users, encoder, mosques, emails);

    private User ali;
    private String oldHash;

    private static int statusOf(Executable call) {
        return assertThrows(ResponseStatusException.class, call).getStatusCode().value();
    }

    private void forgot(String email) {
        controller.forgotPassword(new AuthController.ForgotPasswordRequest(email));
    }

    private void reset(String email, String code, String password) {
        controller.resetPassword(new AuthController.ResetPasswordRequest(email, code, password));
    }

    // Asks for a code and returns the one that was "emailed"
    private String requestCode() {
        forgot("ali@example.com");
        ArgumentCaptor<String> code = ArgumentCaptor.forClass(String.class);
        verify(emails).sendResetCode(eq("ali@example.com"), eq("Ali"), code.capture());
        return code.getValue();
    }

    @BeforeEach
    void setUp() {
        oldHash = encoder.encode("OldPassw0rd!");
        ali = new User("Ali", "ali@example.com", oldHash, Role.DONOR);
        when(users.findByEmail("ali@example.com")).thenReturn(Optional.of(ali));
        when(users.findByEmail("nobody@example.com")).thenReturn(Optional.empty());
        when(users.save(any(User.class))).thenAnswer(call -> call.getArgument(0));
    }

    @Test
    void aCodeOfSixDigitsIsEmailedAndOnlyItsHashIsKept() {
        String code = requestCode();

        assertTrue(code.matches("\\d{6}"));
        assertTrue(encoder.matches(code, ali.getResetCodeHash()));
        assertTrue(ali.getResetExpiry().isAfter(Instant.now().plus(Duration.ofMinutes(14))));
    }

    @Test
    void anUnknownEmailGetsTheSameAnswerButNoEmail() {
        forgot("nobody@example.com");

        verify(emails, never()).sendResetCode(anyString(), anyString(), anyString());
    }

    @Test
    void anInvalidEmailIsRefused() {
        assertEquals(400, statusOf(() -> forgot("not an email")));
        assertEquals(400, statusOf(() -> forgot(null)));
    }

    @Test
    void askingAgainWithinAMinuteSendsNothingNew() {
        forgot("ali@example.com");
        forgot("ali@example.com");

        verify(emails, times(1)).sendResetCode(anyString(), anyString(), anyString());
    }

    @Test
    void theRightCodeChangesThePasswordAndLogsOutOldSessions() {
        ali.setToken("some-token-hash", Instant.now().plus(Duration.ofDays(1)));
        String code = requestCode();

        reset("ali@example.com", code, NEW_PASSWORD);

        assertTrue(encoder.matches(NEW_PASSWORD, ali.getPasswordHash()));
        assertNull(ali.getResetCodeHash());
        assertNull(ali.getTokenExpiry());
    }

    @Test
    void aCodeWorksOnlyOnce() {
        String code = requestCode();
        reset("ali@example.com", code, NEW_PASSWORD);

        assertEquals(400, statusOf(() -> reset("ali@example.com", code, "Another1Passw0rd!")));
    }

    @Test
    void aWrongCodeIsRefusedAndTheOldPasswordStays() {
        requestCode();

        assertEquals(400, statusOf(() -> reset("ali@example.com", "000000x", NEW_PASSWORD)));
        assertEquals(oldHash, ali.getPasswordHash());
        assertEquals(1, ali.getResetAttempts());
    }

    @Test
    void afterFiveWrongTriesEvenTheRightCodeIsRefused() {
        String code = requestCode();
        for (int i = 0; i < 5; i++) {
            assertEquals(400, statusOf(() -> reset("ali@example.com", "bad", NEW_PASSWORD)));
        }

        assertEquals(400, statusOf(() -> reset("ali@example.com", code, NEW_PASSWORD)));
        assertEquals(oldHash, ali.getPasswordHash());
    }

    @Test
    void anExpiredCodeIsRefused() {
        Instant now = Instant.now();
        ali.setResetCode(encoder.encode("123456"), now.minus(Duration.ofMinutes(20)),
                now.minus(Duration.ofMinutes(5)));

        assertEquals(400, statusOf(() -> reset("ali@example.com", "123456", NEW_PASSWORD)));
        assertEquals(oldHash, ali.getPasswordHash());
    }

    @Test
    void aWeakNewPasswordIsRefused() {
        String code = requestCode();

        assertEquals(400, statusOf(() -> reset("ali@example.com", code, "abc")));
        assertEquals(oldHash, ali.getPasswordHash());
    }

    @Test
    void resettingWithoutEverAskingForACodeIsRefused() {
        assertEquals(400, statusOf(() -> reset("ali@example.com", "123456", NEW_PASSWORD)));
        assertEquals(400, statusOf(() -> reset("nobody@example.com", "123456", NEW_PASSWORD)));
    }
}