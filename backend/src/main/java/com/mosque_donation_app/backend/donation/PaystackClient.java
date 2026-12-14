package com.mosque_donation_app.backend.donation;

import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

@Component
public class PaystackClient {

    private final RestClient client;

    public PaystackClient(@Value("${paystack.secret-key}") String secretKey) {
        this.client = RestClient.builder()
                .baseUrl("https://api.paystack.co")
                .defaultHeader("Authorization", "Bearer " + secretKey)
                .build();
    }

    record InitData(String authorization_url) {
    }

    record InitResponse(InitData data) {
    }

    record VerifyData(String status, long amount, String currency) {
    }

    record VerifyResponse(VerifyData data) {
    }

    public String initialize(String email, long kobo, String reference, String callbackUrl) {
        return client.post()
                .uri("/transaction/initialize")
                .contentType(MediaType.APPLICATION_JSON)
                .body(Map.of("email", email, "amount", kobo, "currency", "NGN",
                        "reference", reference, "callback_url", callbackUrl))
                .retrieve()
                .body(InitResponse.class)
                .data()
                .authorization_url();
    }

    VerifyData verify(String reference) {
        return client.get()
                .uri("/transaction/verify/{reference}", reference)
                .retrieve()
                .body(VerifyResponse.class)
                .data();
    }
}