package com.mosque_donation_app.backend.donation;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.mosque_donation_app.backend.campaign.Campaign;
import com.mosque_donation_app.backend.campaign.CampaignRepository;
import com.mosque_donation_app.backend.email.EmailService;
import com.mosque_donation_app.backend.mosque.Mosque;
import com.mosque_donation_app.backend.mosque.MosqueAccess;
import com.mosque_donation_app.backend.payout.BankAccountRepository;
import com.mosque_donation_app.backend.user.Role;
import com.mosque_donation_app.backend.user.User;
import java.math.BigDecimal;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.web.server.ResponseStatusException;

class DonationReceiptTest {

    private final DonationRepository donations = mock(DonationRepository.class);
    private final DonationController controller = new DonationController(
            donations, mock(CampaignRepository.class), mock(MosqueAccess.class),
            mock(PaystackClient.class), mock(EmailService.class),
            mock(BankAccountRepository.class));

    private static User donor(long id, String name, String email) {
        User user = new User(name, email, "hash", Role.DONOR);
        ReflectionTestUtils.setField(user, "id", id);
        return user;
    }

    private static Donation donation(User donor, boolean anonymous, Donation.Status status) {
        Mosque mosque = mock(Mosque.class);
        when(mosque.getName()).thenReturn("Central Mosque");
        Campaign campaign = mock(Campaign.class);
        when(campaign.getTitle()).thenReturn("Roof repair");
        when(campaign.getMosque()).thenReturn(mosque);
        Donation donation = new Donation("SH-1", new BigDecimal("5000"), donor, campaign,
                "exp://example", anonymous);
        donation.setStatus(status);
        return donation;
    }

    @Test
    void aDonorGetsTheReceiptOfTheirOwnDonation() {
        User ali = donor(1L, "Ali", "ali@gmail.com");
        Donation stored = donation(ali, false, Donation.Status.SUCCESS);
        when(donations.findById(7L)).thenReturn(Optional.of(stored));

        DonationController.Receipt receipt = controller.receipt(7L, ali);

        assertEquals("SH-1", receipt.reference());
        assertEquals("Ali", receipt.donorName());
        assertEquals("ali@gmail.com", receipt.donorEmail());
        assertEquals(new BigDecimal("5000"), receipt.amount());
        assertEquals("Roof repair", receipt.campaign());
        assertEquals("Central Mosque", receipt.mosque());
        assertFalse(receipt.anonymous());
    }

    @Test
    void anAnonymousGiftIsMarkedAsSuch() {
        User ali = donor(1L, "Ali", "ali@gmail.com");
        Donation stored = donation(ali, true, Donation.Status.SUCCESS);
        when(donations.findById(7L)).thenReturn(Optional.of(stored));

        assertTrue(controller.receipt(7L, ali).anonymous());
    }

    @Test
    void anotherDonorCannotSeeTheReceipt() {
        User ali = donor(1L, "Ali", "ali@gmail.com");
        User sodiq = donor(2L, "Sodiq", "sodiq@gmail.com");
        Donation stored = donation(ali, false, Donation.Status.SUCCESS);
        when(donations.findById(7L)).thenReturn(Optional.of(stored));

        ResponseStatusException thrown =
                assertThrows(ResponseStatusException.class, () -> controller.receipt(7L, sodiq));

        assertEquals(404, thrown.getStatusCode().value());
    }

    @Test
    void aZakatPaymentShowsAsZakatOnTheReceipt() {
        User ali = donor(1L, "Ali", "ali@gmail.com");
        Mosque mosque = mock(Mosque.class);
        when(mosque.getName()).thenReturn("Central Mosque");
        Donation stored = Donation.zakat("SH-2", new BigDecimal("62500"), ali, mosque,
                "exp://example");
        stored.setStatus(Donation.Status.SUCCESS);
        when(donations.findById(8L)).thenReturn(Optional.of(stored));

        DonationController.Receipt receipt = controller.receipt(8L, ali);

        assertEquals("Zakat", receipt.campaign());
        assertEquals("Central Mosque", receipt.mosque());
        assertEquals(new BigDecimal("62500"), receipt.amount());
    }

    @Test
    void anUnpaidDonationHasNoReceipt() {
        User ali = donor(1L, "Ali", "ali@gmail.com");
        Donation stored = donation(ali, false, Donation.Status.PENDING);
        when(donations.findById(7L)).thenReturn(Optional.of(stored));

        ResponseStatusException thrown =
                assertThrows(ResponseStatusException.class, () -> controller.receipt(7L, ali));

        assertEquals(404, thrown.getStatusCode().value());
    }
}