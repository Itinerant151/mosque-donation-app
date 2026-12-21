package com.mosque_donation_app.backend.member;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.mosque_donation_app.backend.mosque.Mosque;
import com.mosque_donation_app.backend.mosque.MosqueAccess;
import com.mosque_donation_app.backend.mosque.MosqueRepository;
import com.mosque_donation_app.backend.mosque.MosqueStatus;
import com.mosque_donation_app.backend.user.Role;
import com.mosque_donation_app.backend.user.User;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.web.server.ResponseStatusException;

class MemberControllerTest {

    private final MembershipRepository memberships = mock(MembershipRepository.class);
    private final DepartmentRepository departments = mock(DepartmentRepository.class);
    private final MosqueRepository mosques = mock(MosqueRepository.class);
    private final MosqueAccess access = mock(MosqueAccess.class);
    private final MemberController controller =
            new MemberController(memberships, departments, mosques, access);

    private final User ali = user(1L, "Ali", Role.DONOR);
    private final User sodiq = user(2L, "Sodiq", Role.DONOR);
    private final User imam = user(10L, "Imam Yusuf", Role.MOSQUE_ADMIN);
    private final User otherImam = user(20L, "Imam Musa", Role.MOSQUE_ADMIN);
    private final Mosque central = mosque(100L, "Central Mosque", MosqueStatus.APPROVED);
    private final Mosque other = mosque(200L, "Other Mosque", MosqueStatus.APPROVED);

    @BeforeEach
    void setUp() {
        when(memberships.save(any(Membership.class))).thenAnswer(call -> call.getArgument(0));
        when(departments.save(any(Department.class))).thenAnswer(call -> call.getArgument(0));
        when(access.approvedMosque(imam)).thenReturn(central);
        when(access.approvedMosque(otherImam)).thenReturn(other);
    }

    private static User user(long id, String name, Role role) {
        User user = new User(name, name.toLowerCase().replace(" ", "") + "@gmail.com", "hash", role);
        ReflectionTestUtils.setField(user, "id", id);
        return user;
    }

    private static Mosque mosque(long id, String name, MosqueStatus status) {
        Mosque mosque = new Mosque(name, "1 Street", "Lagos", "Nigeria", null, "Imam",
                "08000000000", null, null);
        ReflectionTestUtils.setField(mosque, "id", id);
        mosque.setStatus(status);
        return mosque;
    }

    private static Department department(long id, Mosque mosque, String name) {
        Department department = new Department(mosque, name);
        ReflectionTestUtils.setField(department, "id", id);
        return department;
    }

    private Membership member(long id, User user, Mosque mosque) {
        Membership member = new Membership(user, mosque);
        ReflectionTestUtils.setField(member, "id", id);
        when(memberships.findById(id)).thenReturn(Optional.of(member));
        return member;
    }

    private static int statusOf(Runnable action) {
        ResponseStatusException thrown = assertThrows(ResponseStatusException.class, action::run);
        return thrown.getStatusCode().value();
    }

    // ---- joining ----

    @Test
    void aDonorCanJoinAnApprovedMosque() {
        when(mosques.findById(100L)).thenReturn(Optional.of(central));

        MemberController.MyMembership joined =
                controller.join(new MemberController.JoinRequest(100L), ali);

        assertEquals("Central Mosque", joined.mosque());
        assertNull(joined.department());
    }

    @Test
    void joiningTheSameMosqueTwiceIsRefused() {
        when(mosques.findById(100L)).thenReturn(Optional.of(central));
        when(memberships.findByUserAndMosque(ali, central))
                .thenReturn(Optional.of(new Membership(ali, central)));

        assertEquals(409, statusOf(() ->
                controller.join(new MemberController.JoinRequest(100L), ali)));
    }

    @Test
    void aMosqueThatIsNotApprovedCannotBeJoined() {
        Mosque waiting = mosque(300L, "New Mosque", MosqueStatus.PENDING);
        when(mosques.findById(300L)).thenReturn(Optional.of(waiting));

        assertEquals(404, statusOf(() ->
                controller.join(new MemberController.JoinRequest(300L), ali)));
    }

    @Test
    void aMosqueAccountCannotJoinAMosque() {
        assertEquals(403, statusOf(() ->
                controller.join(new MemberController.JoinRequest(100L), imam)));
    }

    // ---- seeing and removing a membership ----

    @Test
    void aMemberSeesTheirOwnMembership() {
        member(5L, ali, central);

        MemberController.MemberDetail detail = controller.get(5L, ali);

        assertEquals("Ali", detail.name());
        assertEquals("Central Mosque", detail.mosque());
    }

    @Test
    void theMosqueSeesItsOwnMembersButAnotherMosqueDoesNot() {
        member(5L, ali, central);

        assertEquals("Ali", controller.get(5L, imam).name());
        assertEquals(404, statusOf(() -> controller.get(5L, otherImam)));
    }

    @Test
    void anotherDonorCannotSeeOrRemoveAMembership() {
        member(5L, ali, central);

        assertEquals(404, statusOf(() -> controller.get(5L, sodiq)));
        assertEquals(404, statusOf(() -> controller.remove(5L, sodiq)));
        verify(memberships, never()).delete(any(Membership.class));
    }

    @Test
    void aMemberCanLeaveAndTheMosqueCanRemoveAMember() {
        Membership mine = member(5L, ali, central);
        controller.remove(5L, ali);
        verify(memberships).delete(mine);

        Membership theirs = member(6L, sodiq, central);
        controller.remove(6L, imam);
        verify(memberships).delete(theirs);
    }

    // ---- departments ----

    @Test
    void aMosqueCanCreateADepartment() {
        MemberController.DepartmentItem created =
                controller.createDepartment(new MemberController.NewDepartment("  Youth  "), imam);

        assertEquals("Youth", created.name());
        assertEquals(0, created.members());
    }

    @Test
    void aBlankOrTooLongDepartmentNameIsRejected() {
        assertEquals(400, statusOf(() ->
                controller.createDepartment(new MemberController.NewDepartment("   "), imam)));
        assertEquals(400, statusOf(() ->
                controller.createDepartment(
                        new MemberController.NewDepartment("x".repeat(61)), imam)));
    }

    @Test
    void aDepartmentNameCannotBeUsedTwiceInOneMosque() {
        when(departments.existsByMosqueAndNameIgnoreCase(central, "Youth")).thenReturn(true);

        assertEquals(409, statusOf(() ->
                controller.createDepartment(new MemberController.NewDepartment("Youth"), imam)));
    }

    @Test
    void aMosqueCannotHaveMoreThanThirtyDepartments() {
        when(departments.countByMosque(central)).thenReturn(30L);

        assertEquals(409, statusOf(() ->
                controller.createDepartment(new MemberController.NewDepartment("Extra"), imam)));
    }

    @Test
    void aDonorCannotManageDepartments() {
        when(access.approvedMosque(ali)).thenThrow(
                new ResponseStatusException(org.springframework.http.HttpStatus.FORBIDDEN));

        assertEquals(403, statusOf(() ->
                controller.createDepartment(new MemberController.NewDepartment("Youth"), ali)));
    }

    @Test
    void aDepartmentWithMembersCannotBeDeleted() {
        Department youth = department(7L, central, "Youth");
        when(departments.findById(7L)).thenReturn(Optional.of(youth));
        when(memberships.countByDepartment(youth)).thenReturn(2L);

        assertEquals(409, statusOf(() -> controller.deleteDepartment(7L, imam)));
        verify(departments, never()).delete(any(Department.class));
    }

    @Test
    void anEmptyDepartmentCanBeDeletedButOnlyByItsOwnMosque() {
        Department youth = department(7L, central, "Youth");
        when(departments.findById(7L)).thenReturn(Optional.of(youth));

        assertEquals(404, statusOf(() -> controller.deleteDepartment(7L, otherImam)));
        controller.deleteDepartment(7L, imam);
        verify(departments).delete(youth);
    }

    // ---- grouping members ----

    @Test
    void aMosqueCanPlaceAMemberInItsOwnDepartmentAndTakeThemOut() {
        member(5L, ali, central);
        when(departments.findById(7L)).thenReturn(Optional.of(department(7L, central, "Youth")));

        MemberController.MemberItem placed =
                controller.assign(5L, new MemberController.AssignRequest(7L), imam);
        assertEquals("Youth", placed.department());

        MemberController.MemberItem removed =
                controller.assign(5L, new MemberController.AssignRequest(null), imam);
        assertNull(removed.department());
    }

    @Test
    void aMemberCannotBePlacedInAnotherMosquesDepartment() {
        member(5L, ali, central);
        when(departments.findById(8L)).thenReturn(Optional.of(department(8L, other, "Sisters")));

        assertEquals(404, statusOf(() ->
                controller.assign(5L, new MemberController.AssignRequest(8L), imam)));
    }

    @Test
    void aMosqueCannotGroupAnotherMosquesMember() {
        member(5L, ali, other);

        assertEquals(404, statusOf(() ->
                controller.assign(5L, new MemberController.AssignRequest(null), imam)));
    }
}