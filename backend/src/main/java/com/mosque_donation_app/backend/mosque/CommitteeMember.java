package com.mosque_donation_app.backend.mosque;

import com.mosque_donation_app.backend.user.User;
import jakarta.persistence.*;
import java.time.Instant;

// The second login of a mosque: a member of the mosque committee that the Imam added. It has
// the same rights as the Imam's account, and every action is recorded under its own name.
@Entity
@Table(name = "committee_members")
public class CommitteeMember {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(optional = false)
    private User user;

    @ManyToOne(optional = false)
    private Mosque mosque;

    private Instant createdAt = Instant.now();

    protected CommitteeMember() {
    }

    public CommitteeMember(User user, Mosque mosque) {
        this.user = user;
        this.mosque = mosque;
    }

    public Long getId() { return id; }
    public User getUser() { return user; }
    public Mosque getMosque() { return mosque; }
    public Instant getCreatedAt() { return createdAt; }
}