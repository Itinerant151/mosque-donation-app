package com.mosque_donation_app.backend.message;

import com.mosque_donation_app.backend.mosque.Mosque;
import com.mosque_donation_app.backend.user.User;
import jakarta.persistence.*;
import java.time.Instant;

// One thread between a donor and a mosque
@Entity
@Table(name = "conversations")
public class Conversation {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(optional = false)
    private User donor;

    @ManyToOne(optional = false)
    private Mosque mosque;

    private Instant createdAt = Instant.now();
    private Instant lastMessageAt = Instant.now();

    // When each side's app last received the thread's messages: this is what turns a message
    // from "sent" into "delivered"
    private Instant donorDeliveredAt = Instant.EPOCH;
    private Instant mosqueDeliveredAt = Instant.EPOCH;

    // When each side last opened the thread: this is what turns a message into "read".
    // Newer messages from the other side count as unread.
    private Instant donorReadAt = Instant.EPOCH;
    private Instant mosqueReadAt = Instant.EPOCH;

    protected Conversation() {
    }

    public Conversation(User donor, Mosque mosque) {
        this.donor = donor;
        this.mosque = mosque;
    }

    public void touch(Instant when) {
        this.lastMessageAt = when;
    }

    public void markDelivered(boolean donorSide, Instant when) {
        if (donorSide) {
            this.donorDeliveredAt = when;
        } else {
            this.mosqueDeliveredAt = when;
        }
    }

    // Opening a thread also counts as receiving it
    public void markRead(boolean donorSide, Instant when) {
        if (donorSide) {
            this.donorReadAt = when;
            if (getDonorDeliveredAt().isBefore(when)) {
                this.donorDeliveredAt = when;
            }
        } else {
            this.mosqueReadAt = when;
            if (getMosqueDeliveredAt().isBefore(when)) {
                this.mosqueDeliveredAt = when;
            }
        }
    }

    public Long getId() { return id; }
    public User getDonor() { return donor; }
    public Mosque getMosque() { return mosque; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getLastMessageAt() { return lastMessageAt; }

    // Threads created before these columns existed have nothing stored: treat that as "never"
    public Instant getDonorDeliveredAt() { return donorDeliveredAt == null ? Instant.EPOCH : donorDeliveredAt; }
    public Instant getMosqueDeliveredAt() { return mosqueDeliveredAt == null ? Instant.EPOCH : mosqueDeliveredAt; }
    public Instant getDonorReadAt() { return donorReadAt == null ? Instant.EPOCH : donorReadAt; }
    public Instant getMosqueReadAt() { return mosqueReadAt == null ? Instant.EPOCH : mosqueReadAt; }
}