package com.mosque_donation_app.backend.payout;

import com.mosque_donation_app.backend.donation.Donation;
import com.mosque_donation_app.backend.donation.DonationRepository;
import com.mosque_donation_app.backend.donation.PaystackClient;
import com.mosque_donation_app.backend.mosque.Mosque;
import com.mosque_donation_app.backend.mosque.MosqueRepository;
import com.mosque_donation_app.backend.mosque.MosqueStatus;
import com.mosque_donation_app.backend.user.Role;
import com.mosque_donation_app.backend.user.User;
import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@CrossOrigin(origins = "http://localhost:8082")
@RestController
@RequestMapping("/api/payouts")
public class PayoutController {

    private static final Logger log = LoggerFactory.getLogger(PayoutController.class);

    private final PaystackClient paystack;
    private final MosqueRepository mosques;
    private final BankAccountRepository accounts;
    private final DonationRepository donations;
    private final PasswordEncoder encoder;

    // Only read to tell a test key from a live one
    @Value("${paystack.secret-key:}")
    private String secretKey;

    // The bank list rarely changes, so it is kept for a few hours instead of asked for every time
    private volatile List<BankItem> bankCache = List.of();
    private volatile Instant bankCacheTime = Instant.EPOCH;

    public PayoutController(PaystackClient paystack, MosqueRepository mosques,
                            BankAccountRepository accounts, DonationRepository donations,
                            PasswordEncoder encoder) {
        this.paystack = paystack;
        this.mosques = mosques;
        this.accounts = accounts;
        this.donations = donations;
        this.encoder = encoder;
    }

    record BankItem(String name, String code) {
    }

    record AccountCheck(String accountNumber, String bankCode) {
    }

    record AccountName(String accountName) {
    }

    record NewAccount(String accountNumber, String bankCode, String password) {
    }

    // The account number is always masked. verified is true once the general admin has
    // confirmed the account; only then can donations be paid into it, and it is locked.
    record AccountInfo(String bankName, String accountName, String accountNumber,
                       boolean verified) {
    }

    // earned is everything donated to the mosque through Paystack
    record Summary(BigDecimal earned, AccountInfo account) {
    }

    @GetMapping("/banks")
    public List<BankItem> listBanks(@AuthenticationPrincipal User user) {
        approvedMosque(user);
        return withTestBank(banks());
    }

    // Shows the account holder's name so the mosque can confirm it before saving
    @PostMapping("/account/check")
    public AccountName checkAccount(@RequestBody AccountCheck request,
                                    @AuthenticationPrincipal User user) {
        Mosque mosque = approvedMosque(user);
        validateAccount(request.accountNumber(), request.bankCode());
        // Checked before asking Paystack, so a refused account does not use up a lookup
        refuseIfTaken(mosque, request.accountNumber(), request.bankCode());
        return new AccountName(resolve(request.accountNumber(), request.bankCode()).account_name());
    }

    @PostMapping("/account")
    public AccountInfo saveAccount(@RequestBody NewAccount request,
                                   @AuthenticationPrincipal User user) {
        Mosque mosque = approvedMosque(user);
        // A confirmed account is locked: only the general admin can unlock it (423)
        if (accounts.findByMosque(mosque).filter(BankAccount::isVerified).isPresent()) {
            throw new ResponseStatusException(HttpStatus.LOCKED);
        }
        validateAccount(request.accountNumber(), request.bankCode());
        checkPassword(user, request.password());
        refuseIfTaken(mosque, request.accountNumber(), request.bankCode());

        BankItem bank = withTestBank(banks()).stream()
                .filter(b -> b.code().equals(request.bankCode()))
                .findFirst()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST));
        // The name comes from Paystack again here, never from the app
        PaystackClient.ResolvedAccount resolved = resolve(request.accountNumber(), request.bankCode());
        // A new reference for every save, so the admin cannot confirm details that changed
        // after their page loaded
        String reference = UUID.randomUUID().toString();
        BankAccount account = accounts.findByMosque(mosque).orElseGet(() -> new BankAccount(mosque));
        // set() also marks the account as not confirmed, so the admin checks the new details
        account.set(bank.name(), bank.code(), request.accountNumber(), resolved.account_name(),
                reference);
        accounts.save(account);
        return toInfo(account);
    }

    @GetMapping("/summary")
    public Summary summary(@AuthenticationPrincipal User user) {
        Mosque mosque = approvedMosque(user);
        AccountInfo account = accounts.findByMosque(mosque).map(PayoutController::toInfo).orElse(null);
        return new Summary(donations.onlineTotal(mosque, Donation.Status.SUCCESS), account);
    }

    private List<BankItem> banks() {
        boolean fresh = !bankCache.isEmpty()
                && bankCacheTime.isAfter(Instant.now().minus(Duration.ofHours(6)));
        if (fresh) {
            return bankCache;
        }
        try {
            bankCache = paystack.banks().stream()
                    .filter(b -> b.code() != null && b.name() != null
                            && (b.active() == null || b.active()))
                    .map(b -> new BankItem(b.name(), b.code()))
                    .sorted(Comparator.comparing(BankItem::name, String.CASE_INSENSITIVE_ORDER))
                    .toList();
            bankCacheTime = Instant.now();
        } catch (RuntimeException e) {
            log.error("Could not load the list of banks from Paystack", e);
            if (bankCache.isEmpty()) {
                throw new ResponseStatusException(HttpStatus.BAD_GATEWAY);
            }
        }
        return bankCache;
    }

    // With a test key, offers Paystack's test bank (001), which does not use up the daily
    // limit on real account checks. It never appears with a live key.
    private List<BankItem> withTestBank(List<BankItem> list) {
        if (secretKey == null || !secretKey.startsWith("sk_test_")
                || list.stream().anyMatch(b -> b.code().equals("001"))) {
            return list;
        }
        List<BankItem> all = new ArrayList<>();
        all.add(new BankItem("Test Bank", "001"));
        all.addAll(list);
        return all;
    }

    private void validateAccount(String accountNumber, String bankCode) {
        if (accountNumber == null || !accountNumber.matches("\\d{10}")
                || bankCode == null || bankCode.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        }
    }

    private PaystackClient.ResolvedAccount resolve(String accountNumber, String bankCode) {
        try {
            PaystackClient.ResolvedAccount resolved = paystack.resolveAccount(accountNumber, bankCode);
            if (resolved == null || resolved.account_name() == null) {
                throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY);
            }
            return resolved;
        } catch (ResponseStatusException e) {
            throw e;
        } catch (RuntimeException e) {
            log.error("Paystack could not check the bank account", e);
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY);
        }
    }

    // One bank account can belong to only one mosque (409 when another already has it)
    private void refuseIfTaken(Mosque mosque, String accountNumber, String bankCode) {
        boolean taken = accounts.findAll().stream()
                .anyMatch(a -> accountNumber.equals(a.getAccountNumber())
                        && bankCode.equals(a.getBankCode())
                        && !a.getMosque().getId().equals(mosque.getId()));
        if (taken) {
            throw new ResponseStatusException(HttpStatus.CONFLICT);
        }
    }

    // The account changes only when the person types their password again
    private void checkPassword(User user, String password) {
        // 403, not 401, so the app does not think the person was logged out
        if (password == null || !encoder.matches(password, user.getPasswordHash())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        }
    }

    // The mosque of the logged-in representative; anyone else is turned away
    private Mosque approvedMosque(User user) {
        if (user.getRole() != Role.MOSQUE_ADMIN) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        }
        return mosques.findFirstByRepresentativeAndStatus(user, MosqueStatus.APPROVED)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN));
    }

    private static AccountInfo toInfo(BankAccount account) {
        return new AccountInfo(account.getBankName(), account.getAccountName(),
                account.maskedNumber(), account.isVerified());
    }
}