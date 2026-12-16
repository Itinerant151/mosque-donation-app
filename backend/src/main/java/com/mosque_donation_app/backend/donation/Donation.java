package com.mosque_donation_app.backend.donation;

import com.mosque_donation_app.backend.campaign.Campaign;
import com.mosque_donation_app.backend.user.User;
import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.Instant;

@Entity
@Table(name = "donations")
public class Donation {

    public enum Status { PENDING, SUCCESS, FAILED }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(unique = true, nullable = false)
    private String reference;

    private BigDecimal amount;

    @Enumerated(EnumType.STRING)
    private Status status = Status.PENDING;

    private Instant createdAt = Instant.now();

    // Where to send the donor after payment
    private String returnUrl;

    // When true, the mosque sees "Anonymous" instead of the donor's name
    @Column(nullable = false, columnDefinition = "boolean default false")
    private boolean anonymous;

    // True for money the mosque received in person and recorded itself (no Paystack payment)
    @Column(nullable = false, columnDefinition = "boolean default false")
    private boolean offline;

    // For offline gifts only: who gave (optional) and a note from the mosque (optional)
    private String donorName;
    private String note;

    // Set when the mosque voids an offline entry. A voided entry keeps its row and its reason,
    // and is marked FAILED so that it no longer counts toward any total.
    private String voidReason;

    @ManyToOne
    private User donor;

    @ManyToOne
    private Campaign campaign;

    protected Donation() {
    }

    public Donation(String reference, BigDecimal amount, User donor, Campaign campaign,
                    String returnUrl, boolean anonymous) {
        this.reference = reference;
        this.amount = amount;
        this.donor = donor;
        this.campaign = campaign;
        this.returnUrl = returnUrl;
        this.anonymous = anonymous;
    }

    // A gift the mosque received in person: it has no donor account and is already paid
    public static Donation offline(String reference, BigDecimal amount, Campaign campaign,
                                   String donorName, String note) {
        Donation donation = new Donation();
        donation.reference = reference;
        donation.amount = amount;
        donation.campaign = campaign;
        donation.donorName = donorName;
        donation.note = note;
        donation.offline = true;
        donation.status = Status.SUCCESS;
        return donation;
    }

    public void setStatus(Status status) { this.status = status; }

    public void markVoided(String reason) {
        this.status = Status.FAILED;
        this.voidReason = reason;
    }

    public boolean isVoided() { return voidReason != null; }

    public Long getId() { return id; }
    public String getReference() { return reference; }
    public BigDecimal getAmount() { return amount; }
    public Status getStatus() { return status; }
    public Instant getCreatedAt() { return createdAt; }
    public String getReturnUrl() { return returnUrl; }
    public boolean isAnonymous() { return anonymous; }
    public boolean isOffline() { return offline; }
    public String getDonorName() { return donorName; }
    public String getNote() { return note; }
    public String getVoidReason() { return voidReason; }
    public User getDonor() { return donor; }
    public Campaign getCampaign() { return campaign; }
}