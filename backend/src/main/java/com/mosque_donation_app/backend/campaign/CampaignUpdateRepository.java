package com.mosque_donation_app.backend.campaign;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CampaignUpdateRepository extends JpaRepository<CampaignUpdate, Long> {

    List<CampaignUpdate> findByCampaignOrderByCreatedAtDescIdDesc(Campaign campaign);
}