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

    // Every donation to any campaign of one mosque, newest first; the controller picks which to show
    List<Donation> findByCampaign_MosqueOrderByCreatedAtDesc(Mosque mosque);

    @Query("select coalesce(sum(d.amount), 0) from Donation d where d.campaign = ?1 and d.status = ?2")
    BigDecimal total(Campaign campaign, Donation.Status status);

    // The part of the total that the mosque recorded itself
    @Query("select coalesce(sum(d.amount), 0) from Donation d "
            + "where d.campaign = ?1 and d.status = ?2 and d.offline = true")
    BigDecimal offlineTotal(Campaign campaign, Donation.Status status);

    // Money that really arrived through Paystack for one mosque: this is what can be withdrawn
    @Query("select coalesce(sum(d.amount), 0) from Donation d "
            + "where d.campaign.mosque = ?1 and d.status = ?2 and d.offline = false")
    BigDecimal onlineTotal(Mosque mosque, Donation.Status status);
}