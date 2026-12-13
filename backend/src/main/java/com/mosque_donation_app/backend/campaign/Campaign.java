package com.mosque_donation_app.backend.campaign;

import jakarta.persistence.*;
import java.math.BigDecimal;

@Entity
@Table(name = "campaigns")
public class Campaign {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private String title;
    private String description;
    private BigDecimal targetAmount;
    private boolean open = true;

    protected Campaign() {
    }

    public Campaign(String title, String description, BigDecimal targetAmount) {
        this.title = title;
        this.description = description;
        this.targetAmount = targetAmount;
    }

    public Long getId() { return id; }
    public String getTitle() { return title; }
    public String getDescription() { return description; }
    public BigDecimal getTargetAmount() { return targetAmount; }
    public boolean isOpen() { return open; }
}