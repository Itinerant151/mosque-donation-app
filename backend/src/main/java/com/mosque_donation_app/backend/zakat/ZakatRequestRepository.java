package com.mosque_donation_app.backend.zakat;

import com.mosque_donation_app.backend.mosque.Mosque;
import com.mosque_donation_app.backend.user.User;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ZakatRequestRepository extends JpaRepository<ZakatRequest, Long> {
    List<ZakatRequest> findByDonorOrderByCreatedAtDesc(User donor);

    List<ZakatRequest> findByMosqueOrderByCreatedAtDesc(Mosque mosque);

    long countByDonorAndStatus(User donor, ZakatRequest.Status status);
}