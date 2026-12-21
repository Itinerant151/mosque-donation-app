package com.mosque_donation_app.backend.mosque;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.mosque_donation_app.backend.user.Role;
import com.mosque_donation_app.backend.user.User;
import com.mosque_donation_app.backend.user.UserRepository;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.web.server.ResponseStatusException;

class CommitteeControllerTest {

    private static final String PASSWORD = "Strong#Pass123";

    private final CommitteeMemberRepository committee = mock(CommitteeMemberRepository.class);
    private final MosqueRepository mosques = mock(MosqueRepository.class);
    private final MosqueAccess access = mock(MosqueAccess.class);
    private final UserRepository users = mock(UserRepository.class);
    private final PasswordEncoder encoder = mock(PasswordEncoder.class);
    private final CommitteeController controller =
            new CommitteeController(committee, mosques, access, users, encoder);

    private final User imam = user(10L, "Imam Yusuf", "imam@gmail.com", Role.MOSQUE_ADMIN);
    private final User ahmad = user(11L, "Br. Ahmad", "ahmad@gmail.com", Role.MOSQUE_ADMIN);
    private final User ali = user(1L, "Ali", "ali@gmail.com", Role.DONOR);
    private final Mosque central = mosque(100L, "Central Mosque", imam);
    private final Mosque other = mosque(200L, "Other Mosque", user(20L, "Imam Musa", "m@gmail.com",
            Role.MOSQUE_ADMIN));

    @BeforeEach
    void setUp() {
        when(users.save(any(User.class))).thenAnswer(call -> call.getArgument(0));
        when(committee.save(any(CommitteeMember.class))).thenAnswer(call -> call.getArgument(0));
        when(encoder.encode(anyString())).thenReturn("hashed");
        when(mosques.findByRepresentativeAndStatus(imam, MosqueStatus.APPROVED))
                .thenReturn(List.of(central));
        when(access.approvedMosque(imam)).thenReturn(central);
        when(access.approvedMosque(ahmad)).thenReturn(central);
    }

    private static User user(long id, String name, String email, Role role) {
        User user = new User(name, email, "hash", role);
        ReflectionTestUtils.setField(user, "id", id);
        return user;
    }

    private static Mosque mosque(long id, String name, User representative) {
        Mosque mosque = new Mosque(name, "1 Street", "Lagos", "Nigeria", representative, "Imam",
                "08000000000", null, null);
        ReflectionTestUtils.setField(mosque, "id", id);
        mosque.setStatus(MosqueStatus.APPROVED);
        return mosque;
    }

    private CommitteeMember row(long id, User member, Mosque mosque) {
        CommitteeMember row = new CommitteeMember(member, mosque);
        ReflectionTestUtils.setField(row, "id", id);
        when(committee.findById(id)).thenReturn(Optional.of(row));
        return row;
    }

    private static int statusOf(Runnable action) {
        ResponseStatusException thrown = assertThrows(ResponseStatusException.class, action::run);
        return thrown.getStatusCode().value();
    }

    // ---- adding ----

    @Test
    void theImamCanAddACommitteeMemberWhoGetsAMosqueLogin() {
        CommitteeController.Member added = controller.add(
                new CommitteeController.NewMember("  Br. Ahmad ", "Ahmad@Gmail.com", PASSWORD), imam);

        assertEquals("Br. Ahmad", added.name());
        assertEquals("ahmad@gmail.com", added.email());
        org.mockito.ArgumentCaptor<User> saved = org.mockito.ArgumentCaptor.forClass(User.class);
        verify(users).save(saved.capture());
        assertEquals(Role.MOSQUE_ADMIN, saved.getValue().getRole());
        assertEquals("hashed", saved.getValue().getPasswordHash());
    }

    @Test
    void aMosqueCanHaveOnlyOneCommitteeMember() {
        when(committee.countByMosque(central)).thenReturn(1L);

        assertEquals(409, statusOf(() -> controller.add(
                new CommitteeController.NewMember("Br. Ahmad", "ahmad@gmail.com", PASSWORD), imam)));
        verify(users, never()).save(any(User.class));
    }

    @Test
    void anEmailThatIsAlreadyInUseIsRefused() {
        when(users.existsByEmail("ahmad@gmail.com")).thenReturn(true);

        assertEquals(409, statusOf(() -> controller.add(
                new CommitteeController.NewMember("Br. Ahmad", "ahmad@gmail.com", PASSWORD), imam)));
    }

    @Test
    void badDetailsAreRejected() {
        assertEquals(400, statusOf(() -> controller.add(
                new CommitteeController.NewMember("  ", "ahmad@gmail.com", PASSWORD), imam)));
        assertEquals(400, statusOf(() -> controller.add(
                new CommitteeController.NewMember("Br. Ahmad", "not-an-email", PASSWORD), imam)));
        assertEquals(400, statusOf(() -> controller.add(
                new CommitteeController.NewMember("Br. Ahmad", "ahmad@gmail.com", ""), imam)));
    }

    @Test
    void theCommitteeMemberAndDonorsCannotAddOrRemoveCommitteeMembers() {
        assertEquals(403, statusOf(() -> controller.add(
                new CommitteeController.NewMember("X", "x@gmail.com", PASSWORD), ahmad)));
        assertEquals(403, statusOf(() -> controller.add(
                new CommitteeController.NewMember("X", "x@gmail.com", PASSWORD), ali)));
        assertEquals(403, statusOf(() -> controller.remove(5L, ahmad)));
    }

    // ---- removing ----

    @Test
    void removingTheCommitteeMemberTurnsTheAccountIntoADonorAndLogsItOut() {
        ahmad.setToken("abc", Instant.now().plusSeconds(3600));
        CommitteeMember row = row(5L, ahmad, central);

        controller.remove(5L, imam);

        assertEquals(Role.DONOR, ahmad.getRole());
        assertNull(ahmad.getTokenExpiry());
        verify(committee).delete(row);
    }

    @Test
    void theImamCannotRemoveAnotherMosquesCommitteeMember() {
        row(5L, ahmad, other);

        assertEquals(404, statusOf(() -> controller.remove(5L, imam)));
        verify(committee, never()).delete(any(CommitteeMember.class));
    }

    // ---- looking ----

    @Test
    void theImamSeesTheEmailButTheCommitteeMemberDoesNot() {
        when(committee.findByMosqueOrderByIdAsc(central))
                .thenReturn(List.of(new CommitteeMember(ahmad, central)));

        CommitteeController.Overview forImam = controller.overview(imam);
        assertTrue(forImam.canManage());
        assertEquals("ahmad@gmail.com", forImam.members().get(0).email());
        assertEquals("Imam Yusuf", forImam.imam());

        CommitteeController.Overview forAhmad = controller.overview(ahmad);
        assertFalse(forAhmad.canManage());
        assertNull(forAhmad.members().get(0).email());
    }
}