package com.mosque_donation_app.backend.donation;

import com.mosque_donation_app.backend.campaign.Campaign;
import com.mosque_donation_app.backend.campaign.CampaignRepository;
import com.mosque_donation_app.backend.mosque.MosqueStatus;
import com.mosque_donation_app.backend.user.User;
import java.math.BigDecimal;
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
    private final PaystackClient paystack;

    public DonationController(DonationRepository donations, CampaignRepository campaigns,
                              PaystackClient paystack) {
        this.donations = donations;
        this.campaigns = campaigns;
        this.paystack = paystack;
    }

    record NewDonation(Long campaignId, BigDecimal amount, String returnUrl) {
    }

    record StartedDonation(String reference, String paymentUrl) {
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public StartedDonation start(@RequestBody NewDonation request,
                                 @AuthenticationPrincipal User user) {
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

        String reference = "SH-" + UUID.randomUUID();
        donations.save(new Donation(reference, amount, user, campaign, request.returnUrl()));

        // Uses the same address the app used to reach the backend
        String callbackUrl = ServletUriComponentsBuilder.fromCurrentContextPath()
                .path("/api/donations/callback")
                .toUriString();

        String paymentUrl = paystack.initialize(
                user.getEmail(), toKobo(amount), reference, callbackUrl);
        return new StartedDonation(reference, paymentUrl);
    }

    // Paystack sends the donor's browser here after payment
    @GetMapping(value = "/callback", produces = "text/html;charset=UTF-8")
    public String callback(@RequestParam String reference) {
        Donation donation = donations.findByReference(reference)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));

        if (donation.getStatus() == Donation.Status.PENDING) {
            PaystackClient.VerifyData result = paystack.verify(reference);
            if ("success".equals(result.status()) && "NGN".equals(result.currency())
                    && result.amount() == toKobo(donation.getAmount())) {
                donation.setStatus(Donation.Status.SUCCESS);
                donations.save(donation);
            } else if ("failed".equals(result.status())) {
                donation.setStatus(Donation.Status.FAILED);
                donations.save(donation);
            }
        }

        boolean success = donation.getStatus() == Donation.Status.SUCCESS;
        String message = success
                ? "JazakAllahu Khayran. Your donation has been received."
                : "Your payment has not been confirmed.";
        if (donation.getReturnUrl() == null) {
            return "<p>" + message + "</p>";
        }
        String link = HtmlUtils.htmlEscape(
                donation.getReturnUrl() + "?status=" + (success ? "success" : "pending"));
        return "<!DOCTYPE html><meta name=\"viewport\" content=\"width=device-width\">"
                + "<p>" + message + "</p>"
                + "<a id=\"back\" href=\"" + link + "\">Return to SadaqahHub</a>"
                + "<script>location.href = document.getElementById('back').href;</script>";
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