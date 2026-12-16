package com.mosque_donation_app.backend.donation;

import com.mosque_donation_app.backend.campaign.Campaign;
import com.mosque_donation_app.backend.mosque.Mosque;
import com.mosque_donation_app.backend.user.User;
import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface DonationRepository extends JpaRepository<Donation, Long> {
    Optional<Donation> findByReference(String reference);

    List<Donation> findByDonorAndStatusOrderByCreatedAtDesc(User donor, Donation.Status status);

    // Every donation to any campaign of one mosque, newest first
    List<Donation> findByCampaign_MosqueAndStatusOrderByCreatedAtDesc(
            Mosque mosque, Donation.Status status);

    @Query("select coalesce(sum(d.amount), 0) from Donation d where d.campaign = ?1 and d.status = ?2")
    BigDecimal total(Campaign campaign, Donation.Status status);
}