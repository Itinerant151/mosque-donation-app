package com.mosque_donation_app.backend.zakat;

import com.mosque_donation_app.backend.donation.Donation;
import com.mosque_donation_app.backend.donation.DonationRepository;
import com.mosque_donation_app.backend.donation.PaystackClient;
import com.mosque_donation_app.backend.email.EmailService;
import com.mosque_donation_app.backend.mosque.Mosque;
import com.mosque_donation_app.backend.mosque.MosqueAccess;
import com.mosque_donation_app.backend.mosque.MosqueRepository;
import com.mosque_donation_app.backend.mosque.MosqueStatus;
import com.mosque_donation_app.backend.payout.BankAccount;
import com.mosque_donation_app.backend.payout.BankAccountRepository;
import com.mosque_donation_app.backend.user.Role;
import com.mosque_donation_app.backend.user.User;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.Comparator;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;

// Zakat is given in three steps: the donor sends a request to a mosque together with the result
// of the Zakat calculator, a mosque account approves or declines it, and an approved request
// can then be paid through Paystack. The payment itself is an ordinary Donation marked as Zakat.
@CrossOrigin(origins = "http://localhost:8082")
@RestController
@RequestMapping("/api/zakat")
public class ZakatController {

    private static final BigDecimal MINIMUM = BigDecimal.valueOf(100);
    private static final BigDecimal MAXIMUM = BigDecimal.valueOf(10_000_000);
    private static final BigDecimal MAX_WEALTH = BigDecimal.valueOf(1_000_000_000_000L);
    private static final BigDecimal RATE = new BigDecimal("0.025");
    private static final long MAX_PENDING = 5;

    private final ZakatRequestRepository requests;
    private final MosqueRepository mosques;
    private final MosqueAccess access;
    private final DonationRepository donations;
    private final PaystackClient paystack;
    private final EmailService email;
    private final BankAccountRepository accounts;

    public ZakatController(ZakatRequestRepository requests, MosqueRepository mosques,
                           MosqueAccess access, DonationRepository donations,
                           PaystackClient paystack, EmailService email,
                           BankAccountRepository accounts) {
        this.requests = requests;
        this.mosques = mosques;
        this.access = access;
        this.donations = donations;
        this.paystack = paystack;
        this.email = email;
        this.accounts = accounts;
    }

    record NewRequest(Long mosqueId, BigDecimal wealth, BigDecimal nisab, BigDecimal zakatDue,
                      BigDecimal amount) {
    }

    record DeclineRequest(String reason) {
    }

    record PayRequest(String returnUrl) {
    }

    record MosqueItem(Long id, String name, String city, String country) {
    }

    // What the donor sees about their own request
    record MyRequest(Long id, String mosque, BigDecimal amount, BigDecimal zakatDue, String status,
                     Instant date, Instant decidedAt, String declineReason) {
    }

    // What a mosque sees: the calculator summary, never the donor's email
    record IncomingRequest(Long id, String donor, BigDecimal amount, BigDecimal wealth,
                           BigDecimal nisab, BigDecimal zakatDue, String status, Instant date,
                           Instant decidedAt, String decidedBy, String declineReason) {
    }

    record Started(String reference, String paymentUrl) {
    }

    // ---- donor side ----

    // The approved mosques a donor can send Zakat to
    @GetMapping("/mosques")
    public List<MosqueItem> mosqueList(@AuthenticationPrincipal User user) {
        requireDonor(user);
        return mosques.findByStatus(MosqueStatus.APPROVED).stream()
                .sorted(Comparator.comparing(m -> String.valueOf(m.getName()).toLowerCase()))
                .map(m -> new MosqueItem(m.getId(), m.getName(), m.getCity(), m.getCountry()))
                .toList();
    }

    @PostMapping("/requests")
    @ResponseStatus(HttpStatus.CREATED)
    public MyRequest create(@RequestBody NewRequest request, @AuthenticationPrincipal User user) {
        requireDonor(user);
        BigDecimal wealth = request.wealth();
        BigDecimal nisab = request.nisab();
        BigDecimal due = request.zakatDue();
        BigDecimal amount = request.amount();
        if (request.mosqueId() == null || wealth == null || nisab == null || due == null
                || amount == null
                || wealth.scale() > 2 || nisab.scale() > 2 || due.scale() > 2 || amount.scale() > 2
                || nisab.signum() <= 0 || due.signum() <= 0
                || wealth.compareTo(nisab) < 0 || wealth.compareTo(MAX_WEALTH) > 0
                // the calculator's answer is 2.5% of the wealth, give or take rounding
                || wealth.multiply(RATE).subtract(due).abs().compareTo(BigDecimal.ONE) > 0
                || amount.compareTo(MINIMUM) < 0 || amount.compareTo(MAXIMUM) > 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        }
        Mosque mosque = mosques.findById(request.mosqueId())
                .filter(m -> m.getStatus() == MosqueStatus.APPROVED)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        if (requests.countByDonorAndStatus(user, ZakatRequest.Status.PENDING) >= MAX_PENDING) {
            throw new ResponseStatusException(HttpStatus.CONFLICT);
        }
        ZakatRequest saved = requests.save(
                new ZakatRequest(user, mosque, wealth, nisab, due, amount));
        User representative = mosque.getRepresentative();
        if (representative != null) {
            email.sendZakatRequest(representative.getEmail(), representative.getName(),
                    user.getName(), amount);
        }
        return toMine(saved);
    }

    @GetMapping("/requests/mine")
    public List<MyRequest> mine(@AuthenticationPrincipal User user) {
        requireDonor(user);
        return requests.findByDonorOrderByCreatedAtDesc(user).stream()
                .map(ZakatController::toMine)
                .toList();
    }

    // A donor can take back a request that the mosque has not answered yet
    @PostMapping("/requests/{id}/cancel")
    public MyRequest cancel(@PathVariable Long id, @AuthenticationPrincipal User user) {
        requireDonor(user);
        ZakatRequest zakat = ownRequest(id, user);
        if (zakat.getStatus() != ZakatRequest.Status.PENDING) {
            throw new ResponseStatusException(HttpStatus.CONFLICT);
        }
        zakat.cancel();
        return toMine(requests.save(zakat));
    }

    // Starts the Paystack payment of an approved request
    @PostMapping("/requests/{id}/pay")
    @ResponseStatus(HttpStatus.CREATED)
    public Started pay(@PathVariable Long id, @RequestBody PayRequest body,
                       @AuthenticationPrincipal User user) {
        requireDonor(user);
        ZakatRequest zakat = ownRequest(id, user);
        if (body == null || !isAppAddress(body.returnUrl())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        }
        Donation earlier = zakat.getDonation();
        if (zakat.getStatus() != ZakatRequest.Status.APPROVED
                || (earlier != null && earlier.getStatus() == Donation.Status.SUCCESS)
                || zakat.getMosque().getStatus() != MosqueStatus.APPROVED) {
            throw new ResponseStatusException(HttpStatus.CONFLICT);
        }

        String subaccount = subaccountOf(zakat.getMosque());
        String reference = "SH-" + UUID.randomUUID();
        Donation donation = donations.save(Donation.zakat(
                reference, zakat.getAmount(), user, zakat.getMosque(), body.returnUrl()));
        zakat.setDonation(donation);
        requests.save(zakat);

        // Uses the same address the app used to reach the backend; the existing donation
        // callback confirms the payment
        String callbackUrl = ServletUriComponentsBuilder.fromCurrentContextPath()
                .path("/api/donations/callback")
                .toUriString();
        try {
            String paymentUrl = paystack.initialize(
                    user.getEmail(), toKobo(zakat.getAmount()), reference, callbackUrl, subaccount);
            return new Started(reference, paymentUrl);
        } catch (RuntimeException e) {
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY);
        }
    }

    // ---- mosque side ----

    @GetMapping("/requests/incoming")
    public List<IncomingRequest> incoming(@AuthenticationPrincipal User user) {
        Mosque mosque = access.approvedMosque(user);
        return requests.findByMosqueOrderByCreatedAtDesc(mosque).stream()
                .map(ZakatController::toIncoming)
                .toList();
    }

    @PostMapping("/requests/{id}/approve")
    public IncomingRequest approve(@PathVariable Long id, @AuthenticationPrincipal User user) {
        Mosque mosque = access.approvedMosque(user);
        ZakatRequest zakat = mosqueRequest(id, mosque);
        if (zakat.getStatus() != ZakatRequest.Status.PENDING) {
            throw new ResponseStatusException(HttpStatus.CONFLICT);
        }
        zakat.approve(user);
        ZakatRequest saved = requests.save(zakat);
        email.sendZakatApproved(saved.getDonor().getEmail(), saved.getDonor().getName(),
                mosque.getName(), saved.getAmount());
        return toIncoming(saved);
    }

    @PostMapping("/requests/{id}/decline")
    public IncomingRequest decline(@PathVariable Long id, @RequestBody DeclineRequest body,
                                   @AuthenticationPrincipal User user) {
        Mosque mosque = access.approvedMosque(user);
        String reason = body == null || body.reason() == null || body.reason().isBlank()
                ? null : body.reason().trim();
        if (reason == null || reason.length() > 255) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        }
        ZakatRequest zakat = mosqueRequest(id, mosque);
        if (zakat.getStatus() != ZakatRequest.Status.PENDING) {
            throw new ResponseStatusException(HttpStatus.CONFLICT);
        }
        zakat.decline(user, reason);
        ZakatRequest saved = requests.save(zakat);
        email.sendZakatDeclined(saved.getDonor().getEmail(), saved.getDonor().getName(),
                mosque.getName(), saved.getAmount(), reason);
        return toIncoming(saved);
    }

    // ---- helpers ----

    // Online money needs a confirmed account to go to (423 when there is none)
    private String subaccountOf(Mosque mosque) {
        return accounts.findByMosque(mosque)
                .filter(BankAccount::isVerified)
                .map(BankAccount::getSubaccountCode)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.LOCKED));
    }

    private static void requireDonor(User user) {
        if (user.getRole() != Role.DONOR) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        }
    }

    // A donor's own request; anyone else's is 404
    private ZakatRequest ownRequest(Long id, User user) {
        return requests.findById(id)
                .filter(r -> r.getDonor().getId().equals(user.getId()))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
    }

    // A request sent to the logged-in mosque; another mosque's is 404
    private ZakatRequest mosqueRequest(Long id, Mosque mosque) {
        return requests.findById(id)
                .filter(r -> r.getMosque().getId().equals(mosque.getId()))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
    }

    // An approved request shows as PAID once its payment has gone through
    private static String shownStatus(ZakatRequest r) {
        Donation donation = r.getDonation();
        if (r.getStatus() == ZakatRequest.Status.APPROVED && donation != null
                && donation.getStatus() == Donation.Status.SUCCESS) {
            return "PAID";
        }
        return r.getStatus().name();
    }

    private static MyRequest toMine(ZakatRequest r) {
        return new MyRequest(r.getId(), r.getMosque().getName(), r.getAmount(), r.getZakatDue(),
                shownStatus(r), r.getCreatedAt(), r.getDecidedAt(), r.getDeclineReason());
    }

    private static IncomingRequest toIncoming(ZakatRequest r) {
        return new IncomingRequest(r.getId(), r.getDonor().getName(), r.getAmount(),
                r.getWealth(), r.getNisab(), r.getZakatDue(), shownStatus(r), r.getCreatedAt(),
                r.getDecidedAt(),
                r.getDecidedBy() != null ? r.getDecidedBy().getName() : null,
                r.getDeclineReason());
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