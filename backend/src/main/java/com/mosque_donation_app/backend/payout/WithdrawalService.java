package com.mosque_donation_app.backend.payout;

import com.mosque_donation_app.backend.donation.Donation;
import com.mosque_donation_app.backend.donation.DonationRepository;
import com.mosque_donation_app.backend.mosque.Mosque;
import com.mosque_donation_app.backend.mosque.MosqueRepository;
import java.math.BigDecimal;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class WithdrawalService {

    private final MosqueRepository mosques;
    private final DonationRepository donations;
    private final WithdrawalRepository withdrawals;

    public WithdrawalService(MosqueRepository mosques, DonationRepository donations,
                             WithdrawalRepository withdrawals) {
        this.mosques = mosques;
        this.donations = donations;
        this.withdrawals = withdrawals;
    }

    // Everything donated to the mosque through Paystack
    public BigDecimal earned(Mosque mosque) {
        return donations.onlineTotal(mosque, Donation.Status.SUCCESS);
    }

    // What the mosque may still withdraw: earned, minus withdrawals that are done or in progress
    public BigDecimal available(Mosque mosque) {
        return earned(mosque).subtract(withdrawals.committed(mosque, Withdrawal.Status.FAILED));
    }

    // Checks the balance and records the withdrawal as one safe step. The lock makes a second
    // request for the same mosque wait, so the balance can never be spent twice.
    @Transactional
    public Withdrawal reserve(Mosque mosque, BankAccount account, BigDecimal amount) {
        mosques.lockById(mosque.getId());
        if (available(mosque).compareTo(amount) < 0) {
            throw new ResponseStatusException(HttpStatus.CONFLICT);
        }
        return withdrawals.save(new Withdrawal("wd_" + UUID.randomUUID(), amount, mosque,
                account.getBankName(), account.getAccountName(), account.maskedNumber()));
    }
}