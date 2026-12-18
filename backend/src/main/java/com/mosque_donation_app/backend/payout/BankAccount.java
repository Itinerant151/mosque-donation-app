package com.mosque_donation_app.backend.payout;

import com.mosque_donation_app.backend.mosque.Mosque;
import jakarta.persistence.*;

// The bank account where a mosque receives its withdrawals (one per mosque)
@Entity
@Table(name = "mosque_bank_accounts")
public class BankAccount {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @OneToOne
    @JoinColumn(unique = true, nullable = false)
    private Mosque mosque;

    private String bankName;
    private String bankCode;
    private String accountNumber;
    private String accountName;

    // Paystack's code for this account, used when sending money to it
    private String recipientCode;

    // Set by the general admin after checking the account. Withdrawals need it, and a
    // confirmed account is locked. A wrapper type, so rows saved before this column
    // existed (null) count as not confirmed.
    private Boolean verified = false;

    protected BankAccount() {
    }

    public BankAccount(Mosque mosque) {
        this.mosque = mosque;
    }

    // New details always have to be confirmed again
    public void set(String bankName, String bankCode, String accountNumber, String accountName,
                    String recipientCode) {
        this.bankName = bankName;
        this.bankCode = bankCode;
        this.accountNumber = accountNumber;
        this.accountName = accountName;
        this.recipientCode = recipientCode;
        this.verified = false;
    }

    public void verify() { this.verified = true; }

    // Lets the mosque change the account again; it must then be confirmed again
    public void unlock() { this.verified = false; }

    public boolean isVerified() { return Boolean.TRUE.equals(verified); }

    // Only the last four digits are ever sent to the app
    public String maskedNumber() {
        return "******" + accountNumber.substring(accountNumber.length() - 4);
    }

    public Long getId() { return id; }
    public Mosque getMosque() { return mosque; }
    public String getBankName() { return bankName; }
    public String getBankCode() { return bankCode; }
    public String getAccountNumber() { return accountNumber; }
    public String getAccountName() { return accountName; }
    public String getRecipientCode() { return recipientCode; }
}