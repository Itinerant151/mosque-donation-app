package com.mosque_donation_app.backend.campaign;

import com.mosque_donation_app.backend.mosque.Mosque;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CampaignUpdateRepository extends JpaRepository<CampaignUpdate, Long> {

    List<CampaignUpdate> findByCampaignOrderByCreatedAtDescIdDesc(Campaign campaign);

    // The latest ten notes across all of one mosque's campaigns, for its public page
    List<CampaignUpdate> findTop10ByCampaign_MosqueOrderByCreatedAtDescIdDesc(Mosque mosque);
}