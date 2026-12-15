package com.mosque_donation_app.backend.campaign;

import com.mosque_donation_app.backend.donation.Donation;
import com.mosque_donation_app.backend.donation.DonationRepository;
import com.mosque_donation_app.backend.mosque.Mosque;
import com.mosque_donation_app.backend.mosque.MosqueRepository;
import com.mosque_donation_app.backend.mosque.MosqueStatus;
import com.mosque_donation_app.backend.user.User;
import java.math.BigDecimal;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@CrossOrigin(origins = "http://localhost:8082")
@RestController
@RequestMapping("/api/campaigns")
public class CampaignController {

    private final CampaignRepository campaigns;
    private final MosqueRepository mosques;
    private final DonationRepository donations;

    public CampaignController(CampaignRepository campaigns, MosqueRepository mosques,
                              DonationRepository donations) {
        this.campaigns = campaigns;
        this.mosques = mosques;
        this.donations = donations;
    }

    record NewCampaign(String title, String description, BigDecimal targetAmount) {
    }

    // Only what donors should see, never the representative's account
    record CampaignResponse(Long id, String title, String description, BigDecimal targetAmount,
                            BigDecimal raised, String mosqueName, String city, String country) {
        static CampaignResponse from(Campaign c, BigDecimal raised) {
            Mosque m = c.getMosque();
            return new CampaignResponse(c.getId(), c.getTitle(), c.getDescription(),
                    c.getTargetAmount(), raised, m.getName(), m.getCity(), m.getCountry());
        }
    }

    @GetMapping
    public List<CampaignResponse> list() {
        return campaigns.findByMosque_Status(MosqueStatus.APPROVED).stream()
                .map(c -> CampaignResponse.from(c, donations.total(c, Donation.Status.SUCCESS)))
                .toList();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public CampaignResponse create(@RequestBody NewCampaign request,
                                   @AuthenticationPrincipal User user) {
        if (request.title() == null || request.title().isBlank() || request.title().length() > 100
                || request.description() == null || request.description().isBlank()
                || request.description().length() > 255
                || request.targetAmount() == null || request.targetAmount().signum() <= 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        }
        // The mosque comes from who is logged in, so nobody can post for another mosque
        Mosque mosque = mosques.findFirstByRepresentativeAndStatus(user, MosqueStatus.APPROVED)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN));
        Campaign saved = campaigns.save(new Campaign(
                request.title(), request.description(), request.targetAmount(), mosque));
        return CampaignResponse.from(saved, BigDecimal.ZERO);
    }
}