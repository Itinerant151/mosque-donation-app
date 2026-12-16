package com.mosque_donation_app.backend.payout;

import com.mosque_donation_app.backend.mosque.Mosque;
import java.math.BigDecimal;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface WithdrawalRepository extends JpaRepository<Withdrawal, Long> {
    List<Withdrawal> findByMosqueOrderByCreatedAtDesc(Mosque mosque);

    // Everything already taken out or on its way out: all withdrawals except the failed ones
    @Query("select coalesce(sum(w.amount), 0) from Withdrawal w where w.mosque = ?1 and w.status <> ?2")
    BigDecimal committed(Mosque mosque, Withdrawal.Status excluded);
}