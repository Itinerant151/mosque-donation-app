package com.mosque_donation_app.backend.payout;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.mosque_donation_app.backend.mosque.Mosque;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import org.junit.jupiter.api.Test;

class WithdrawalFiguresTest {

    private final WithdrawalRepository repository = mock(WithdrawalRepository.class);
    private final WithdrawalFigures figures = new WithdrawalFigures(repository);
    private final Mosque mosque = mock(Mosque.class);

    private static final Instant FROM = Instant.parse("2026-11-01T00:00:00Z");
    private static final Instant TO = Instant.parse("2026-12-01T00:00:00Z");

    private static Withdrawal withdrawal(String amount, Withdrawal.Status status, String when) {
        Withdrawal w = mock(Withdrawal.class);
        when(w.getAmount()).thenReturn(new BigDecimal(amount));
        when(w.getStatus()).thenReturn(status);
        when(w.getCreatedAt()).thenReturn(Instant.parse(when));
        return w;
    }

    @Test
    void addsUpWhatWasSentAndWhatIsStillPendingInThePeriod() {
        // Built first: a mock must not be set up in the middle of another when(...)
        List<Withdrawal> list = List.of(
                withdrawal("20000", Withdrawal.Status.SUCCESS, "2026-11-10T10:00:00Z"),
                withdrawal("500", Withdrawal.Status.SUCCESS, "2026-11-20T10:00:00Z"),
                withdrawal("5000", Withdrawal.Status.PENDING, "2026-11-28T10:00:00Z"),
                withdrawal("700", Withdrawal.Status.FAILED, "2026-11-12T10:00:00Z"));
        when(repository.findByMosqueOrderByCreatedAtDesc(mosque)).thenReturn(list);

        WithdrawalFigures.Period period = figures.between(mosque, FROM, TO);

        assertEquals(0, new BigDecimal("20500").compareTo(period.sent()));
        assertEquals(2, period.sentCount());
        assertEquals(0, new BigDecimal("5000").compareTo(period.pending()));
    }

    @Test
    void countsEarlierWithdrawalsExceptFailedOnesAsAlreadyCommitted() {
        // Built first: a mock must not be set up in the middle of another when(...)
        List<Withdrawal> list = List.of(
                withdrawal("3000", Withdrawal.Status.SUCCESS, "2026-10-05T10:00:00Z"),
                withdrawal("1000", Withdrawal.Status.PENDING, "2026-10-30T10:00:00Z"),
                withdrawal("9000", Withdrawal.Status.FAILED, "2026-10-15T10:00:00Z"));
        when(repository.findByMosqueOrderByCreatedAtDesc(mosque)).thenReturn(list);

        WithdrawalFigures.Period period = figures.between(mosque, FROM, TO);

        assertEquals(0, new BigDecimal("4000").compareTo(period.committedBefore()));
        assertEquals(0, BigDecimal.ZERO.compareTo(period.sent()));
    }

    @Test
    void theStartOfThePeriodIsIncludedAndTheEndIsNot() {
        // Built first: a mock must not be set up in the middle of another when(...)
        List<Withdrawal> list = List.of(
                withdrawal("100", Withdrawal.Status.SUCCESS, "2026-11-01T00:00:00Z"),
                withdrawal("200", Withdrawal.Status.SUCCESS, "2026-12-01T00:00:00Z"));
        when(repository.findByMosqueOrderByCreatedAtDesc(mosque)).thenReturn(list);

        WithdrawalFigures.Period period = figures.between(mosque, FROM, TO);

        assertEquals(0, new BigDecimal("100").compareTo(period.sent()));
        assertEquals(1, period.sentCount());
    }
}