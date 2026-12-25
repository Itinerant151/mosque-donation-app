package com.mosque_donation_app.backend.user;

import java.nio.charset.StandardCharsets;

public class Validation {

    public static boolean email(String email) {
        return email != null && email.trim().matches("[^@\\s]+@[^@\\s]+\\.[A-Za-z]{2,}");
    }

    public static boolean password(String password) {
        // 72 bytes is the most that the password encoder (BCrypt) accepts
        return password != null && password.length() >= 8
                && password.getBytes(StandardCharsets.UTF_8).length <= 72
                && password.matches(".*[A-Za-z].*") && password.matches(".*\\d.*")
                && password.matches(".*[^A-Za-z0-9\\s].*");
    }

    public static String cleanPhone(String phone) {
        return phone == null ? "" : phone.replaceAll("[\\s-]", "");
    }

    public static boolean phone(String phone) {
        return cleanPhone(phone).matches("\\+?\\d{7,15}");
    }
}