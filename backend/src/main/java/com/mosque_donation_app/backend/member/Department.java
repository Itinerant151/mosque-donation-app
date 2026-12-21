package com.mosque_donation_app.backend.member;

import com.mosque_donation_app.backend.mosque.Mosque;
import jakarta.persistence.*;

// A group inside one mosque, for example Youth, Sisters or Quran school
@Entity
@Table(name = "departments")
public class Department {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(optional = false)
    private Mosque mosque;

    @Column(nullable = false)
    private String name;

    protected Department() {
    }

    public Department(Mosque mosque, String name) {
        this.mosque = mosque;
        this.name = name;
    }

    public Long getId() { return id; }
    public Mosque getMosque() { return mosque; }
    public String getName() { return name; }
}