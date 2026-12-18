package com.mosque_donation_app.backend.payout;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.mosque_donation_app.backend.donation.PaystackClient;
import com.mosque_donation_app.backend.mosque.Mosque;
import com.mosque_donation_app.backend.mosque.MosqueRepository;
import com.mosque_donation_app.backend.mosque.MosqueStatus;
import com.mosque_donation_app.backend.user.Role;
import com.mosque_donation_app.backend.user.User;
import java.math.BigDecimal;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.function.Executable;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.server.ResponseStatusException;

class PayoutControllerTest {

    private final PaystackClient paystack = mock(PaystackClient.class);
    private final MosqueRepository mosques = mock(MosqueRepository.class);
    private final BankAccountRepository accounts = mock(BankAccountRepository.class);
    private final WithdrawalRepository withdrawals = mock(WithdrawalRepository.class);
    private final WithdrawalService service = mock(WithdrawalService.class);
    private final PasswordEncoder encoder = new BCryptPasswordEncoder();
    private final PayoutController controller = new PayoutController(
            paystack, mosques, accounts, withdrawals, service, encoder, "simulate");

    private final User rep = new User("Musa", "musa@gmail.com",
            encoder.encode("Secret123"), Role.MOSQUE_ADMIN);
    private final Mosque mosque = new Mosque("Central Mosque", "1 Road", "Lagos", "Nigeria",
            rep, "Imam", "+2348011111111", "Ali", "+2348022222222");

    private BankAccount savedAccount() {
        mosque.setStatus(MosqueStatus.APPROVED);
        when(mosques.findFirstByRepresentativeAndStatus(rep, MosqueStatus.APPROVED))
                .thenReturn(Optional.of(mosque));
        BankAccount account = new BankAccount(mosque);
        account.set("Zenith Bank", "057", "1000000001", "CENTRAL MOSQUE", "RCP_1");
        when(accounts.findByMosque(mosque)).thenReturn(Optional.of(account));
        return account;
    }

    private static int statusOf(Executable call) {
        return assertThrows(ResponseStatusException.class, call).getStatusCode().value();
    }

    @Test
    void cannotWithdrawUntilTheAdminHasConfirmedTheAccount() {
        savedAccount();

        int status = statusOf(() -> controller.withdraw(
                new PayoutController.WithdrawRequest(BigDecimal.valueOf(500), "Secret123"), rep));

        assertEquals(423, status);
        verify(service, never()).reserve(any(), any(), any());
    }

    @Test
    void aConfirmedAccountCannotBeChangedByTheMosque() {
        BankAccount account = savedAccount();
        account.verify();

        int status = statusOf(() -> controller.saveAccount(
                new PayoutController.NewAccount("2000000002", "058", "Secret123"), rep));

        assertEquals(423, status);
        verify(accounts, never()).save(any());
    }
}