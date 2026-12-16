package com.mosque_donation_app.backend.payout;

import com.mosque_donation_app.backend.mosque.Mosque;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface BankAccountRepository extends JpaRepository<BankAccount, Long> {
    Optional<BankAccount> findByMosque(Mosque mosque);
}