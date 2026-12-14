package com.mosque_donation_app.backend.campaign;

import com.mosque_donation_app.backend.mosque.MosqueStatus;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface CampaignRepository extends JpaRepository<Campaign, Long> {

    List<Campaign> findByMosque_Status(MosqueStatus status);
}