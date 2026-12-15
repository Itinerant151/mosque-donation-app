package com.mosque_donation_app.backend.donation;

import com.mosque_donation_app.backend.campaign.Campaign;
import java.math.BigDecimal;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface DonationRepository extends JpaRepository<Donation, Long> {
    Optional<Donation> findByReference(String reference);

    @Query("select coalesce(sum(d.amount), 0) from Donation d where d.campaign = ?1 and d.status = ?2")
    BigDecimal total(Campaign campaign, Donation.Status status);
}