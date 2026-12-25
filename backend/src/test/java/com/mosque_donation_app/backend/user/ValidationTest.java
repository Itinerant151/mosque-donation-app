package com.mosque_donation_app.backend.user;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import org.junit.jupiter.api.Test;

class ValidationTest {

    @Test
    void acceptsNormalEmails() {
        assertTrue(Validation.email("ali@gmail.com"));
        assertTrue(Validation.email("  ali@gmail.com  "));
    }

    @Test
    void rejectsBadEmails() {
        assertFalse(Validation.email(null));
        assertFalse(Validation.email(""));
        assertFalse(Validation.email("ali"));
        assertFalse(Validation.email("ali@gmail"));
        assertFalse(Validation.email("a li@gmail.com"));
    }

    @Test
    void acceptsPasswordsWithLettersDigitsAndSymbols() {
        assertTrue(Validation.password("abcdef1!"));
        assertTrue(Validation.password("Secret@123"));
    }

    @Test
    void rejectsWeakOrOddPasswords() {
        assertFalse(Validation.password(null));
        assertFalse(Validation.password("abc12"));          // too short
        assertFalse(Validation.password("abcdefgh"));       // no digit
        assertFalse(Validation.password("12345678"));       // no letter
        assertFalse(Validation.password("Secret123"));      // no symbol
        assertFalse(Validation.password("Secret 123"));     // a space is not a symbol
        assertFalse(Validation.password("a1!" + "x".repeat(70))); // longer than 72
    }

    @Test
    void cleansPhoneNumbers() {
        assertEquals("+2348012345678", Validation.cleanPhone("+234 801-234 5678"));
        assertEquals("", Validation.cleanPhone(null));
    }

    @Test
    void checksPhoneNumbers() {
        assertTrue(Validation.phone("+234 801 234 5678"));
        assertTrue(Validation.phone("08012345678"));
        assertFalse(Validation.phone("12345"));
        assertFalse(Validation.phone("phone"));
        assertFalse(Validation.phone(null));
    }
}