package com.mosque_donation_app.backend.campaign;

import com.mosque_donation_app.backend.mosque.Mosque;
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

    @ManyToOne
    private Mosque mosque;

    protected Campaign() {
    }

    public Campaign(String title, String description, BigDecimal targetAmount, Mosque mosque) {
        this.title = title;
        this.description = description;
        this.targetAmount = targetAmount;
        this.mosque = mosque;
    }

    public void setOpen(boolean open) { this.open = open; }

    public Long getId() { return id; }
    public String getTitle() { return title; }
    public String getDescription() { return description; }
    public BigDecimal getTargetAmount() { return targetAmount; }
    public boolean isOpen() { return open; }
    public Mosque getMosque() { return mosque; }
}