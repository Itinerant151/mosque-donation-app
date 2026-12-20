package com.mosque_donation_app.backend.campaign;

import jakarta.persistence.*;
import java.time.Instant;

// A short progress note a mosque posts on one of its campaigns ("the roof is done").
// Updates are never edited or deleted, so donors can trust the history.
@Entity
@Table(name = "campaign_updates")
public class CampaignUpdate {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(optional = false)
    private Campaign campaign;

    @Column(nullable = false, length = 1000)
    private String body;

    @Column(nullable = false)
    private Instant createdAt = Instant.now();

    protected CampaignUpdate() {
    }

    public CampaignUpdate(Campaign campaign, String body) {
        this.campaign = campaign;
        this.body = body;
    }

    public Long getId() { return id; }
    public Campaign getCampaign() { return campaign; }
    public String getBody() { return body; }
    public Instant getCreatedAt() { return createdAt; }
}