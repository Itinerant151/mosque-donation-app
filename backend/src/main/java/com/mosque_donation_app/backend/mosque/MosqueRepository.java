package com.mosque_donation_app.backend.mosque;

import com.mosque_donation_app.backend.user.User;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface MosqueRepository extends JpaRepository<Mosque, Long> {
    List<Mosque> findByStatus(MosqueStatus status);
    Optional<Mosque> findFirstByRepresentativeAndStatus(User representative, MosqueStatus status);
}