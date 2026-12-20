package com.mosque_donation_app.backend.campaign;

import com.mosque_donation_app.backend.mosque.Mosque;
import com.mosque_donation_app.backend.mosque.MosqueRepository;
import com.mosque_donation_app.backend.mosque.MosqueStatus;
import com.mosque_donation_app.backend.user.Role;
import com.mosque_donation_app.backend.user.User;
import java.time.Instant;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

// Progress notes on a campaign. Anyone can read them (like the campaign list); only the
// mosque that owns the campaign can post one.
@CrossOrigin(origins = "http://localhost:8082")
@RestController
@RequestMapping("/api/campaigns/{campaignId}/updates")
public class CampaignUpdateController {

    private static final int MAX_LENGTH = 1000;

    private final CampaignRepository campaigns;
    private final CampaignUpdateRepository updates;
    private final MosqueRepository mosques;

    public CampaignUpdateController(CampaignRepository campaigns, CampaignUpdateRepository updates,
                                    MosqueRepository mosques) {
        this.campaigns = campaigns;
        this.updates = updates;
        this.mosques = mosques;
    }

    record UpdateRequest(String body) {
    }

    record UpdateItem(Long id, String body, Instant date) {
    }

    // Newest first. Updates stay visible after a campaign is completed or closed.
    @GetMapping
    public List<UpdateItem> list(@PathVariable Long campaignId) {
        Campaign campaign = campaigns.findById(campaignId)
                .filter(c -> c.getMosque().getStatus() == MosqueStatus.APPROVED)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        return updates.findByCampaignOrderByCreatedAtDescIdDesc(campaign).stream()
                .map(CampaignUpdateController::toItem)
                .toList();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public UpdateItem post(@PathVariable Long campaignId, @RequestBody UpdateRequest request,
                           @AuthenticationPrincipal User user) {
        if (user == null || user.getRole() != Role.MOSQUE_ADMIN) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        }
        Mosque mosque = mosques.findFirstByRepresentativeAndStatus(user, MosqueStatus.APPROVED)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN));
        Campaign campaign = campaigns.findById(campaignId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        // Another mosque's campaign looks like it does not exist
        if (!campaign.getMosque().getId().equals(mosque.getId())) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        }
        String body = request.body() == null ? "" : request.body().trim();
        if (body.isEmpty() || body.length() > MAX_LENGTH) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        }
        return toItem(updates.save(new CampaignUpdate(campaign, body)));
    }

    private static UpdateItem toItem(CampaignUpdate update) {
        return new UpdateItem(update.getId(), update.getBody(), update.getCreatedAt());
    }
}