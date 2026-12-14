package com.mosque_donation_app.backend.donation;

import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface DonationRepository extends JpaRepository<Donation, Long> {
    Optional<Donation> findByReference(String reference);
}