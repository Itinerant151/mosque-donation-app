package com.mosque_donation_app.backend.mosque;

import com.mosque_donation_app.backend.email.EmailService;
import com.mosque_donation_app.backend.user.Role;
import com.mosque_donation_app.backend.user.User;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/admin/mosques")
public class AdminController {

    private final MosqueRepository mosques;

    private final EmailService email;

    public AdminController(MosqueRepository mosques, EmailService email) {
        this.mosques = mosques;
        this.email = email;
    }

    record PendingMosque(Long id, String name, String address, String city, String country,
                         String representative, String role, String email, String phone,
                         String secondContact, String secondPhone) {
    }

    @GetMapping
    public List<PendingMosque> pending() {
        return mosques.findByStatus(MosqueStatus.PENDING).stream()
                .map(m -> new PendingMosque(m.getId(), m.getName(), m.getAddress(), m.getCity(),
                        m.getCountry(), m.getRepresentative().getName(), m.getRepresentativeRole(),
                        m.getRepresentative().getEmail(), m.getPhone(),
                        m.getSecondContactName(), m.getSecondContactPhone()))
                .toList();
    }

    @PostMapping("/{id}/approve")
    @Transactional
    public void approve(@PathVariable Long id) {
        Mosque mosque = findPending(id);
        mosque.setStatus(MosqueStatus.APPROVED);
        User representative = mosque.getRepresentative();
        representative.setRole(Role.MOSQUE_ADMIN);
        email.sendMosqueApproved(representative.getEmail(), representative.getName(),
                mosque.getName());
    }

    @PostMapping("/{id}/reject")
    @Transactional
    public void reject(@PathVariable Long id) {
        Mosque mosque = findPending(id);
        mosque.setStatus(MosqueStatus.REJECTED);
        User representative = mosque.getRepresentative();
        email.sendMosqueRejected(representative.getEmail(), representative.getName(),
                mosque.getName());
    }

    private Mosque findPending(Long id) {
        return mosques.findById(id)
                .filter(m -> m.getStatus() == MosqueStatus.PENDING)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
    }
}