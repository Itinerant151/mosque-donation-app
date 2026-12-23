package com.mosque_donation_app.backend.event;

import com.mosque_donation_app.backend.mosque.Mosque;
import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "events")
public class Event {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(optional = false)
    private Mosque mosque;

    private String title;
    private String type;
    private Instant startsAt;
    private String zone;
    private String venue;
    private String notes;
    private boolean weekly;
    private boolean cancelled;

    protected Event() {
    }

    public Event(Mosque mosque) {
        this.mosque = mosque;
    }

    public void set(String title, String type, Instant startsAt, String zone, String venue,
                    String notes, boolean weekly) {
        this.title = title;
        this.type = type;
        this.startsAt = startsAt;
        this.zone = zone;
        this.venue = venue;
        this.notes = notes;
        this.weekly = weekly;
    }

    public void cancel() { this.cancelled = true; }

    public Long getId() { return id; }
    public Mosque getMosque() { return mosque; }
    public String getTitle() { return title; }
    public String getType() { return type; }
    public Instant getStartsAt() { return startsAt; }
    public String getZone() { return zone; }
    public String getVenue() { return venue; }
    public String getNotes() { return notes; }
    public boolean isWeekly() { return weekly; }
    public boolean isCancelled() { return cancelled; }
}