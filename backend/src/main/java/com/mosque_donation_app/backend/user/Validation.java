package com.mosque_donation_app.backend.user;

public class Validation {

    public static boolean email(String email) {
        return email != null && email.trim().matches("[^@\\s]+@[^@\\s]+\\.[A-Za-z]{2,}");
    }

    public static boolean password(String password) {
        return password != null && password.length() >= 8 && password.length() <= 72
                && password.matches(".*[A-Za-z].*") && password.matches(".*\\d.*");
    }

    public static String cleanPhone(String phone) {
        return phone == null ? "" : phone.replaceAll("[\\s-]", "");
    }

    public static boolean phone(String phone) {
        return cleanPhone(phone).matches("\\+?\\d{7,15}");
    }
}