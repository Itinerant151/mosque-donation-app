package com.mosque_donation_app.backend.payout;

import com.mosque_donation_app.backend.donation.PaystackClient;
import com.mosque_donation_app.backend.user.Role;
import com.mosque_donation_app.backend.user.User;
import java.util.Comparator;
import java.util.List;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

// Lets the general admin confirm the bank account of each mosque before it receives donations
@RestController
@RequestMapping("/api/admin/bank-accounts")
public class AdminBankAccountController {

    private final BankAccountRepository accounts;
    private final PaystackClient paystack;

    public AdminBankAccountController(BankAccountRepository accounts, PaystackClient paystack) {
        this.accounts = accounts;
        this.paystack = paystack;
    }

    // reference identifies the exact details the admin looked at, so a change made after
    // the page loaded cannot be confirmed by mistake
    record AccountItem(Long id, String mosque, String city, String country,
                       String representative, String email, String bankName,
                       String accountName, String accountNumber, String reference,
                       boolean verified) {
    }

    record Reference(String reference) {
    }

    // Accounts waiting for a check come first
    @GetMapping
    public List<AccountItem> list(@AuthenticationPrincipal User admin) {
        requireAdmin(admin);
        return accounts.findAll().stream()
                .sorted(Comparator.comparing(BankAccount::isVerified)
                        .thenComparing(BankAccount::getId))
                .map(a -> new AccountItem(a.getId(), a.getMosque().getName(),
                        a.getMosque().getCity(), a.getMosque().getCountry(),
                        a.getMosque().getRepresentative().getName(),
                        a.getMosque().getRepresentative().getEmail(),
                        a.getBankName(), a.getAccountName(), a.maskedNumber(),
                        a.getRecipientCode(), a.isVerified()))
                .toList();
    }

    @PostMapping("/{id}/verify")
    @Transactional
    public void verify(@PathVariable Long id, @RequestBody Reference body,
                       @AuthenticationPrincipal User admin) {
        requireAdmin(admin);
        BankAccount account = find(id);
        if (body == null || body.reference() == null
                || !body.reference().equals(account.getRecipientCode())) {
            // The mosque changed the account after the admin's page loaded
            throw new ResponseStatusException(HttpStatus.CONFLICT);
        }
        if (account.getSubaccountCode() == null) {
            try {
                account.setSubaccountCode(paystack.createSubaccount(account.getMosque().getName(),
                        account.getBankCode(), account.getAccountNumber()));
            } catch (RuntimeException e) {
                LoggerFactory.getLogger(getClass()).warn("Subaccount not created: {}", e.toString());
                throw new ResponseStatusException(HttpStatus.BAD_GATEWAY);
            }
        }
        account.verify();
        accounts.save(account);
    }

    @PostMapping("/{id}/unlock")
    @Transactional
    public void unlock(@PathVariable Long id, @AuthenticationPrincipal User admin) {
        requireAdmin(admin);
        BankAccount account = find(id);
        account.unlock();
        accounts.save(account);
    }

    private BankAccount find(Long id) {
        return accounts.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
    }

    private void requireAdmin(User user) {
        if (user == null || user.getRole() != Role.GENERAL_ADMIN) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        }
    }
}