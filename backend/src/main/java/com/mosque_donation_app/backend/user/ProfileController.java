package com.mosque_donation_app.backend.user;

import com.mosque_donation_app.backend.donation.Donation;
import com.mosque_donation_app.backend.donation.DonationRepository;
import com.mosque_donation_app.backend.mosque.Mosque;
import com.mosque_donation_app.backend.mosque.MosqueRepository;
import com.mosque_donation_app.backend.mosque.MosqueStatus;
import java.math.BigDecimal;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@CrossOrigin(origins = "http://localhost:8082")
@RestController
@RequestMapping("/api/profile")
public class ProfileController {

    private final DonationRepository donations;
    private final MosqueRepository mosques;
    private final UserRepository users;
    private final PasswordEncoder encoder;

    public ProfileController(DonationRepository donations, MosqueRepository mosques,
                             UserRepository users, PasswordEncoder encoder) {
        this.donations = donations;
        this.mosques = mosques;
        this.users = users;
        this.encoder = encoder;
    }

    record NameRequest(String name) {
    }

    record EmailRequest(String email, String password) {
    }

    // The mosque's name and main phone cannot be changed here; phone is accepted
    // only so the app can send the whole form, and is ignored
    record MosqueRequest(String address, String city, String country, String phone,
                         String secondContactName, String secondContactPhone) {
    }

    record MosqueInfo(String name, String address, String city, String country,
                      String phone, String secondContactName, String secondContactPhone,
                      String status) {
        static MosqueInfo from(Mosque m) {
            return new MosqueInfo(m.getName(), m.getAddress(), m.getCity(), m.getCountry(),
                    m.getPhone(), m.getSecondContactName(), m.getSecondContactPhone(),
                    m.getStatus().name());
        }
    }

    // totalGiven and donationCount are for donors; mosque is for mosque representatives
    record ProfileResponse(String name, String email, Role role, BigDecimal totalGiven,
                           int donationCount, MosqueInfo mosque) {
    }

    @GetMapping
    public ProfileResponse get(@AuthenticationPrincipal User user) {
        return build(user);
    }

    // Lets a person change their own name; the account comes from who is logged in
    @PostMapping("/name")
    public ProfileResponse changeName(@RequestBody NameRequest request,
                                      @AuthenticationPrincipal User user) {
        String name = request.name() == null ? "" : request.name().trim();
        if (name.isEmpty() || name.length() > 100) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        }
        user.setName(name);
        users.save(user);
        return build(user);
    }

    // Lets a person change their own login email; their password is asked for again first
    @PostMapping("/email")
    public ProfileResponse changeEmail(@RequestBody EmailRequest request,
                                       @AuthenticationPrincipal User user) {
        if (!Validation.email(request.email()) || request.password() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        }
        // 403, not 401, so the app does not think the person was logged out
        if (!encoder.matches(request.password(), user.getPasswordHash())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        }
        String email = request.email().trim().toLowerCase();
        if (email.equals(user.getEmail())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        }
        if (users.existsByEmail(email)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT);
        }
        user.setEmail(email);
        try {
            users.save(user);
        } catch (DataIntegrityViolationException e) {
            // Someone else took the address between the check and the save
            throw new ResponseStatusException(HttpStatus.CONFLICT);
        }
        return build(user);
    }

    // Lets a mosque representative update the details of their approved mosque.
    // The name and main phone stay as they are.
    @PostMapping("/mosque")
    public ProfileResponse changeMosque(@RequestBody MosqueRequest request,
                                        @AuthenticationPrincipal User user) {
        if (user.getRole() != Role.MOSQUE_ADMIN) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        }
        Mosque mosque = mosques.findFirstByRepresentativeAndStatus(user, MosqueStatus.APPROVED)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));

        String address = clean(request.address());
        String city = clean(request.city());
        String country = clean(request.country());
        String contactName = clean(request.secondContactName());
        String contactPhone = clean(request.secondContactPhone());
        if (address.isEmpty() || city.isEmpty() || country.isEmpty()
                || contactName.isEmpty() || contactPhone.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        }
        // The second contact must be a different number from the mosque's main phone
        if (digits(contactPhone).equals(digits(mosque.getPhone()))) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        }

        mosque.setAddress(address);
        mosque.setCity(city);
        mosque.setCountry(country);
        mosque.setSecondContactName(contactName);
        mosque.setSecondContactPhone(contactPhone);
        mosques.save(mosque);
        return build(user);
    }

    private static String clean(String value) {
        return value == null ? "" : value.trim();
    }

    // "+234 801 111 1111" and "+2348011111111" count as the same number
    private static String digits(String phone) {
        return phone == null ? "" : phone.replaceAll("[^0-9]", "");
    }

    private ProfileResponse build(User user) {
        BigDecimal total = null;
        int count = 0;
        MosqueInfo mosque = null;

        if (user.getRole() == Role.DONOR) {
            var given = donations.findByDonorAndStatusOrderByCreatedAtDesc(
                    user, Donation.Status.SUCCESS);
            total = given.stream().map(Donation::getAmount)
                    .reduce(BigDecimal.ZERO, BigDecimal::add);
            count = given.size();
        } else if (user.getRole() == Role.MOSQUE_ADMIN) {
            mosque = mosques.findFirstByRepresentativeAndStatus(user, MosqueStatus.APPROVED)
                    .map(MosqueInfo::from)
                    .orElse(null);
        }
        return new ProfileResponse(user.getName(), user.getEmail(), user.getRole(),
                total, count, mosque);
    }
}