package com.mosque_donation_app.backend.report;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.mosque_donation_app.backend.campaign.Campaign;
import com.mosque_donation_app.backend.donation.Donation;
import com.mosque_donation_app.backend.donation.DonationRepository;
import com.mosque_donation_app.backend.mosque.Mosque;
import com.mosque_donation_app.backend.mosque.MosqueAccess;
import com.mosque_donation_app.backend.mosque.MosqueStatus;
import com.mosque_donation_app.backend.payout.WithdrawalFigures;
import com.mosque_donation_app.backend.user.Role;
import com.mosque_donation_app.backend.user.User;
import com.mosque_donation_app.backend.zakat.ZakatRequest;
import com.mosque_donation_app.backend.zakat.ZakatRequestRepository;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.web.server.ResponseStatusException;

class ReportControllerTest {

    private static final ZoneId LAGOS = ZoneId.of("Africa/Lagos");

    private final MosqueAccess access = mock(MosqueAccess.class);
    private final DonationRepository donations = mock(DonationRepository.class);
    private final ZakatRequestRepository zakatRequests = mock(ZakatRequestRepository.class);
    private final WithdrawalFigures withdrawals = mock(WithdrawalFigures.class);
    private final ReportController controller =
            new ReportController(access, donations, zakatRequests, withdrawals, "Africa/Lagos");

    private final User imam = user(10L, "Imam Yusuf", Role.MOSQUE_ADMIN);
    private final User ali = user(1L, "Ali", Role.DONOR);
    private final User sodiq = user(2L, "Sodiq", Role.DONOR);
    private final Mosque central = mosque(100L, "Central Mosque");
    private final Campaign roof = campaign(5L, "Roof repair");
    private final Campaign school = campaign(6L, "School fees");

    private static User user(long id, String name, Role role) {
        User user = new User(name, name.toLowerCase().replace(" ", "") + "@gmail.com", "hash", role);
        ReflectionTestUtils.setField(user, "id", id);
        return user;
    }

    private static Mosque mosque(long id, String name) {
        Mosque mosque = new Mosque(name, "1 Street", "Lagos", "Nigeria", null, "Imam",
                "08000000000", null, null);
        ReflectionTestUtils.setField(mosque, "id", id);
        mosque.setStatus(MosqueStatus.APPROVED);
        return mosque;
    }

    private Campaign campaign(long id, String title) {
        Campaign campaign = new Campaign(title, "About " + title, new BigDecimal("1000000"), central);
        ReflectionTestUtils.setField(campaign, "id", id);
        return campaign;
    }

    private static Instant at(int year, int month, int day) {
        return ZonedDateTime.of(year, month, day, 12, 0, 0, 0, LAGOS).toInstant();
    }

    private static <T> T dated(T entity, Instant when) {
        ReflectionTestUtils.setField(entity, "createdAt", when);
        return entity;
    }

    private Donation online(String amount, User donor, Campaign campaign, Instant when,
                            Donation.Status status) {
        Donation d = new Donation("SH-" + Math.random(), new BigDecimal(amount), donor, campaign,
                "exp://example", false);
        d.setStatus(status);
        return dated(d, when);
    }

    private Donation paid(String amount, User donor, Campaign campaign, Instant when) {
        return online(amount, donor, campaign, when, Donation.Status.SUCCESS);
    }

    private static void assertMoney(String expected, BigDecimal actual) {
        assertEquals(0, new BigDecimal(expected).compareTo(actual),
                "expected " + expected + " but was " + actual);
    }

    // November 2026 holds five paid gifts, one voided entry and some that must not count;
    // October holds 10000 that was earned earlier
    @BeforeEach
    void setUp() {
        when(access.approvedMosque(imam)).thenReturn(central);

        Donation zakat = Donation.zakat("SH-Z", new BigDecimal("62500"), ali, central, "exp://x");
        zakat.setStatus(Donation.Status.SUCCESS);
        Donation offlineGift = Donation.offline("OFF-1", new BigDecimal("4000"), roof, "Visitor", null);
        Donation voided = Donation.offline("OFF-2", new BigDecimal("1500"), school, null, null);
        voided.markVoided("Typed twice");

        when(donations.findAllForMosque(central)).thenReturn(List.of(
                paid("5000", ali, roof, at(2026, 11, 5)),
                paid("3000", ali, roof, at(2026, 11, 9)),
                paid("2000", sodiq, school, at(2026, 11, 20)),
                dated(zakat, at(2026, 11, 12)),
                dated(offlineGift, at(2026, 11, 15)),
                dated(voided, at(2026, 11, 16)),
                online("9000", ali, roof, at(2026, 11, 18), Donation.Status.PENDING),
                online("700", ali, roof, at(2026, 11, 19), Donation.Status.FAILED),
                paid("10000", ali, roof, at(2026, 10, 20)),
                paid("800", ali, roof, at(2026, 12, 2))));

        when(withdrawals.between(any(Mosque.class), any(Instant.class), any(Instant.class)))
                .thenReturn(new WithdrawalFigures.Period(new BigDecimal("20000"), 1,
                        new BigDecimal("5000"), new BigDecimal("3000")));

        ZakatRequest waiting = dated(request(), at(2026, 11, 3));
        ZakatRequest approved = dated(request(), at(2026, 11, 4));
        approved.approve(imam);
        ZakatRequest declined = dated(request(), at(2026, 11, 6));
        declined.decline(imam, "No");
        ZakatRequest october = dated(request(), at(2026, 10, 25));
        when(zakatRequests.findByMosqueOrderByCreatedAtDesc(central))
                .thenReturn(List.of(waiting, approved, declined, october));
    }

    private ZakatRequest request() {
        return new ZakatRequest(ali, central, new BigDecimal("2500000"),
                new BigDecimal("1000000"), new BigDecimal("62500"), new BigDecimal("62500"));
    }

    private ReportController.MonthlyReport november() {
        return controller.monthly(2026, 11, imam);
    }

    @Test
    void totalsSplitIntoOnlineOfflineSadaqahAndZakat() {
        ReportController.Gifts gifts = november().gifts();

        assertMoney("72500", gifts.online());
        assertMoney("4000", gifts.offline());
        assertMoney("76500", gifts.total());
        assertMoney("62500", gifts.zakat());
        assertMoney("14000", gifts.sadaqah());
    }

    @Test
    void onlyPaidGiftsOfThatMonthAreCounted() {
        ReportController.Gifts gifts = november().gifts();

        // four online (one of them Zakat) and one offline; pending, failed, voided and the
        // gifts of other months are left out
        assertEquals(5, gifts.count());
        assertEquals(2, gifts.donors());
    }

    @Test
    void voidedEntriesAreReportedOnTheirOwn() {
        ReportController.Voided voided = november().voided();

        assertEquals(1, voided.count());
        assertMoney("1500", voided.amount());
    }

    @Test
    void theOnlineBalanceRunsFromOpeningToClosing() {
        ReportController.Balance balance = november().balance();

        // 10000 earned before November, 3000 of it already withdrawn
        assertMoney("7000", balance.opening());
        assertMoney("72500", balance.received());
        assertMoney("20000", balance.withdrawn());
        assertEquals(1, balance.withdrawalCount());
        assertMoney("5000", balance.pending());
        assertMoney("54500", balance.closing());
    }

    @Test
    void campaignRowsListZakatAndEachCampaignBiggestFirst() {
        List<ReportController.CampaignRow> rows = november().campaigns();

        assertEquals(List.of("Zakat", "Roof repair", "School fees"),
                rows.stream().map(ReportController.CampaignRow::name).toList());
        ReportController.CampaignRow roofRow = rows.get(1);
        assertEquals(3, roofRow.gifts());
        assertMoney("8000", roofRow.online());
        assertMoney("4000", roofRow.offline());
        assertMoney("12000", roofRow.total());
        assertMoney("2000", rows.get(2).total());
    }

    @Test
    void zakatRequestsOfTheMonthAreCountedByAnswer() {
        ReportController.ZakatRequests requests = november().zakatRequests();

        assertEquals(3, requests.received());
        assertEquals(1, requests.approved());
        assertEquals(1, requests.declined());
        assertEquals(1, requests.waiting());
    }

    @Test
    void theReportNamesTheMosque() {
        assertEquals("Central Mosque", november().mosque());
    }

    @Test
    void aMonthThatHasNotStartedIsRefused() {
        ResponseStatusException thrown = assertThrows(ResponseStatusException.class,
                () -> controller.monthly(2099, 1, imam));
        assertEquals(HttpStatus.BAD_REQUEST, thrown.getStatusCode());
    }

    @Test
    void aMonthThatDoesNotExistIsRefused() {
        assertThrows(ResponseStatusException.class, () -> controller.monthly(2026, 13, imam));
        assertThrows(ResponseStatusException.class, () -> controller.monthly(2019, 5, imam));
    }

    @Test
    void aDonorCannotReadTheReport() {
        when(access.approvedMosque(ali)).thenThrow(new ResponseStatusException(HttpStatus.FORBIDDEN));

        ResponseStatusException thrown = assertThrows(ResponseStatusException.class,
                () -> controller.monthly(2026, 11, ali));
        assertEquals(HttpStatus.FORBIDDEN, thrown.getStatusCode());
    }
}