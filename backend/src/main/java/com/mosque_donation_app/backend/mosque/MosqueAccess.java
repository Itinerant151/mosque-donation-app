package com.mosque_donation_app.backend.mosque;

import com.mosque_donation_app.backend.user.Role;
import com.mosque_donation_app.backend.user.User;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

// One place that works out which mosque a logged-in mosque account acts for.
// Controllers call this instead of each keeping their own copy of the check.
@Component
public class MosqueAccess {

    private final MosqueRepository mosques;

    public MosqueAccess(MosqueRepository mosques) {
        this.mosques = mosques;
    }

    // The approved mosque of the logged-in mosque account; anyone else is turned away (403)
    public Mosque approvedMosque(User user) {
        if (user.getRole() != Role.MOSQUE_ADMIN) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        }
        return mosques.findFirstByRepresentativeAndStatus(user, MosqueStatus.APPROVED)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN));
    }
}