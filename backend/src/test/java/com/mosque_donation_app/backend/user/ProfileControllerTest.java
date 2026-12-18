package com.mosque_donation_app.backend.user;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.mosque_donation_app.backend.donation.DonationRepository;
import com.mosque_donation_app.backend.mosque.Mosque;
import com.mosque_donation_app.backend.mosque.MosqueRepository;
import com.mosque_donation_app.backend.mosque.MosqueStatus;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.function.Executable;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.web.server.ResponseStatusException;

class ProfileControllerTest {

    private final DonationRepository donations = mock(DonationRepository.class);
    private final MosqueRepository mosques = mock(MosqueRepository.class);
    private final UserRepository users = mock(UserRepository.class);
    private final PasswordEncoder encoder = new BCryptPasswordEncoder();
    private final ProfileController controller =
            new ProfileController(donations, mosques, users, encoder);

    private User account(Role role) {
        User user = new User("Ali", "ali@gmail.com", encoder.encode("Secret123"), role);
        ReflectionTestUtils.setField(user, "id", 1L);
        return user;
    }

    private static int statusOf(Executable call) {
        return assertThrows(ResponseStatusException.class, call).getStatusCode().value();
    }

    @Test
    void changesEmailWhenThePasswordIsRight() {
        User user = account(Role.DONOR);

        ProfileController.ProfileResponse response = controller.changeEmail(
                new ProfileController.EmailRequest(" New@Gmail.com ", "Secret123"), user);

        assertEquals("new@gmail.com", response.email());
        assertEquals("new@gmail.com", user.getEmail());
        verify(users).save(user);
    }

    @Test
    void refusesTheWrongPassword() {
        User user = account(Role.DONOR);

        int status = statusOf(() -> controller.changeEmail(
                new ProfileController.EmailRequest("new@gmail.com", "WrongPass1"), user));

        assertEquals(403, status);
        assertEquals("ali@gmail.com", user.getEmail());
        verify(users, never()).save(any());
    }

    @Test
    void refusesAnEmailThatIsAlreadyUsed() {
        User user = account(Role.DONOR);
        when(users.existsByEmail("taken@gmail.com")).thenReturn(true);

        int status = statusOf(() -> controller.changeEmail(
                new ProfileController.EmailRequest("taken@gmail.com", "Secret123"), user));

        assertEquals(409, status);
        verify(users, never()).save(any());
    }

    @Test
    void refusesYourOwnEmailAndInvalidOnes() {
        User user = account(Role.DONOR);

        assertEquals(400, statusOf(() -> controller.changeEmail(
                new ProfileController.EmailRequest("ali@gmail.com", "Secret123"), user)));
        assertEquals(400, statusOf(() -> controller.changeEmail(
                new ProfileController.EmailRequest("not-an-email", "Secret123"), user)));
    }

    @Test
    void changesTheNameAndRejectsAnEmptyOne() {
        User user = account(Role.DONOR);

        ProfileController.ProfileResponse response =
                controller.changeName(new ProfileController.NameRequest("  Ali Bello "), user);

        assertEquals("Ali Bello", response.name());
        assertEquals(400, statusOf(() ->
                controller.changeName(new ProfileController.NameRequest("   "), user)));
    }

    private Mosque approvedMosque(User representative) {
        Mosque mosque = new Mosque("Central Mosque", "1 Road", "Lagos", "Nigeria",
                representative, "Imam", "+2348011111111", "Musa", "+2348022222222");
        mosque.setStatus(MosqueStatus.APPROVED);
        when(mosques.findFirstByRepresentativeAndStatus(representative, MosqueStatus.APPROVED))
                .thenReturn(Optional.of(mosque));
        return mosque;
    }

    @Test
    void mosqueRepresentativeUpdatesTheMosqueDetails() {
        User rep = account(Role.MOSQUE_ADMIN);
        Mosque mosque = approvedMosque(rep);

        ProfileController.ProfileResponse response = controller.changeMosque(
                new ProfileController.MosqueRequest("5 Street", "Abuja", "Nigeria",
                        "+234 801 111 1111", "Musa", "+2348033333333"), rep);

        assertEquals("Abuja", mosque.getCity());
        assertEquals("+2348011111111", mosque.getPhone());
        assertEquals("Central Mosque", mosque.getName());
        assertEquals("Abuja", response.mosque().city());
        verify(mosques).save(mosque);
    }

    @Test
    void refusesTheSamePhoneTwiceAndMissingFields() {
        User rep = account(Role.MOSQUE_ADMIN);
        approvedMosque(rep);

        assertEquals(400, statusOf(() -> controller.changeMosque(
                new ProfileController.MosqueRequest("5 Street", "Abuja", "Nigeria",
                        "+2348011111111", "Musa", "+234 801 111 1111"), rep)));
        assertEquals(400, statusOf(() -> controller.changeMosque(
                new ProfileController.MosqueRequest(" ", "Abuja", "Nigeria",
                        "+2348011111111", "Musa", "+2348033333333"), rep)));
    }

    @Test
    void donorsCannotEditAMosque() {
        User donor = account(Role.DONOR);

        assertEquals(403, statusOf(() -> controller.changeMosque(
                new ProfileController.MosqueRequest("5 Street", "Abuja", "Nigeria",
                        "+2348011111111", "Musa", "+2348033333333"), donor)));
    }
}