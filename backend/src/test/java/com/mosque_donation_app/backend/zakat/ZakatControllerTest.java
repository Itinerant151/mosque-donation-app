package com.mosque_donation_app.backend.zakat;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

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
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;
import org.springframework.web.server.ResponseStatusException;

class ZakatControllerTest {

    private final ZakatRequestRepository requests = mock(ZakatRequestRepository.class);
    private final MosqueRepository mosques = mock(MosqueRepository.class);
    private final MosqueAccess access = mock(MosqueAccess.class);
    private final DonationRepository donations = mock(DonationRepository.class);
    private final PaystackClient paystack = mock(PaystackClient.class);
    private final BankAccountRepository accounts = mock(BankAccountRepository.class);
    private final ZakatController controller =
            new ZakatController(requests, mosques, access, donations, paystack,
                    mock(EmailService.class), accounts);

    private final User ali = user(1L, "Ali", Role.DONOR);
    private final User sodiq = user(2L, "Sodiq", Role.DONOR);
    private final User imam = user(10L, "Imam Yusuf", Role.MOSQUE_ADMIN);
    private final User committee = user(11L, "Br. Ahmad", Role.MOSQUE_ADMIN);
    private final Mosque central = mosque(100L, "Central Mosque", MosqueStatus.APPROVED);
    private final Mosque other = mosque(200L, "Other Mosque", MosqueStatus.APPROVED);

    @BeforeEach
    void setUp() {
        BankAccount account = new BankAccount(central);
        account.set("Test Bank", "057", "1000000001", "Central Mosque", "RCP_1");
        account.setSubaccountCode("ACCT_test");
        account.verify();
        when(accounts.findByMosque(central)).thenReturn(Optional.of(account));
        // saving gives back the same object, as the real repository does
        when(requests.save(any(ZakatRequest.class))).thenAnswer(call -> call.getArgument(0));
        when(donations.save(any(Donation.class))).thenAnswer(call -> call.getArgument(0));
        // the payment link is built from the current web request
        RequestContextHolder.setRequestAttributes(
                new ServletRequestAttributes(new MockHttpServletRequest()));
    }

    @AfterEach
    void tearDown() {
        RequestContextHolder.resetRequestAttributes();
    }

    private static User user(long id, String name, Role role) {
        User user = new User(name, name.toLowerCase().replace(" ", "") + "@gmail.com", "hash", role);
        ReflectionTestUtils.setField(user, "id", id);
        return user;
    }

    private static Mosque mosque(long id, String name, MosqueStatus status) {
        Mosque mosque = new Mosque(name, "1 Street", "Lagos", "Nigeria", null, "Imam",
                "08000000000", null, null);
        ReflectionTestUtils.setField(mosque, "id", id);
        mosque.setStatus(status);
        return mosque;
    }

    private static ZakatRequest request(User donor, Mosque mosque) {
        return new ZakatRequest(donor, mosque, new BigDecimal("2500000"),
                new BigDecimal("1000000"), new BigDecimal("62500"), new BigDecimal("62500"));
    }

    private ZakatRequest stored(long id, ZakatRequest request) {
        when(requests.findById(id)).thenReturn(Optional.of(request));
        return request;
    }

    private static ZakatController.NewRequest newRequest(long mosqueId, String wealth,
                                                         String nisab, String due, String amount) {
        return new ZakatController.NewRequest(mosqueId, new BigDecimal(wealth),
                new BigDecimal(nisab), new BigDecimal(due), new BigDecimal(amount));
    }

    private static int statusOf(Runnable action) {
        ResponseStatusException thrown = assertThrows(ResponseStatusException.class, action::run);
        return thrown.getStatusCode().value();
    }

    // ---- sending a request ----

    @Test
    void aDonorCanSendARequestToAnApprovedMosque() {
        when(mosques.findById(100L)).thenReturn(Optional.of(central));

        ZakatController.MyRequest sent = controller.create(
                newRequest(100L, "2500000", "1000000", "62500", "62500"), ali);

        assertEquals("PENDING", sent.status());
        assertEquals("Central Mosque", sent.mosque());
        assertEquals(new BigDecimal("62500"), sent.amount());
    }

    @Test
    void theAmountCanDifferFromTheZakatDue() {
        when(mosques.findById(100L)).thenReturn(Optional.of(central));

        ZakatController.MyRequest sent = controller.create(
                newRequest(100L, "2500000", "1000000", "62500", "80000"), ali);

        assertEquals(new BigDecimal("80000"), sent.amount());
        assertEquals(new BigDecimal("62500"), sent.zakatDue());
    }

    @Test
    void aCalculatorResultThatDoesNotAddUpIsRejected() {
        when(mosques.findById(100L)).thenReturn(Optional.of(central));

        assertEquals(400, statusOf(() -> controller.create(
                newRequest(100L, "2500000", "1000000", "10000", "10000"), ali)));
    }

    @Test
    void wealthBelowTheNisabIsRejected() {
        when(mosques.findById(100L)).thenReturn(Optional.of(central));

        assertEquals(400, statusOf(() -> controller.create(
                newRequest(100L, "500000", "1000000", "12500", "12500"), ali)));
    }

    @Test
    void anAmountBelowTheMinimumIsRejected() {
        when(mosques.findById(100L)).thenReturn(Optional.of(central));

        assertEquals(400, statusOf(() -> controller.create(
                newRequest(100L, "2500000", "1000000", "62500", "50"), ali)));
    }

    @Test
    void aMosqueThatIsNotApprovedCannotReceiveRequests() {
        Mosque waiting = mosque(300L, "New Mosque", MosqueStatus.PENDING);
        when(mosques.findById(300L)).thenReturn(Optional.of(waiting));

        assertEquals(404, statusOf(() -> controller.create(
                newRequest(300L, "2500000", "1000000", "62500", "62500"), ali)));
    }

    @Test
    void tooManyWaitingRequestsAreRefused() {
        when(mosques.findById(100L)).thenReturn(Optional.of(central));
        when(requests.countByDonorAndStatus(ali, ZakatRequest.Status.PENDING)).thenReturn(5L);

        assertEquals(409, statusOf(() -> controller.create(
                newRequest(100L, "2500000", "1000000", "62500", "62500"), ali)));
    }

    @Test
    void aMosqueAccountCannotSendZakatRequests() {
        assertEquals(403, statusOf(() -> controller.create(
                newRequest(100L, "2500000", "1000000", "62500", "62500"), imam)));
    }

    // ---- the mosque answering ----

    @Test
    void aMosqueAccountApprovesARequestAndTheDecisionRecordsWho() {
        when(access.approvedMosque(imam)).thenReturn(central);
        stored(5L, request(ali, central));

        ZakatController.IncomingRequest answered = controller.approve(5L, imam);

        assertEquals("APPROVED", answered.status());
        assertEquals("Imam Yusuf", answered.decidedBy());
    }

    @Test
    void theOtherAdminOfTheSameMosqueCanAnswerToo() {
        when(access.approvedMosque(committee)).thenReturn(central);
        stored(5L, request(ali, central));

        assertEquals("Br. Ahmad", controller.approve(5L, committee).decidedBy());
    }

    @Test
    void aMosqueCannotAnswerAnotherMosquesRequest() {
        when(access.approvedMosque(imam)).thenReturn(central);
        stored(5L, request(ali, other));

        assertEquals(404, statusOf(() -> controller.approve(5L, imam)));
        assertEquals(404, statusOf(() ->
                controller.decline(5L, new ZakatController.DeclineRequest("No"), imam)));
    }

    @Test
    void aRequestCanOnlyBeAnsweredOnce() {
        when(access.approvedMosque(imam)).thenReturn(central);
        stored(5L, request(ali, central));
        controller.approve(5L, imam);

        assertEquals(409, statusOf(() -> controller.approve(5L, imam)));
        assertEquals(409, statusOf(() ->
                controller.decline(5L, new ZakatController.DeclineRequest("Too late"), imam)));
    }

    @Test
    void decliningNeedsAReason() {
        when(access.approvedMosque(imam)).thenReturn(central);
        stored(5L, request(ali, central));

        assertEquals(400, statusOf(() ->
                controller.decline(5L, new ZakatController.DeclineRequest("   "), imam)));
    }

    @Test
    void aDeclinedRequestKeepsItsReason() {
        when(access.approvedMosque(imam)).thenReturn(central);
        stored(5L, request(ali, central));

        ZakatController.IncomingRequest answered = controller.decline(
                5L, new ZakatController.DeclineRequest("We have no Zakat programme yet"), imam);

        assertEquals("DECLINED", answered.status());
        assertEquals("We have no Zakat programme yet", answered.declineReason());
    }

    @Test
    void aDonorCannotAnswerRequests() {
        // approvedMosque turns anyone who is not a mosque account away
        when(access.approvedMosque(ali)).thenThrow(
                new ResponseStatusException(org.springframework.http.HttpStatus.FORBIDDEN));

        assertEquals(403, statusOf(() -> controller.approve(5L, ali)));
    }

    // ---- paying ----

    @Test
    void anApprovedRequestCanBePaid() {
        ZakatRequest zakat = request(ali, central);
        zakat.approve(imam);
        stored(5L, zakat);
        when(paystack.initialize(anyString(), anyLong(), anyString(), anyString(), anyString()))
                .thenReturn("https://pay.example/checkout");

        ZakatController.Started started =
                controller.pay(5L, new ZakatController.PayRequest("exp://example"), ali);

        assertEquals("https://pay.example/checkout", started.paymentUrl());
        ArgumentCaptor<Donation> saved = ArgumentCaptor.forClass(Donation.class);
        verify(donations).save(saved.capture());
        assertTrue(saved.getValue().isZakat());
        assertEquals(new BigDecimal("62500"), saved.getValue().getAmount());
        assertEquals(central, saved.getValue().getMosque());
        assertEquals(ali, saved.getValue().getDonor());
        assertEquals(saved.getValue(), zakat.getDonation());
    }

    @Test
    void aRequestThatIsNotApprovedCannotBePaid() {
        stored(5L, request(ali, central));

        assertEquals(409, statusOf(() ->
                controller.pay(5L, new ZakatController.PayRequest("exp://example"), ali)));
    }

    @Test
    void aDeclinedRequestCannotBePaid() {
        ZakatRequest zakat = request(ali, central);
        zakat.decline(imam, "No");
        stored(5L, zakat);

        assertEquals(409, statusOf(() ->
                controller.pay(5L, new ZakatController.PayRequest("exp://example"), ali)));
    }

    @Test
    void aPaidRequestCannotBePaidTwice() {
        ZakatRequest zakat = request(ali, central);
        zakat.approve(imam);
        Donation paid = Donation.zakat("SH-1", zakat.getAmount(), ali, central, "exp://example");
        paid.setStatus(Donation.Status.SUCCESS);
        zakat.setDonation(paid);
        stored(5L, zakat);

        assertEquals(409, statusOf(() ->
                controller.pay(5L, new ZakatController.PayRequest("exp://example"), ali)));
    }

    @Test
    void anotherDonorCannotPayOrCancelSomeoneElsesRequest() {
        ZakatRequest zakat = request(ali, central);
        zakat.approve(imam);
        stored(5L, zakat);

        assertEquals(404, statusOf(() ->
                controller.pay(5L, new ZakatController.PayRequest("exp://example"), sodiq)));
        assertEquals(404, statusOf(() -> controller.cancel(5L, sodiq)));
    }

    @Test
    void aPaymentCannotSendTheDonorToAForeignAddress() {
        ZakatRequest zakat = request(ali, central);
        zakat.approve(imam);
        stored(5L, zakat);

        assertEquals(400, statusOf(() ->
                controller.pay(5L, new ZakatController.PayRequest("https://evil.example/"), ali)));
    }

    // ---- cancelling and listing ----

    @Test
    void aDonorCanCancelAWaitingRequestButNotAnApprovedOne() {
        stored(5L, request(ali, central));
        assertEquals("CANCELLED", controller.cancel(5L, ali).status());

        ZakatRequest approved = request(ali, central);
        approved.approve(imam);
        stored(6L, approved);
        assertEquals(409, statusOf(() -> controller.cancel(6L, ali)));
    }

    @Test
    void anApprovedRequestShowsAsPaidOnceThePaymentWentThrough() {
        ZakatRequest zakat = request(ali, central);
        zakat.approve(imam);
        Donation paid = Donation.zakat("SH-1", zakat.getAmount(), ali, central, "exp://example");
        paid.setStatus(Donation.Status.SUCCESS);
        zakat.setDonation(paid);
        when(requests.findByDonorOrderByCreatedAtDesc(ali)).thenReturn(List.of(zakat));

        assertEquals("PAID", controller.mine(ali).get(0).status());
    }
}