package com.mosque_donation_app.backend.email;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

// Sends emails through Brevo's API. A problem with email must never break the action that
// caused it (a login, a donation), so every failure is only logged. The emails go out in the
// background, so a slow Brevo never makes the app wait.
@Service
public class EmailService {

    private static final Logger log = LoggerFactory.getLogger(EmailService.class);
    private static final URI ENDPOINT = URI.create("https://api.brevo.com/v3/smtp/email");

    private final String apiKey;
    private final String senderEmail;
    private final String senderName;
    private final String mode;
    private final HttpClient client = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(5))
            .build();

    public EmailService(@Value("${brevo.api-key:}") String apiKey,
                        @Value("${brevo.sender-email:}") String senderEmail,
                        @Value("${brevo.sender-name:SadaqahHub}") String senderName,
                        @Value("${email.mode:log}") String mode) {
        this.apiKey = apiKey;
        this.senderEmail = senderEmail;
        this.senderName = senderName;
        this.mode = mode;
    }

    public void sendResetCode(String to, String name, String code) {
        // Demo mode (EMAIL_MODE=log): no email is sent. The code is printed in the backend log
        // and read from there. Never use this mode for real users.
        if ("log".equalsIgnoreCase(mode)) {
            log.warn("DEMO: the password reset code for {} is {}", to, code);
            return;
        }
        String html = "<p>Assalamu alaykum " + escapeHtml(name) + ",</p>"
                + "<p>Your SadaqahHub password reset code is:</p>"
                + "<p style=\"font-size:28px;font-weight:bold;letter-spacing:6px\">" + code + "</p>"
                + "<p>It works for 15 minutes. If you did not ask for it, you can ignore this "
                + "email. Your password has not changed.</p>";
        send(to, "Your SadaqahHub password reset code", html);
    }

    private void send(String to, String subject, String html) {
        if (apiKey.isBlank() || senderEmail.isBlank()) {
            log.warn("Email is not set up (BREVO_API_KEY or BREVO_SENDER_EMAIL is empty), "
                    + "so no email was sent");
            return;
        }
        String json = "{\"sender\":{\"name\":" + quote(senderName) + ",\"email\":"
                + quote(senderEmail) + "},\"to\":[{\"email\":" + quote(to) + "}],\"subject\":"
                + quote(subject) + ",\"htmlContent\":" + quote(html) + "}";
        HttpRequest request = HttpRequest.newBuilder(ENDPOINT)
                .timeout(Duration.ofSeconds(15))
                .header("api-key", apiKey)
                .header("Content-Type", "application/json")
                .header("Accept", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(json))
                .build();
        client.sendAsync(request, HttpResponse.BodyHandlers.ofString())
                .whenComplete((response, error) -> {
                    if (error != null) {
                        log.warn("The email could not be sent: {}", error.toString());
                    } else if (response.statusCode() >= 300) {
                        log.warn("Brevo refused the email: status {} {}", response.statusCode(),
                                response.body());
                    }
                });
    }

    // A JSON string, quoted and escaped
    static String quote(String text) {
        StringBuilder out = new StringBuilder("\"");
        for (char c : text.toCharArray()) {
            switch (c) {
                case '"' -> out.append("\\\"");
                case '\\' -> out.append("\\\\");
                case '\n' -> out.append("\\n");
                case '\r' -> out.append("\\r");
                case '\t' -> out.append("\\t");
                default -> {
                    if (c < 0x20) {
                        out.append(String.format("\\u%04x", (int) c));
                    } else {
                        out.append(c);
                    }
                }
            }
        }
        return out.append('"').toString();
    }

    private static String escapeHtml(String text) {
        if (text == null) {
            return "";
        }
        return text.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
                .replace("\"", "&quot;");
    }
}