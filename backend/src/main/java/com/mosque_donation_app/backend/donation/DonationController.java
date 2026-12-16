package com.mosque_donation_app.backend.donation;

import com.mosque_donation_app.backend.campaign.Campaign;
import com.mosque_donation_app.backend.campaign.CampaignRepository;
import com.mosque_donation_app.backend.mosque.Mosque;
import com.mosque_donation_app.backend.mosque.MosqueRepository;
import com.mosque_donation_app.backend.mosque.MosqueStatus;
import com.mosque_donation_app.backend.user.Role;
import com.mosque_donation_app.backend.user.User;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;
import org.springframework.web.util.HtmlUtils;

@CrossOrigin(origins = "http://localhost:8082")
@RestController
@RequestMapping("/api/donations")
public class DonationController {

    private final DonationRepository donations;
    private final CampaignRepository campaigns;
    private final MosqueRepository mosques;
    private final PaystackClient paystack;

    public DonationController(DonationRepository donations, CampaignRepository campaigns,
                              MosqueRepository mosques, PaystackClient paystack) {
        this.donations = donations;
        this.campaigns = campaigns;
        this.mosques = mosques;
        this.paystack = paystack;
    }

    // anonymous is optional: leaving it out means the donor's name is shown
    record NewDonation(Long campaignId, BigDecimal amount, String returnUrl, Boolean anonymous) {
    }

    record StartedDonation(String reference, String paymentUrl) {
    }

    record DonationStatus(String status) {
    }

    record HistoryItem(Long id, String campaign, String mosque, BigDecimal amount, Instant date,
                       boolean anonymous) {
    }

    // What a mosque sees about a gift: never the donor's email
    record ReceivedItem(Long id, String campaign, String donor, BigDecimal amount, Instant date) {
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public StartedDonation start(@RequestBody NewDonation request,
                                 @AuthenticationPrincipal User user) {
        // Only donors give; mosques and admins receive or manage
        if (user.getRole() != Role.DONOR) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        }
        BigDecimal amount = request.amount();
        if (request.campaignId() == null || amount == null || amount.scale() > 2
                || amount.compareTo(BigDecimal.valueOf(100)) < 0
                || amount.compareTo(BigDecimal.valueOf(10_000_000)) > 0
                || !isAppAddress(request.returnUrl())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        }
        Campaign campaign = campaigns.findById(request.campaignId())
                .filter(c -> c.isOpen() && c.getMosque() != null
                        && c.getMosque().getStatus() == MosqueStatus.APPROVED)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));

        // A campaign that has reached its target no longer takes donations
        BigDecimal raised = donations.total(campaign, Donation.Status.SUCCESS);
        if (raised.compareTo(campaign.getTargetAmount()) >= 0) {
            throw new ResponseStatusException(HttpStatus.CONFLICT);
        }

        boolean anonymous = Boolean.TRUE.equals(request.anonymous());
        String reference = "SH-" + UUID.randomUUID();
        donations.save(new Donation(reference, amount, user, campaign, request.returnUrl(),
                anonymous));

        // Uses the same address the app used to reach the backend
        String callbackUrl = ServletUriComponentsBuilder.fromCurrentContextPath()
                .path("/api/donations/callback")
                .toUriString();

        String paymentUrl = paystack.initialize(
                user.getEmail(), toKobo(amount), reference, callbackUrl);
        return new StartedDonation(reference, paymentUrl);
    }

    // The donor's own successful donations, newest first
    @GetMapping("/mine")
    public List<HistoryItem> mine(@AuthenticationPrincipal User user) {
        return donations.findByDonorAndStatusOrderByCreatedAtDesc(user, Donation.Status.SUCCESS)
                .stream()
                .map(d -> new HistoryItem(d.getId(), d.getCampaign().getTitle(),
                        d.getCampaign().getMosque() != null
                                ? d.getCampaign().getMosque().getName() : "",
                        d.getAmount(), d.getCreatedAt(), d.isAnonymous()))
                .toList();
    }

    // Gifts to the logged-in mosque's own campaigns; anonymous donors stay anonymous
    @GetMapping("/received")
    public List<ReceivedItem> received(@AuthenticationPrincipal User user) {
        if (user.getRole() != Role.MOSQUE_ADMIN) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        }
        Mosque mosque = mosques.findFirstByRepresentativeAndStatus(user, MosqueStatus.APPROVED)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN));
        return donations.findByCampaign_MosqueAndStatusOrderByCreatedAtDesc(
                        mosque, Donation.Status.SUCCESS)
                .stream()
                .map(d -> new ReceivedItem(d.getId(), d.getCampaign().getTitle(),
                        d.isAnonymous() || d.getDonor() == null
                                ? "Anonymous" : d.getDonor().getName(),
                        d.getAmount(), d.getCreatedAt()))
                .toList();
    }

    // The app asks this while the donor is paying; only the donor who made it can see it
    @GetMapping("/{reference}/status")
    public DonationStatus status(@PathVariable String reference,
                                 @AuthenticationPrincipal User user) {
        Donation donation = donations.findByReference(reference)
                .filter(d -> d.getDonor() != null && d.getDonor().getId().equals(user.getId()))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        try {
            confirm(donation);
        } catch (RuntimeException e) {
            // Paystack has nothing to report yet: the donation stays pending
        }
        return new DonationStatus(donation.getStatus().name());
    }

    // Paystack sends the donor's browser here after payment
    @GetMapping(value = "/callback", produces = "text/html;charset=UTF-8")
    public String callback(@RequestParam String reference) {
        Donation donation = donations.findByReference(reference)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        confirm(donation);

        boolean success = donation.getStatus() == Donation.Status.SUCCESS;
        String message = success
                ? "JazakAllahu Khayran. Your donation has been received."
                : "Your payment has not been confirmed.";
        String page = "<!DOCTYPE html><html><head><meta charset=\"UTF-8\">"
                + "<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">"
                + "<style>body{background:#0E0E0E;color:#E8D5A8;font-family:sans-serif;"
                + "text-align:center;padding:48px 20px;line-height:1.6}"
                + "h2{color:#F2D27E;font-family:serif}"
                + "a{display:inline-block;margin-top:20px;background:#F2D27E;color:#111;"
                + "padding:12px 24px;border-radius:8px;font-weight:bold;text-decoration:none}"
                + "</style></head><body><h2>" + message + "</h2>"
                + "<p>Close this page to return to SadaqahHub.</p>";
        if (donation.getReturnUrl() != null) {
            page += "<a href=\"" + HtmlUtils.htmlEscape(donation.getReturnUrl()
                    + "?status=" + (success ? "success" : "pending"))
                    + "\">Return to SadaqahHub</a>";
        }
        return page + "</body></html>";
    }

    // Asks Paystack what happened and updates a pending donation
    private void confirm(Donation donation) {
        if (donation.getStatus() != Donation.Status.PENDING) {
            return;
        }
        PaystackClient.VerifyData result = paystack.verify(donation.getReference());
        if ("success".equals(result.status()) && "NGN".equals(result.currency())
                && result.amount() == toKobo(donation.getAmount())) {
            donation.setStatus(Donation.Status.SUCCESS);
            donations.save(donation);
        } else if ("failed".equals(result.status())) {
            donation.setStatus(Donation.Status.FAILED);
            donations.save(donation);
        }
    }

    // Only ever send donors back to our own app
    private static boolean isAppAddress(String url) {
        return url != null && url.length() <= 255 && !url.contains("?")
                && (url.startsWith("exp://") || url.startsWith("sadaqahhub://")
                || url.startsWith("http://localhost:8082/"));
    }

    private static long toKobo(BigDecimal naira) {
        return naira.movePointRight(2).longValueExact();
    }
}