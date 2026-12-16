package com.mosque_donation_app.backend.campaign;

import com.mosque_donation_app.backend.mosque.Mosque;
import com.mosque_donation_app.backend.mosque.MosqueStatus;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CampaignRepository extends JpaRepository<Campaign, Long> {

    List<Campaign> findByMosque_Status(MosqueStatus status);

    List<Campaign> findByMosqueOrderByIdDesc(Mosque mosque);
}