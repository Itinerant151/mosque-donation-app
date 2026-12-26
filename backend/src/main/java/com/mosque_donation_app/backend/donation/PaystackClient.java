package com.mosque_donation_app.backend.donation;

import java.util.ArrayList;
import java.util.List;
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

    record SubaccountData(String subaccount_code) {
    }

    record SubaccountResponse(SubaccountData data) {
    }

    // Banks, account names and transfers (used for mosque withdrawals)
    public record Bank(String name, String code, Boolean active) {
    }

    record BanksMeta(String next) {
    }

    record BanksResponse(List<Bank> data, BanksMeta meta) {
    }

    public record ResolvedAccount(String account_name, String account_number) {
    }

    record ResolveResponse(ResolvedAccount data) {
    }

    record RecipientData(String recipient_code) {
    }

    record RecipientResponse(RecipientData data) {
    }

    public record TransferData(String status, String reference, String transfer_code) {
    }

    record TransferResponse(TransferData data) {
    }

    // Registers a mosque's bank account so Paystack can settle its donations straight to it.
    // percentage_charge is SadaqahHub's share, which is nothing.
    public String createSubaccount(String name, String bankCode, String accountNumber) {
        return client.post()
                .uri("/subaccount")
                .contentType(MediaType.APPLICATION_JSON)
                .body(Map.of("business_name", name, "settlement_bank", bankCode,
                        "account_number", accountNumber, "percentage_charge", 0))
                .retrieve()
                .body(SubaccountResponse.class)
                .data()
                .subaccount_code();
    }

    // The money goes to the mosque's subaccount, which also pays Paystack's fee
    public String initialize(String email, long kobo, String reference, String callbackUrl,
                             String subaccount) {
        return client.post()
                .uri("/transaction/initialize")
                .contentType(MediaType.APPLICATION_JSON)
                .body(Map.of("email", email, "amount", kobo, "currency", "NGN",
                        "reference", reference, "callback_url", callbackUrl,
                        "subaccount", subaccount, "bearer", "subaccount"))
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

    // Every Nigerian bank Paystack knows, fetched page by page with a cursor
    public List<Bank> banks() {
        List<Bank> all = new ArrayList<>();
        String cursor = null;
        for (int page = 0; page < 10; page++) {
            String path = "/bank?country=nigeria&currency=NGN&use_cursor=true&perPage=100"
                    + (cursor == null ? "" : "&next={next}");
            Object[] variables = cursor == null ? new Object[0] : new Object[] {cursor};
            BanksResponse response = client.get()
                    .uri(path, variables)
                    .retrieve()
                    .body(BanksResponse.class);
            if (response == null || response.data() == null) {
                break;
            }
            all.addAll(response.data());
            cursor = response.meta() == null ? null : response.meta().next();
            if (cursor == null || cursor.isBlank()) {
                break;
            }
        }
        return all;
    }

    // Asks Paystack who owns a bank account
    public ResolvedAccount resolveAccount(String accountNumber, String bankCode) {
        return client.get()
                .uri("/bank/resolve?account_number={number}&bank_code={code}",
                        accountNumber, bankCode)
                .retrieve()
                .body(ResolveResponse.class)
                .data();
    }

    // Saves an account with Paystack as a place money can be sent to; returns its code
    public String createRecipient(String name, String accountNumber, String bankCode) {
        return client.post()
                .uri("/transferrecipient")
                .contentType(MediaType.APPLICATION_JSON)
                .body(Map.of("type", "nuban", "name", name, "account_number", accountNumber,
                        "bank_code", bankCode, "currency", "NGN"))
                .retrieve()
                .body(RecipientResponse.class)
                .data()
                .recipient_code();
    }

    // Sends money from our Paystack balance to a saved recipient
    public TransferData transfer(long kobo, String recipientCode, String reference, String reason) {
        return client.post()
                .uri("/transfer")
                .contentType(MediaType.APPLICATION_JSON)
                .body(Map.of("source", "balance", "amount", kobo, "recipient", recipientCode,
                        "reference", reference, "reason", reason))
                .retrieve()
                .body(TransferResponse.class)
                .data();
    }

    public TransferData verifyTransfer(String reference) {
        return client.get()
                .uri("/transfer/verify/{reference}", reference)
                .retrieve()
                .body(TransferResponse.class)
                .data();
    }
}