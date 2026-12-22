package com.mosque_donation_app.backend.report;

import com.mosque_donation_app.backend.donation.Donation;
import com.mosque_donation_app.backend.donation.DonationRepository;
import com.mosque_donation_app.backend.mosque.Mosque;
import com.mosque_donation_app.backend.mosque.MosqueAccess;
import com.mosque_donation_app.backend.payout.WithdrawalFigures;
import com.mosque_donation_app.backend.user.User;
import com.mosque_donation_app.backend.zakat.ZakatRequest;
import com.mosque_donation_app.backend.zakat.ZakatRequestRepository;
import java.math.BigDecimal;
import java.time.DateTimeException;
import java.time.Instant;
import java.time.YearMonth;
import java.time.ZoneId;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Predicate;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

// The monthly financial report of one mosque. Both of the mosque's logins can read it.
// A month starts and ends at midnight in the report time zone (REPORT_ZONE, Africa/Lagos
// when nothing is set).
@CrossOrigin(origins = "http://localhost:8082")
@RestController
@RequestMapping("/api/reports")
public class ReportController {

    private static final int MAX_CAMPAIGN_ROWS = 20;
    private static final int FIRST_YEAR = 2020;

    private final MosqueAccess access;
    private final DonationRepository donations;
    private final ZakatRequestRepository zakatRequests;
    private final WithdrawalFigures withdrawals;
    private final ZoneId zone;

    public ReportController(MosqueAccess access, DonationRepository donations,
                            ZakatRequestRepository zakatRequests, WithdrawalFigures withdrawals,
                            @Value("${REPORT_ZONE:Africa/Lagos}") String zone) {
        this.access = access;
        this.donations = donations;
        this.zakatRequests = zakatRequests;
        this.withdrawals = withdrawals;
        this.zone = ZoneId.of(zone.trim());
    }

    // total = online + offline = sadaqah + zakat. Zakat only arrives online.
    record Gifts(BigDecimal total, BigDecimal online, BigDecimal offline, BigDecimal sadaqah,
                 BigDecimal zakat, long count, long donors) {
    }

    // The money that came through Paystack and can be withdrawn. Offline gifts are left out,
    // because the mosque already holds that cash.
    // closing = opening + received - withdrawn - pending
    record Balance(BigDecimal opening, BigDecimal received, BigDecimal withdrawn,
                   long withdrawalCount, BigDecimal pending, BigDecimal closing) {
    }

    record ZakatRequests(long received, long approved, long declined, long waiting) {
    }

    record Voided(long count, BigDecimal amount) {
    }

    record CampaignRow(String name, long gifts, BigDecimal online, BigDecimal offline,
                       BigDecimal total) {
    }

    record MonthlyReport(int year, int month, String mosque, Gifts gifts, Balance balance,
                         ZakatRequests zakatRequests, Voided voided, List<CampaignRow> campaigns) {
    }

    @GetMapping("/monthly")
    public MonthlyReport monthly(@RequestParam int year, @RequestParam int month,
                                 @AuthenticationPrincipal User user) {
        Mosque mosque = access.approvedMosque(user);
        YearMonth period;
        try {
            period = YearMonth.of(year, month);
        } catch (DateTimeException e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        }
        // Months that have not started yet have nothing to report
        if (year < FIRST_YEAR || period.isAfter(YearMonth.now(zone))) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        }
        Instant from = period.atDay(1).atStartOfDay(zone).toInstant();
        Instant to = period.plusMonths(1).atDay(1).atStartOfDay(zone).toInstant();

        List<Donation> all = donations.findAllForMosque(mosque);
        List<Donation> inMonth = all.stream().filter(d -> within(d.getCreatedAt(), from, to)).toList();
        List<Donation> received = inMonth.stream()
                .filter(d -> d.getStatus() == Donation.Status.SUCCESS)
                .toList();

        BigDecimal online = sum(received, d -> !d.isOffline());
        BigDecimal offline = sum(received, Donation::isOffline);
        BigDecimal zakat = sum(received, Donation::isZakat);
        BigDecimal total = online.add(offline);
        long donors = received.stream()
                .filter(d -> !d.isOffline() && d.getDonor() != null)
                .map(d -> d.getDonor().getId())
                .distinct()
                .count();
        Gifts gifts = new Gifts(total, online, offline, total.subtract(zakat), zakat,
                received.size(), donors);

        List<Donation> voided = inMonth.stream().filter(Donation::isVoided).toList();
        Voided voidedFigures = new Voided(voided.size(), sum(voided, d -> true));

        // What was withdrawable before the month began, and what is left at its end
        BigDecimal earnedBefore = sum(all, d -> d.getStatus() == Donation.Status.SUCCESS
                && !d.isOffline() && d.getCreatedAt().isBefore(from));
        WithdrawalFigures.Period money = withdrawals.between(mosque, from, to);
        BigDecimal opening = earnedBefore.subtract(money.committedBefore());
        BigDecimal closing = opening.add(online).subtract(money.sent()).subtract(money.pending());
        Balance balance = new Balance(opening, online, money.sent(), money.sentCount(),
                money.pending(), closing);

        List<ZakatRequest> asked = zakatRequests.findByMosqueOrderByCreatedAtDesc(mosque).stream()
                .filter(r -> within(r.getCreatedAt(), from, to))
                .toList();
        ZakatRequests requests = new ZakatRequests(asked.size(),
                count(asked, ZakatRequest.Status.APPROVED),
                count(asked, ZakatRequest.Status.DECLINED),
                count(asked, ZakatRequest.Status.PENDING));

        return new MonthlyReport(year, month, mosque.getName(), gifts, balance, requests,
                voidedFigures, campaignRows(received));
    }

    // One row for each campaign that received gifts in the month, and one for Zakat; the
    // biggest first
    private static List<CampaignRow> campaignRows(List<Donation> received) {
        Map<String, Row> rows = new LinkedHashMap<>();
        for (Donation d : received) {
            String key = d.isZakat() ? "zakat" : "campaign-" + d.getCampaign().getId();
            String name = d.isZakat() ? "Zakat" : d.getCampaign().getTitle();
            Row row = rows.computeIfAbsent(key, k -> new Row(name));
            row.gifts++;
            if (d.isOffline()) {
                row.offline = row.offline.add(d.getAmount());
            } else {
                row.online = row.online.add(d.getAmount());
            }
        }
        return rows.values().stream()
                .map(r -> new CampaignRow(r.name, r.gifts, r.online, r.offline,
                        r.online.add(r.offline)))
                .sorted(Comparator.comparing(CampaignRow::total).reversed()
                        .thenComparing(CampaignRow::name))
                .limit(MAX_CAMPAIGN_ROWS)
                .toList();
    }

    private static final class Row {
        final String name;
        long gifts;
        BigDecimal online = BigDecimal.ZERO;
        BigDecimal offline = BigDecimal.ZERO;

        Row(String name) {
            this.name = name;
        }
    }

    // from is included, to is not
    private static boolean within(Instant when, Instant from, Instant to) {
        return !when.isBefore(from) && when.isBefore(to);
    }

    private static BigDecimal sum(List<Donation> list, Predicate<Donation> filter) {
        return list.stream()
                .filter(filter)
                .map(Donation::getAmount)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
    }

    private static long count(List<ZakatRequest> list, ZakatRequest.Status status) {
        return list.stream().filter(r -> r.getStatus() == status).count();
    }
}