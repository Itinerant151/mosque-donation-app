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

    public void setStatus(MosqueStatus status) { this.status = status; }
    public void setAddress(String address) { this.address = address; }
    public void setCity(String city) { this.city = city; }
    public void setCountry(String country) { this.country = country; }
    public void setSecondContactName(String secondContactName) { this.secondContactName = secondContactName; }
    public void setSecondContactPhone(String secondContactPhone) { this.secondContactPhone = secondContactPhone; }

    public Long getId() { return id; }
    public String getName() { return name; }
    public String getAddress() { return address; }
    public String getCity() { return city; }
    public String getCountry() { return country; }
    public User getRepresentative() { return representative; }
    public String getRepresentativeRole() { return representativeRole; }
    public String getPhone() { return phone; }
    public String getSecondContactName() { return secondContactName; }
    public String getSecondContactPhone() { return secondContactPhone; }
    public MosqueStatus getStatus() { return status; }
}