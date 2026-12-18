package com.mosque_donation_app.backend.payout;

import com.mosque_donation_app.backend.donation.PaystackClient;
import com.mosque_donation_app.backend.mosque.Mosque;
import com.mosque_donation_app.backend.mosque.MosqueRepository;
import com.mosque_donation_app.backend.mosque.MosqueStatus;
import com.mosque_donation_app.backend.user.Role;
import com.mosque_donation_app.backend.user.User;
import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;
import java.util.Comparator;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.server.ResponseStatusException;

@CrossOrigin(origins = "http://localhost:8082")
@RestController
@RequestMapping("/api/payouts")
public class PayoutController {

    private static final Logger log = LoggerFactory.getLogger(PayoutController.class);
    private static final BigDecimal MINIMUM = BigDecimal.valueOf(100);
    private static final BigDecimal MAXIMUM = BigDecimal.valueOf(10_000_000);

    private final PaystackClient paystack;
    private final MosqueRepository mosques;
    private final BankAccountRepository accounts;
    private final WithdrawalRepository withdrawals;
    private final WithdrawalService service;
    private final PasswordEncoder encoder;

    // "live" sends the money through Paystack. "simulate" skips the Paystack transfer and records
    // the withdrawal as successful, because a starter Paystack business cannot send payouts.
    // It is set with the PAYOUT_MODE environment variable and is "live" when nothing is set.
    private final String payoutMode;

    // The bank list rarely changes, so it is kept for a few hours instead of asked for every time
    private volatile List<BankItem> bankCache = List.of();
    private volatile Instant bankCacheTime = Instant.EPOCH;

    public PayoutController(PaystackClient paystack, MosqueRepository mosques,
                            BankAccountRepository accounts, WithdrawalRepository withdrawals,
                            WithdrawalService service, PasswordEncoder encoder,
                            @Value("${PAYOUT_MODE:live}") String payoutMode) {
        this.paystack = paystack;
        this.mosques = mosques;
        this.accounts = accounts;
        this.withdrawals = withdrawals;
        this.service = service;
        this.encoder = encoder;
        this.payoutMode = payoutMode == null ? "live" : payoutMode.trim().toLowerCase();
        log.info("Payout mode: {}", this.payoutMode);
    }

    private boolean simulated() {
        return "simulate".equals(payoutMode);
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
    // confirmed the account; only then can the mosque withdraw, and the account is locked.
    record AccountInfo(String bankName, String accountName, String accountNumber,
                       boolean verified) {
    }

    record WithdrawRequest(BigDecimal amount, String password) {
    }

    record WithdrawalItem(Long id, BigDecimal amount, String status, Instant date,
                          String bankName, String accountName, String note) {
    }

    record Summary(BigDecimal earned, BigDecimal withdrawn, BigDecimal pending,
                   BigDecimal available, AccountInfo account, boolean simulated,
                   List<WithdrawalItem> withdrawals) {
    }

    @GetMapping("/banks")
    public List<BankItem> listBanks(@AuthenticationPrincipal User user) {
        approvedMosque(user);
        return banks();
    }

    // Shows the account holder's name so the mosque can confirm it before saving
    @PostMapping("/account/check")
    public AccountName checkAccount(@RequestBody AccountCheck request,
                                    @AuthenticationPrincipal User user) {
        approvedMosque(user);
        validateAccount(request.accountNumber(), request.bankCode());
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

        BankItem bank = banks().stream()
                .filter(b -> b.code().equals(request.bankCode()))
                .findFirst()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST));
        // The name comes from Paystack again here, never from the app
        PaystackClient.ResolvedAccount resolved = resolve(request.accountNumber(), request.bankCode());
        String recipientCode;
        try {
            recipientCode = paystack.createRecipient(
                    resolved.account_name(), request.accountNumber(), request.bankCode());
        } catch (RuntimeException e) {
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY);
        }
        BankAccount account = accounts.findByMosque(mosque).orElseGet(() -> new BankAccount(mosque));
        // set() also marks the account as not confirmed, so the admin checks the new details
        account.set(bank.name(), bank.code(), request.accountNumber(), resolved.account_name(),
                recipientCode);
        accounts.save(account);
        return toInfo(account);
    }

    // The balance, the saved account and the history; pending withdrawals are checked first
    @GetMapping("/summary")
    public Summary summary(@AuthenticationPrincipal User user) {
        Mosque mosque = approvedMosque(user);
        List<Withdrawal> list = withdrawals.findByMosqueOrderByCreatedAtDesc(mosque);
        for (Withdrawal w : list) {
            if (w.getStatus() == Withdrawal.Status.PENDING) {
                refresh(w);
            }
        }
        BigDecimal withdrawn = sum(list, Withdrawal.Status.SUCCESS);
        BigDecimal pending = sum(list, Withdrawal.Status.PENDING);
        AccountInfo account = accounts.findByMosque(mosque).map(PayoutController::toInfo).orElse(null);
        return new Summary(service.earned(mosque), withdrawn, pending, service.available(mosque),
                account, simulated(), list.stream().map(PayoutController::toItem).toList());
    }

    @PostMapping("/withdraw")
    public WithdrawalItem withdraw(@RequestBody WithdrawRequest request,
                                   @AuthenticationPrincipal User user) {
        Mosque mosque = approvedMosque(user);
        BigDecimal amount = request.amount();
        if (amount == null || amount.scale() > 2 || amount.compareTo(MINIMUM) < 0
                || amount.compareTo(MAXIMUM) > 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        }
        checkPassword(user, request.password());
        BankAccount account = accounts.findByMosque(mosque)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST));
        // The general admin has to confirm the account before any money can leave (423)
        if (!account.isVerified()) {
            throw new ResponseStatusException(HttpStatus.LOCKED);
        }

        // Step 1: set the money aside (fails with 409 if the balance is too small)
        Withdrawal withdrawal = service.reserve(mosque, account, amount);

        // Simulated mode: no money is sent, the withdrawal is simply recorded as done
        if (simulated()) {
            log.info("Simulated payout {} of {} recorded (no Paystack transfer)",
                    withdrawal.getReference(), amount);
            withdrawal.markSuccess();
            withdrawals.save(withdrawal);
            return toItem(withdrawal);
        }

        // Step 2: ask Paystack to send it
        try {
            PaystackClient.TransferData result = paystack.transfer(
                    toKobo(amount), account.getRecipientCode(), withdrawal.getReference(),
                    "SadaqahHub withdrawal");
            apply(withdrawal, result.status());
        } catch (HttpClientErrorException e) {
            // Paystack refused the request, so no money moved
            log.warn("Paystack refused transfer {}: {}", withdrawal.getReference(),
                    e.getResponseBodyAsString());
            withdrawal.markFailed("Paystack did not accept the transfer.");
        } catch (RuntimeException e) {
            // We do not know the outcome (for example a timeout): the withdrawal stays pending
            // until Paystack confirms what happened
            log.warn("Transfer {} has an unknown outcome", withdrawal.getReference(), e);
        }
        withdrawals.save(withdrawal);
        return toItem(withdrawal);
    }

    // Asks Paystack what happened to a transfer that was still pending
    private void refresh(Withdrawal withdrawal) {
        try {
            PaystackClient.TransferData result = paystack.verifyTransfer(withdrawal.getReference());
            apply(withdrawal, result.status());
            withdrawals.save(withdrawal);
        } catch (HttpClientErrorException.NotFound e) {
            // Paystack never received it, so nothing was sent
            withdrawal.markFailed("Paystack has no record of this transfer.");
            withdrawals.save(withdrawal);
        } catch (RuntimeException e) {
            // No answer right now: it is checked again the next time
        }
    }

    private void apply(Withdrawal withdrawal, String status) {
        if ("success".equals(status)) {
            withdrawal.markSuccess();
        } else if ("failed".equals(status) || "reversed".equals(status)) {
            withdrawal.markFailed("Paystack could not complete the transfer.");
        } else if ("otp".equals(status)) {
            withdrawal.markFailed("Paystack is waiting for approval. "
                    + "Turn off the transfer OTP in the Paystack dashboard.");
        }
        // any other status (such as pending) leaves it pending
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
            if (bankCache.isEmpty()) {
                throw new ResponseStatusException(HttpStatus.BAD_GATEWAY);
            }
        }
        return bankCache;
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
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY);
        }
    }

    // Money moves only when the person types their password again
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

    private static BigDecimal sum(List<Withdrawal> list, Withdrawal.Status status) {
        return list.stream()
                .filter(w -> w.getStatus() == status)
                .map(Withdrawal::getAmount)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
    }

    private static AccountInfo toInfo(BankAccount account) {
        return new AccountInfo(account.getBankName(), account.getAccountName(),
                account.maskedNumber(), account.isVerified());
    }

    private static WithdrawalItem toItem(Withdrawal w) {
        return new WithdrawalItem(w.getId(), w.getAmount(), w.getStatus().name(), w.getCreatedAt(),
                w.getBankName(), w.getAccountName(), w.getNote());
    }

    private static long toKobo(BigDecimal naira) {
        return naira.movePointRight(2).longValueExact();
    }
}