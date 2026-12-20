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

    // Only what donors should see, never the representative's account.
    // offline is the part of raised that the mosque recorded itself (cash received in person).
    record CampaignResponse(Long id, String title, String description, BigDecimal targetAmount,
                            BigDecimal raised, BigDecimal offline, String mosqueName, String city,
                            String country, Long mosqueId) {
        static CampaignResponse from(Campaign c, BigDecimal raised, BigDecimal offline) {
            Mosque m = c.getMosque();
            return new CampaignResponse(c.getId(), c.getTitle(), c.getDescription(),
                    c.getTargetAmount(), raised, offline, m.getName(), m.getCity(), m.getCountry(),
                    m.getId());
        }
    }

    // What a mosque sees about its own campaigns, including finished ones
    record MyCampaign(Long id, String title, BigDecimal targetAmount, BigDecimal raised,
                      BigDecimal offline, String status) {
    }

    // Donors only see campaigns that are open and have not reached their target
    @GetMapping
    public List<CampaignResponse> list() {
        return campaigns.findByMosque_Status(MosqueStatus.APPROVED).stream()
                .filter(Campaign::isOpen)
                .map(c -> CampaignResponse.from(c, raised(c), offline(c)))
                .filter(c -> c.raised().compareTo(c.targetAmount()) < 0)
                .toList();
    }

    @GetMapping("/mine")
    public List<MyCampaign> mine(@AuthenticationPrincipal User user) {
        Mosque mosque = approvedMosque(user);
        return campaigns.findByMosqueOrderByIdDesc(mosque).stream()
                .map(c -> {
                    BigDecimal raised = raised(c);
                    return new MyCampaign(c.getId(), c.getTitle(), c.getTargetAmount(), raised,
                            offline(c), statusOf(c, raised));
                })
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
        Mosque mosque = approvedMosque(user);
        Campaign saved = campaigns.save(new Campaign(
                request.title(), request.description(), request.targetAmount(), mosque));
        return CampaignResponse.from(saved, BigDecimal.ZERO, BigDecimal.ZERO);
    }

    // A mosque can close its own campaign early, for example after offline payments
    @PostMapping("/{id}/close")
    public void close(@PathVariable Long id, @AuthenticationPrincipal User user) {
        Mosque mosque = approvedMosque(user);
        Campaign campaign = campaigns.findById(id)
                .filter(c -> c.getMosque() != null && c.getMosque().getId().equals(mosque.getId()))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        campaign.setOpen(false);
        campaigns.save(campaign);
    }

    private Mosque approvedMosque(User user) {
        return mosques.findFirstByRepresentativeAndStatus(user, MosqueStatus.APPROVED)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN));
    }

    private BigDecimal raised(Campaign campaign) {
        return donations.total(campaign, Donation.Status.SUCCESS);
    }

    private BigDecimal offline(Campaign campaign) {
        return donations.offlineTotal(campaign, Donation.Status.SUCCESS);
    }

    private static String statusOf(Campaign campaign, BigDecimal raised) {
        if (!campaign.isOpen()) {
            return "CLOSED";
        }
        return raised.compareTo(campaign.getTargetAmount()) >= 0 ? "COMPLETED" : "ACTIVE";
    }
}