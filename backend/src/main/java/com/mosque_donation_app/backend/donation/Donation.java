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

    @ManyToOne
    private User donor;

    @ManyToOne
    private Campaign campaign;

    protected Donation() {
    }

    public Donation(String reference, BigDecimal amount, User donor, Campaign campaign) {
        this.reference = reference;
        this.amount = amount;
        this.donor = donor;
        this.campaign = campaign;
    }

    public void setStatus(Status status) { this.status = status; }

    public BigDecimal getAmount() { return amount; }
    public Status getStatus() { return status; }
}