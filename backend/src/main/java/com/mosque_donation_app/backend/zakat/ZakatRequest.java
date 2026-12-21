package com.mosque_donation_app.backend.zakat;

import com.mosque_donation_app.backend.donation.Donation;
import com.mosque_donation_app.backend.mosque.Mosque;
import com.mosque_donation_app.backend.user.User;
import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.Instant;

// A donor's request to give Zakat to one mosque. The mosque approves or declines it; only an
// approved request can be paid.
@Entity
@Table(name = "zakat_requests")
public class ZakatRequest {

    public enum Status { PENDING, APPROVED, DECLINED, CANCELLED }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(optional = false)
    private User donor;

    @ManyToOne(optional = false)
    private Mosque mosque;

    // The summary of the donor's Zakat calculator (not the individual figures they typed)
    private BigDecimal wealth;
    private BigDecimal nisab;
    private BigDecimal zakatDue;

    // What the donor wants to give; it may differ from zakatDue
    private BigDecimal amount;

    @Enumerated(EnumType.STRING)
    private Status status = Status.PENDING;

    private Instant createdAt = Instant.now();

    // Which mosque account approved or declined it, and when
    private Instant decidedAt;

    @ManyToOne
    private User decidedBy;

    private String declineReason;

    // The latest payment attempt for an approved request
    @ManyToOne
    private Donation donation;

    protected ZakatRequest() {
    }

    public ZakatRequest(User donor, Mosque mosque, BigDecimal wealth, BigDecimal nisab,
                        BigDecimal zakatDue, BigDecimal amount) {
        this.donor = donor;
        this.mosque = mosque;
        this.wealth = wealth;
        this.nisab = nisab;
        this.zakatDue = zakatDue;
        this.amount = amount;
    }

    public void approve(User admin) {
        this.status = Status.APPROVED;
        this.decidedBy = admin;
        this.decidedAt = Instant.now();
    }

    public void decline(User admin, String reason) {
        this.status = Status.DECLINED;
        this.decidedBy = admin;
        this.decidedAt = Instant.now();
        this.declineReason = reason;
    }

    public void cancel() {
        this.status = Status.CANCELLED;
    }

    public void setDonation(Donation donation) { this.donation = donation; }

    public Long getId() { return id; }
    public User getDonor() { return donor; }
    public Mosque getMosque() { return mosque; }
    public BigDecimal getWealth() { return wealth; }
    public BigDecimal getNisab() { return nisab; }
    public BigDecimal getZakatDue() { return zakatDue; }
    public BigDecimal getAmount() { return amount; }
    public Status getStatus() { return status; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getDecidedAt() { return decidedAt; }
    public User getDecidedBy() { return decidedBy; }
    public String getDeclineReason() { return declineReason; }
    public Donation getDonation() { return donation; }
}