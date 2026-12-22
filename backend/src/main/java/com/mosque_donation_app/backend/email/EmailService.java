package com.mosque_donation_app.backend.email;

import java.math.BigDecimal;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.text.NumberFormat;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.Locale;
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

    // Sent once, when an online payment (Sadaqah or Zakat) is confirmed
    public void sendReceipt(String to, String name, BigDecimal amount, String purpose,
                            String mosque, String reference, Instant date) {
        if ("log".equalsIgnoreCase(mode)) {
            log.info("DEMO: receipt email for donation {} not sent (EMAIL_MODE=log)", reference);
            return;
        }
        String when = DateTimeFormatter.ofPattern("d MMMM yyyy, HH:mm", Locale.UK)
                .withZone(ZoneId.of("Africa/Lagos"))
                .format(date);
        String html = "<p>Assalamu alaykum " + escapeHtml(name) + ",</p>"
                + "<p>JazakAllahu Khayran. Your donation has been received.</p>"
                + "<p><b>Amount:</b> \u20A6" + NumberFormat.getNumberInstance(Locale.UK).format(amount)
                + "<br><b>For:</b> " + escapeHtml(purpose)
                + "<br><b>Mosque:</b> " + escapeHtml(mosque)
                + "<br><b>Date:</b> " + when
                + "<br><b>Reference:</b> " + escapeHtml(reference) + "</p>"
                + "<p>SadaqahHub</p>";
        send(to, "Your SadaqahHub donation receipt", html);
    }

    public void sendZakatRequest(String to, String name, String donor, BigDecimal amount) {
        notice(to, name, "New Zakat request", escapeHtml(donor) + " has asked to give Zakat of "
                + naira(amount) + ". Open the Zakat page in SadaqahHub to approve or decline it.");
    }

    public void sendZakatApproved(String to, String name, String mosque, BigDecimal amount) {
        notice(to, name, "Your Zakat request was approved", escapeHtml(mosque)
                + " approved your Zakat request of " + naira(amount)
                + ". You can now pay it from the Zakat page in SadaqahHub.");
    }

    public void sendZakatDeclined(String to, String name, String mosque, BigDecimal amount,
                                  String reason) {
        notice(to, name, "Your Zakat request was declined", escapeHtml(mosque)
                + " declined your Zakat request of " + naira(amount) + ".<br><b>Reason:</b> "
                + escapeHtml(reason));
    }

    public void sendMosqueApproved(String to, String name, String mosque) {
        notice(to, name, "Your mosque has been approved", escapeHtml(mosque)
                + " has been approved on SadaqahHub. Log in to create your first campaign.");
    }

    public void sendMosqueRejected(String to, String name, String mosque) {
        notice(to, name, "Your mosque registration was not approved", "The registration of "
                + escapeHtml(mosque) + " on SadaqahHub was not approved.");
    }

    // A short message with a greeting; "body" must already be safe HTML
    private void notice(String to, String name, String subject, String body) {
        if ("log".equalsIgnoreCase(mode)) {
            log.info("DEMO: email '{}' not sent (EMAIL_MODE=log)", subject);
            return;
        }
        send(to, subject, "<p>Assalamu alaykum " + escapeHtml(name) + ",</p><p>" + body
                + "</p><p>SadaqahHub</p>");
    }

    private static String naira(BigDecimal amount) {
        return "\u20A6" + NumberFormat.getNumberInstance(Locale.UK).format(amount);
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