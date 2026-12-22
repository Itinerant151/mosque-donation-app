package com.mosque_donation_app.backend.payout;

import com.mosque_donation_app.backend.mosque.Mosque;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import org.springframework.stereotype.Component;

// What a mosque's withdrawals add up to in a period, for the monthly report
@Component
public class WithdrawalFigures {

    // sent: money that reached the bank in the period (and how many withdrawals that was);
    // pending: withdrawals of the period still being processed;
    // committedBefore: everything withdrawn or being withdrawn before the period began
    public record Period(BigDecimal sent, long sentCount, BigDecimal pending,
                         BigDecimal committedBefore) {
    }

    private final WithdrawalRepository withdrawals;

    public WithdrawalFigures(WithdrawalRepository withdrawals) {
        this.withdrawals = withdrawals;
    }

    // The period starts at from (included) and ends at to (not included)
    public Period between(Mosque mosque, Instant from, Instant to) {
        BigDecimal sent = BigDecimal.ZERO;
        BigDecimal pending = BigDecimal.ZERO;
        BigDecimal before = BigDecimal.ZERO;
        long count = 0;
        List<Withdrawal> all = withdrawals.findByMosqueOrderByCreatedAtDesc(mosque);
        for (Withdrawal w : all) {
            Instant when = w.getCreatedAt();
            boolean failed = w.getStatus() == Withdrawal.Status.FAILED;
            if (when.isBefore(from)) {
                if (!failed) {
                    before = before.add(w.getAmount());
                }
            } else if (when.isBefore(to)) {
                if (w.getStatus() == Withdrawal.Status.SUCCESS) {
                    sent = sent.add(w.getAmount());
                    count++;
                } else if (w.getStatus() == Withdrawal.Status.PENDING) {
                    pending = pending.add(w.getAmount());
                }
            }
        }
        return new Period(sent, count, pending, before);
    }
}