package com.mosque_donation_app.backend.donation;

import com.mosque_donation_app.backend.campaign.Campaign;
import com.mosque_donation_app.backend.campaign.CampaignRepository;
import com.mosque_donation_app.backend.email.EmailService;
import com.mosque_donation_app.backend.mosque.Mosque;
import com.mosque_donation_app.backend.mosque.MosqueAccess;
import com.mosque_donation_app.backend.mosque.MosqueStatus;
import com.mosque_donation_app.backend.payout.BankAccount;
import com.mosque_donation_app.backend.payout.BankAccountRepository;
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
    private final MosqueAccess access;
    private final PaystackClient paystack;
    private final EmailService email;
    private final BankAccountRepository accounts;

    public DonationController(DonationRepository donations, CampaignRepository campaigns,
                              MosqueAccess access, PaystackClient paystack,
                              EmailService email, BankAccountRepository accounts) {
        this.donations = donations;
        this.campaigns = campaigns;
        this.access = access;
        this.paystack = paystack;
        this.email = email;
        this.accounts = accounts;
    }

    // anonymous is optional: leaving it out means the donor's name is shown
    record NewDonation(Long campaignId, BigDecimal amount, String returnUrl, Boolean anonymous) {
    }

    // Money a mosque received in person
    record NewOfflineDonation(Long campaignId, BigDecimal amount, String donorName, String note) {
    }

    record VoidRequest(String reason) {
    }

    record StartedDonation(String reference, String paymentUrl) {
    }

    record DonationStatus(String status) {
    }

    // For Zakat the campaign shows as "Zakat"
    record HistoryItem(Long id, String campaign, String mosque, BigDecimal amount, Instant date,
                       boolean anonymous) {
    }

    // A donor's own proof of a gift. It shows the donor's real name even when the gift was
    // anonymous, because only that donor can ask for it; the mosque still sees "Anonymous".
    record Receipt(String reference, String donorName, String donorEmail, BigDecimal amount,
                   Instant date, String campaign, String mosque, boolean anonymous,
                   String paidToBank, String paidToName, String paidToNumber) {
    }

    // What a mosque sees about a gift: never the donor's email
    record ReceivedItem(Long id, String campaign, String donor, BigDecimal amount, Instant date,
                        boolean offline, boolean voided, String note, String voidReason) {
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

        String subaccount = subaccountOf(campaign.getMosque());
        boolean anonymous = Boolean.TRUE.equals(request.anonymous());
        String reference = "SH-" + UUID.randomUUID();
        donations.save(new Donation(reference, amount, user, campaign, request.returnUrl(),
                anonymous));

        // Uses the same address the app used to reach the backend
        String callbackUrl = ServletUriComponentsBuilder.fromCurrentContextPath()
                .path("/api/donations/callback")
                .toUriString();

        String paymentUrl = paystack.initialize(
                user.getEmail(), toKobo(amount), reference, callbackUrl, subaccount);
        return new StartedDonation(reference, paymentUrl);
    }

    // A mosque records money it received in person, on one of its own open campaigns
    @PostMapping("/offline")
    @ResponseStatus(HttpStatus.CREATED)
    public ReceivedItem recordOffline(@RequestBody NewOfflineDonation request,
                                      @AuthenticationPrincipal User user) {
        Mosque mosque = access.approvedMosque(user);
        BigDecimal amount = request.amount();
        String donorName = clean(request.donorName());
        String note = clean(request.note());
        if (request.campaignId() == null || amount == null || amount.scale() > 2
                || amount.signum() <= 0
                || amount.compareTo(BigDecimal.valueOf(10_000_000)) > 0
                || (donorName != null && donorName.length() > 100)
                || (note != null && note.length() > 255)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        }
        // The mosque comes from who is logged in, so nobody can record for another mosque
        Campaign campaign = campaigns.findById(request.campaignId())
                .filter(c -> c.getMosque() != null && c.getMosque().getId().equals(mosque.getId()))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        if (!campaign.isOpen()
                || donations.total(campaign, Donation.Status.SUCCESS)
                .compareTo(campaign.getTargetAmount()) >= 0) {
            throw new ResponseStatusException(HttpStatus.CONFLICT);
        }
        Donation saved = donations.save(Donation.offline(
                "OFF-" + UUID.randomUUID(), amount, campaign, donorName, note));
        return toReceived(saved);
    }

    // Offline entries are never deleted: a mistake is voided, with a reason that stays visible
    @PostMapping("/{id}/void")
    public ReceivedItem voidOffline(@PathVariable Long id, @RequestBody VoidRequest request,
                                    @AuthenticationPrincipal User user) {
        Mosque mosque = access.approvedMosque(user);
        String reason = clean(request.reason());
        if (reason == null || reason.length() > 255) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        }
        Donation donation = donations.findById(id)
                .filter(d -> d.isOffline() && d.getStatus() == Donation.Status.SUCCESS
                        && d.getCampaign() != null && d.getCampaign().getMosque() != null
                        && d.getCampaign().getMosque().getId().equals(mosque.getId()))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        donation.markVoided(reason);
        donations.save(donation);
        return toReceived(donation);
    }

    // The donor's own successful donations, newest first
    @GetMapping("/mine")
    public List<HistoryItem> mine(@AuthenticationPrincipal User user) {
        return donations.findByDonorAndStatusOrderByCreatedAtDesc(user, Donation.Status.SUCCESS)
                .stream()
                .map(d -> new HistoryItem(d.getId(), title(d), mosqueName(d),
                        d.getAmount(), d.getCreatedAt(), d.isAnonymous()))
                .toList();
    }

    // The receipt of one of the donor's own successful donations; anyone else gets 404
    @GetMapping("/{id}/receipt")
    public Receipt receipt(@PathVariable Long id, @AuthenticationPrincipal User user) {
        Donation donation = donations.findById(id)
                .filter(d -> d.getStatus() == Donation.Status.SUCCESS
                        && d.getDonor() != null && d.getDonor().getId().equals(user.getId()))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        return new Receipt(donation.getReference(), user.getName(), user.getEmail(),
                donation.getAmount(), donation.getCreatedAt(), title(donation),
                mosqueName(donation), donation.isAnonymous(), donation.getPaidToBank(),
                donation.getPaidToName(), donation.getPaidToNumber());
    }

    // Gifts to the logged-in mosque, including its offline entries, voided ones and Zakat
    @GetMapping("/received")
    public List<ReceivedItem> received(@AuthenticationPrincipal User user) {
        Mosque mosque = access.approvedMosque(user);
        return donations.findAllForMosque(mosque)
                .stream()
                .filter(d -> d.getStatus() == Donation.Status.SUCCESS || d.isVoided())
                .map(DonationController::toReceived)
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
            recordPaidTo(donation);
            donations.save(donation);
            sendReceipt(donation);
        } else if ("failed".equals(result.status())) {
            donation.setStatus(Donation.Status.FAILED);
            donations.save(donation);
        }
    }

    // Copies the mosque's account details onto the donation, for its receipt
    private void recordPaidTo(Donation d) {
        accounts.findByMosque(d.owner()).ifPresent(account -> d.setPaidTo(
                account.getBankName(), account.getAccountName(), account.maskedNumber()));
    }

    private void sendReceipt(Donation d) {
        User donor = d.getDonor();
        if (donor != null) {
            email.sendReceipt(donor.getEmail(), donor.getName(), d.getAmount(), title(d),
                    mosqueName(d), d.getReference(), d.getCreatedAt());
        }
    }

    // Online money needs a confirmed account to go to (423 when there is none)
    private String subaccountOf(Mosque mosque) {
        return accounts.findByMosque(mosque)
                .filter(BankAccount::isVerified)
                .map(BankAccount::getSubaccountCode)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.LOCKED));
    }

    private static ReceivedItem toReceived(Donation d) {
        String donor;
        if (d.isOffline()) {
            donor = d.getDonorName() != null ? d.getDonorName() : "Not recorded";
        } else {
            donor = d.isAnonymous() || d.getDonor() == null ? "Anonymous" : d.getDonor().getName();
        }
        return new ReceivedItem(d.getId(), title(d), donor, d.getAmount(),
                d.getCreatedAt(), d.isOffline(), d.isVoided(), d.getNote(), d.getVoidReason());
    }

    // Zakat belongs to no campaign, so it is shown under the name "Zakat"
    private static String title(Donation d) {
        return d.isZakat() ? "Zakat" : d.getCampaign().getTitle();
    }

    private static String mosqueName(Donation d) {
        Mosque mosque = d.owner();
        return mosque != null ? mosque.getName() : "";
    }

    // Trims the text; empty text becomes null
    private static String clean(String text) {
        return text == null || text.isBlank() ? null : text.trim();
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