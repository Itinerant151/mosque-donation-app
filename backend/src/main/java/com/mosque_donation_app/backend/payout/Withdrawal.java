package com.mosque_donation_app.backend.payout;

import com.mosque_donation_app.backend.mosque.Mosque;
import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.Instant;

@Entity
@Table(name = "withdrawals")
public class Withdrawal {

    public enum Status { PENDING, SUCCESS, FAILED }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    // Sent to Paystack so the same transfer can never be made twice
    @Column(unique = true, nullable = false)
    private String reference;

    private BigDecimal amount;

    @Enumerated(EnumType.STRING)
    private Status status = Status.PENDING;

    private Instant createdAt = Instant.now();

    @ManyToOne
    private Mosque mosque;

    // A copy of the account details at the time, in case the mosque changes its account later
    private String bankName;
    private String accountName;
    private String maskedAccount;

    // Why a withdrawal failed, when it did
    private String note;

    protected Withdrawal() {
    }

    public Withdrawal(String reference, BigDecimal amount, Mosque mosque, String bankName,
                      String accountName, String maskedAccount) {
        this.reference = reference;
        this.amount = amount;
        this.mosque = mosque;
        this.bankName = bankName;
        this.accountName = accountName;
        this.maskedAccount = maskedAccount;
    }

    public void markSuccess() {
        this.status = Status.SUCCESS;
        this.note = null;
    }

    public void markFailed(String note) {
        this.status = Status.FAILED;
        this.note = note;
    }

    public Long getId() { return id; }
    public String getReference() { return reference; }
    public BigDecimal getAmount() { return amount; }
    public Status getStatus() { return status; }
    public Instant getCreatedAt() { return createdAt; }
    public Mosque getMosque() { return mosque; }
    public String getBankName() { return bankName; }
    public String getAccountName() { return accountName; }
    public String getMaskedAccount() { return maskedAccount; }
    public String getNote() { return note; }
}