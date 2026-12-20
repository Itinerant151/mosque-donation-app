package com.mosque_donation_app.backend.campaign;

import com.mosque_donation_app.backend.donation.Donation;
import com.mosque_donation_app.backend.donation.DonationRepository;
import com.mosque_donation_app.backend.mosque.Mosque;
import com.mosque_donation_app.backend.mosque.MosqueRepository;
import com.mosque_donation_app.backend.mosque.MosqueStatus;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

// The public page of an approved mosque: who it is, its open campaigns, its history and its
// latest progress notes. It shows the name, city and country only. The street address and the
// phone numbers given at registration are for the general admin and are never sent here.
@CrossOrigin(origins = "http://localhost:8082")
@RestController
@RequestMapping("/api/mosques/{id}/public")
public class MosquePublicController {

    private static final int RECENT_UPDATES = 10;

    private final MosqueRepository mosques;
    private final CampaignRepository campaigns;
    private final CampaignUpdateRepository updates;
    private final DonationRepository donations;

    public MosquePublicController(MosqueRepository mosques, CampaignRepository campaigns,
                                  CampaignUpdateRepository updates, DonationRepository donations) {
        this.mosques = mosques;
        this.campaigns = campaigns;
        this.updates = updates;
        this.donations = donations;
    }

    // A campaign that has ended: status is COMPLETED (target reached) or CLOSED (by the mosque)
    record PastCampaign(Long id, String title, BigDecimal targetAmount, BigDecimal raised,
                        String status) {
    }

    record RecentUpdate(Long id, String campaign, String body, Instant date) {
    }

    // active uses the same shape as the campaign list, so the app can show the same cards
    record MosquePage(Long id, String name, String city, String country,
                      List<CampaignController.CampaignResponse> active, List<PastCampaign> past,
                      List<RecentUpdate> updates) {
    }

    @GetMapping
    public MosquePage page(@PathVariable Long id) {
        Mosque mosque = mosques.findById(id)
                .filter(m -> m.getStatus() == MosqueStatus.APPROVED)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));

        List<CampaignController.CampaignResponse> active = new ArrayList<>();
        List<PastCampaign> past = new ArrayList<>();
        for (Campaign campaign : campaigns.findByMosqueOrderByIdDesc(mosque)) {
            BigDecimal raised = donations.total(campaign, Donation.Status.SUCCESS);
            boolean reached = raised.compareTo(campaign.getTargetAmount()) >= 0;
            if (campaign.isOpen() && !reached) {
                BigDecimal offline = donations.offlineTotal(campaign, Donation.Status.SUCCESS);
                active.add(CampaignController.CampaignResponse.from(campaign, raised, offline));
            } else {
                past.add(new PastCampaign(campaign.getId(), campaign.getTitle(),
                        campaign.getTargetAmount(), raised, campaign.isOpen() ? "COMPLETED" : "CLOSED"));
            }
        }

        List<RecentUpdate> recent = updates
                .findTop10ByCampaign_MosqueOrderByCreatedAtDescIdDesc(mosque).stream()
                .map(u -> new RecentUpdate(u.getId(), u.getCampaign().getTitle(), u.getBody(),
                        u.getCreatedAt()))
                .toList();

        return new MosquePage(mosque.getId(), mosque.getName(), mosque.getCity(),
                mosque.getCountry(), active, past, recent);
    }
}