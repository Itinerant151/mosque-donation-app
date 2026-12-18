package com.mosque_donation_app.backend.message;

import jakarta.persistence.*;
import java.time.Instant;

// One message inside a conversation
@Entity
@Table(name = "messages")
public class Message {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(optional = false)
    private Conversation conversation;

    // true when the donor wrote it, false when the mosque did
    private boolean fromDonor;

    @Column(nullable = false, length = 1000)
    private String body;

    private Instant createdAt = Instant.now();

    protected Message() {
    }

    public Message(Conversation conversation, boolean fromDonor, String body) {
        this.conversation = conversation;
        this.fromDonor = fromDonor;
        this.body = body;
    }

    public Long getId() { return id; }
    public Conversation getConversation() { return conversation; }
    public boolean isFromDonor() { return fromDonor; }
    public String getBody() { return body; }
    public Instant getCreatedAt() { return createdAt; }
}