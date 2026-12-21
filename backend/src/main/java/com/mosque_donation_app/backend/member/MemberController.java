package com.mosque_donation_app.backend.member;

import com.mosque_donation_app.backend.mosque.Mosque;
import com.mosque_donation_app.backend.mosque.MosqueAccess;
import com.mosque_donation_app.backend.mosque.MosqueRepository;
import com.mosque_donation_app.backend.mosque.MosqueStatus;
import com.mosque_donation_app.backend.user.Role;
import com.mosque_donation_app.backend.user.User;
import java.time.Instant;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

// Donors join a mosque as members; the mosque groups its members into departments.
// A mosque sees a member's name and department only, never their email.
@CrossOrigin(origins = "http://localhost:8082")
@RestController
@RequestMapping("/api/members")
public class MemberController {

    private static final int MAX_DEPARTMENTS = 30;
    private static final int MAX_NAME = 60;

    private final MembershipRepository memberships;
    private final DepartmentRepository departments;
    private final MosqueRepository mosques;
    private final MosqueAccess access;

    public MemberController(MembershipRepository memberships, DepartmentRepository departments,
                            MosqueRepository mosques, MosqueAccess access) {
        this.memberships = memberships;
        this.departments = departments;
        this.mosques = mosques;
        this.access = access;
    }

    record JoinRequest(Long mosqueId) {
    }

    record NewDepartment(String name) {
    }

    // departmentId null takes the member out of their department
    record AssignRequest(Long departmentId) {
    }

    record MyMembership(Long id, Long mosqueId, String mosque, String department,
                        Instant joinedAt) {
    }

    record MemberItem(Long id, String name, Long departmentId, String department,
                      Instant joinedAt) {
    }

    record MemberDetail(Long id, String name, String mosque, String department,
                        Instant joinedAt) {
    }

    record DepartmentItem(Long id, String name, long members) {
    }

    // ---- donor side ----

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public MyMembership join(@RequestBody JoinRequest request, @AuthenticationPrincipal User user) {
        if (user.getRole() != Role.DONOR) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        }
        if (request.mosqueId() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        }
        Mosque mosque = mosques.findById(request.mosqueId())
                .filter(m -> m.getStatus() == MosqueStatus.APPROVED)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        if (memberships.findByUserAndMosque(user, mosque).isPresent()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT);
        }
        return toMine(memberships.save(new Membership(user, mosque)));
    }

    @GetMapping("/mine")
    public List<MyMembership> mine(@AuthenticationPrincipal User user) {
        return memberships.findByUserOrderByJoinedAtDesc(user).stream()
                .map(MemberController::toMine)
                .toList();
    }

    // One membership: the member sees their own, and a mosque account sees its own members'
    @GetMapping("/{id}")
    public MemberDetail get(@PathVariable Long id, @AuthenticationPrincipal User user) {
        Membership member = visible(id, user);
        return new MemberDetail(member.getId(), member.getUser().getName(),
                member.getMosque().getName(), departmentName(member), member.getJoinedAt());
    }

    // A member leaves, or the mosque removes a member
    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void remove(@PathVariable Long id, @AuthenticationPrincipal User user) {
        memberships.delete(visible(id, user));
    }

    // ---- mosque side ----

    @GetMapping
    public List<MemberItem> members(@AuthenticationPrincipal User user) {
        Mosque mosque = access.approvedMosque(user);
        return memberships.findByMosqueOrderByJoinedAtDesc(mosque).stream()
                .map(MemberController::toItem)
                .toList();
    }

    @GetMapping("/departments")
    public List<DepartmentItem> departmentList(@AuthenticationPrincipal User user) {
        Mosque mosque = access.approvedMosque(user);
        return departments.findByMosqueOrderByNameAsc(mosque).stream()
                .map(d -> new DepartmentItem(d.getId(), d.getName(),
                        memberships.countByDepartment(d)))
                .toList();
    }

    @PostMapping("/departments")
    @ResponseStatus(HttpStatus.CREATED)
    public DepartmentItem createDepartment(@RequestBody NewDepartment request,
                                           @AuthenticationPrincipal User user) {
        Mosque mosque = access.approvedMosque(user);
        String name = request.name() == null ? "" : request.name().trim();
        if (name.isEmpty() || name.length() > MAX_NAME) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        }
        if (departments.countByMosque(mosque) >= MAX_DEPARTMENTS
                || departments.existsByMosqueAndNameIgnoreCase(mosque, name)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT);
        }
        Department saved = departments.save(new Department(mosque, name));
        return new DepartmentItem(saved.getId(), saved.getName(), 0);
    }

    // A department that still has members cannot be deleted
    @DeleteMapping("/departments/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteDepartment(@PathVariable Long id, @AuthenticationPrincipal User user) {
        Mosque mosque = access.approvedMosque(user);
        Department department = ownDepartment(id, mosque);
        if (memberships.countByDepartment(department) > 0) {
            throw new ResponseStatusException(HttpStatus.CONFLICT);
        }
        departments.delete(department);
    }

    @PostMapping("/{id}/department")
    public MemberItem assign(@PathVariable Long id, @RequestBody AssignRequest request,
                             @AuthenticationPrincipal User user) {
        Mosque mosque = access.approvedMosque(user);
        Membership member = memberships.findById(id)
                .filter(m -> m.getMosque().getId().equals(mosque.getId()))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        member.setDepartment(request.departmentId() == null
                ? null : ownDepartment(request.departmentId(), mosque));
        return toItem(memberships.save(member));
    }

    // ---- helpers ----

    // The membership if this person may see it; otherwise it looks like it does not exist
    private Membership visible(Long id, User user) {
        Membership member = memberships.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        if (member.getUser().getId().equals(user.getId())) {
            return member;
        }
        if (user.getRole() == Role.MOSQUE_ADMIN
                && access.approvedMosque(user).getId().equals(member.getMosque().getId())) {
            return member;
        }
        throw new ResponseStatusException(HttpStatus.NOT_FOUND);
    }

    // A department of the logged-in mosque; another mosque's is 404
    private Department ownDepartment(Long id, Mosque mosque) {
        return departments.findById(id)
                .filter(d -> d.getMosque().getId().equals(mosque.getId()))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
    }

    private static String departmentName(Membership member) {
        return member.getDepartment() != null ? member.getDepartment().getName() : null;
    }

    private static MyMembership toMine(Membership m) {
        return new MyMembership(m.getId(), m.getMosque().getId(), m.getMosque().getName(),
                departmentName(m), m.getJoinedAt());
    }

    private static MemberItem toItem(Membership m) {
        Department department = m.getDepartment();
        return new MemberItem(m.getId(), m.getUser().getName(),
                department != null ? department.getId() : null, departmentName(m),
                m.getJoinedAt());
    }
}