package com.mosque_donation_app.backend.member;

import com.mosque_donation_app.backend.mosque.Mosque;
import com.mosque_donation_app.backend.user.User;
import jakarta.persistence.*;
import java.time.Instant;

// A donor who has joined a mosque as a member, and the department the mosque placed them in
@Entity
@Table(name = "memberships")
public class Membership {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(optional = false)
    private User user;

    @ManyToOne(optional = false)
    private Mosque mosque;

    // Null until the mosque places the member in a department
    @ManyToOne
    private Department department;

    private Instant joinedAt = Instant.now();

    protected Membership() {
    }

    public Membership(User user, Mosque mosque) {
        this.user = user;
        this.mosque = mosque;
    }

    public void setDepartment(Department department) { this.department = department; }

    public Long getId() { return id; }
    public User getUser() { return user; }
    public Mosque getMosque() { return mosque; }
    public Department getDepartment() { return department; }
    public Instant getJoinedAt() { return joinedAt; }
}