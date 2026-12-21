package com.mosque_donation_app.backend.mosque;

import com.mosque_donation_app.backend.user.Role;
import com.mosque_donation_app.backend.user.User;
import com.mosque_donation_app.backend.user.UserRepository;
import com.mosque_donation_app.backend.user.Validation;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

// A mosque has two logins: the Imam who registered it, and one committee member whom the Imam
// adds here. Both have the same rights; only the Imam can add or remove the committee member.
@CrossOrigin(origins = "http://localhost:8082")
@RestController
@RequestMapping("/api/committee")
public class CommitteeController {

    private static final int MAX_MEMBERS = 1;

    private final CommitteeMemberRepository committee;
    private final MosqueRepository mosques;
    private final MosqueAccess access;
    private final UserRepository users;
    private final PasswordEncoder encoder;

    public CommitteeController(CommitteeMemberRepository committee, MosqueRepository mosques,
                               MosqueAccess access, UserRepository users,
                               PasswordEncoder encoder) {
        this.committee = committee;
        this.mosques = mosques;
        this.access = access;
        this.users = users;
        this.encoder = encoder;
    }

    record NewMember(String name, String email, String password) {
    }

    // The email is shown only to the Imam
    record Member(Long id, String name, String email) {
    }

    record Overview(String imam, boolean canManage, List<Member> members) {
    }

    // Both logins can see who the mosque's logins are
    @GetMapping
    public Overview overview(@AuthenticationPrincipal User user) {
        Mosque mosque = access.approvedMosque(user);
        boolean canManage = isRepresentative(user, mosque);
        List<Member> members = committee.findByMosqueOrderByIdAsc(mosque).stream()
                .map(c -> toMember(c, canManage))
                .toList();
        String imam = mosque.getRepresentative() != null
                ? mosque.getRepresentative().getName() : null;
        return new Overview(imam, canManage, members);
    }

    // The Imam creates the committee member's account and chooses its first password
    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public Member add(@RequestBody NewMember request, @AuthenticationPrincipal User user) {
        Mosque mosque = representedMosque(user);
        String name = request.name() == null ? "" : request.name().trim();
        if (name.isEmpty() || name.length() > 100 || !Validation.email(request.email())
                || !Validation.password(request.password())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        }
        if (committee.countByMosque(mosque) >= MAX_MEMBERS) {
            throw new ResponseStatusException(HttpStatus.CONFLICT);
        }
        String email = request.email().trim().toLowerCase();
        if (users.existsByEmail(email)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT);
        }
        User member = users.save(new User(name, email, encoder.encode(request.password()),
                Role.MOSQUE_ADMIN));
        return toMember(committee.save(new CommitteeMember(member, mosque)), true);
    }

    // The account is not deleted, because past approvals and records name it. It stops being a
    // mosque login, becomes an ordinary donor account and is logged out.
    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Transactional
    public void remove(@PathVariable Long id, @AuthenticationPrincipal User user) {
        Mosque mosque = representedMosque(user);
        CommitteeMember row = committee.findById(id)
                .filter(c -> c.getMosque().getId().equals(mosque.getId()))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        User member = row.getUser();
        member.setRole(Role.DONOR);
        member.setToken(null, null);
        users.save(member);
        committee.delete(row);
    }

    // The mosque the logged-in Imam registered; the committee member's account is turned away
    private Mosque representedMosque(User user) {
        if (user.getRole() != Role.MOSQUE_ADMIN) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        }
        return mosques.findByRepresentativeAndStatus(user, MosqueStatus.APPROVED).stream()
                .findFirst()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN));
    }

    private static boolean isRepresentative(User user, Mosque mosque) {
        return mosque.getRepresentative() != null
                && mosque.getRepresentative().getId().equals(user.getId());
    }

    private static Member toMember(CommitteeMember c, boolean showEmail) {
        return new Member(c.getId(), c.getUser().getName(),
                showEmail ? c.getUser().getEmail() : null);
    }
}