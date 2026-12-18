package com.mosque_donation_app.backend.payout;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import org.junit.jupiter.api.Test;

class BankAccountTest {

    @Test
    void anAccountStartsUnconfirmedAndCanBeConfirmedAndUnlocked() {
        BankAccount account = new BankAccount(null);
        account.set("Zenith Bank", "057", "1000000001", "ALI MUSA", "RCP_1");
        assertFalse(account.isVerified());

        account.verify();
        assertTrue(account.isVerified());

        account.unlock();
        assertFalse(account.isVerified());
    }

    @Test
    void newDetailsMustBeConfirmedAgain() {
        BankAccount account = new BankAccount(null);
        account.set("Zenith Bank", "057", "1000000001", "ALI MUSA", "RCP_1");
        account.verify();

        account.set("GTBank", "058", "2000000002", "OTHER NAME", "RCP_2");

        assertFalse(account.isVerified());
    }
}