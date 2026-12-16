package com.mosque_donation_app.backend.mosque;

import com.mosque_donation_app.backend.user.Role;
import com.mosque_donation_app.backend.user.User;
import com.mosque_donation_app.backend.user.UserRepository;
import com.mosque_donation_app.backend.user.Validation;
import java.util.stream.Stream;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@CrossOrigin(origins = "http://localhost:8082")
@RestController
@RequestMapping("/api/mosques")
public class MosqueController {

    private final MosqueRepository mosques;
    private final UserRepository users;
    private final PasswordEncoder encoder;

    public MosqueController(MosqueRepository mosques, UserRepository users, PasswordEncoder encoder) {
        this.mosques = mosques;
        this.users = users;
        this.encoder = encoder;
    }

    record MosqueRequest(String mosqueName, String address, String city, String country,
                         String representativeName, String representativeRole,
                         String email, String password, String phone,
                         String secondContactName, String secondContactPhone) {
    }

    record MosqueResponse(Long id, String name, MosqueStatus status) {
    }

    @PostMapping("/register")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public MosqueResponse register(@RequestBody MosqueRequest r) {
        boolean missing = Stream.of(r.mosqueName(), r.address(), r.city(), r.country(),
                        r.representativeName(), r.representativeRole(), r.secondContactName())
                .anyMatch(value -> value == null || value.isBlank());
        String phone = Validation.cleanPhone(r.phone());
        String secondPhone = Validation.cleanPhone(r.secondContactPhone());

        if (missing || !Validation.email(r.email()) || !Validation.password(r.password())
                || !Validation.phone(phone) || !Validation.phone(secondPhone)
                || phone.equals(secondPhone)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        }
        String email = r.email().trim().toLowerCase();
        if (users.existsByEmail(email)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT);
        }
        // Stray spaces from the form are removed here, so "Nigeria " and "Nigeria" are the same
        User representative = users.save(new User(r.representativeName().trim(), email,
                encoder.encode(r.password()), Role.DONOR));
        Mosque mosque = mosques.save(new Mosque(r.mosqueName().trim(), r.address().trim(),
                r.city().trim(), r.country().trim(),
                representative, r.representativeRole().trim(), phone,
                r.secondContactName().trim(), secondPhone));
        return new MosqueResponse(mosque.getId(), mosque.getName(), mosque.getStatus());
    }
}