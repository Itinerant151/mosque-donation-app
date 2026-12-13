package com.mosque_donation_app.backend.mosque;

import com.mosque_donation_app.backend.user.User;
import jakarta.persistence.*;

@Entity
@Table(name = "mosques")
public class Mosque {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private String name;
    private String address;
    private String city;
    private String country;

    @ManyToOne
    private User representative;

    private String representativeRole;
    private String phone;
    private String secondContactName;
    private String secondContactPhone;

    @Enumerated(EnumType.STRING)
    private MosqueStatus status = MosqueStatus.PENDING;

    protected Mosque() {
    }

    public Mosque(String name, String address, String city, String country, User representative,
                  String representativeRole, String phone,
                  String secondContactName, String secondContactPhone) {
        this.name = name;
        this.address = address;
        this.city = city;
        this.country = country;
        this.representative = representative;
        this.representativeRole = representativeRole;
        this.phone = phone;
        this.secondContactName = secondContactName;
        this.secondContactPhone = secondContactPhone;
    }

    public Long getId() { return id; }
    public String getName() { return name; }
    public MosqueStatus getStatus() { return status; }
}