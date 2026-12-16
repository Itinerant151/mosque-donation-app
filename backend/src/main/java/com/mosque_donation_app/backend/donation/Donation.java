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

    public void setStatus(Status status) { this.status = status; }

    public Long getId() { return id; }
    public String getReference() { return reference; }
    public BigDecimal getAmount() { return amount; }
    public Status getStatus() { return status; }
    public Instant getCreatedAt() { return createdAt; }
    public String getReturnUrl() { return returnUrl; }
    public boolean isAnonymous() { return anonymous; }
    public User getDonor() { return donor; }
    public Campaign getCampaign() { return campaign; }
}