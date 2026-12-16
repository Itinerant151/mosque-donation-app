package com.mosque_donation_app.backend.mosque;

import com.mosque_donation_app.backend.user.User;
import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

public interface MosqueRepository extends JpaRepository<Mosque, Long> {
    List<Mosque> findByStatus(MosqueStatus status);
    Optional<Mosque> findFirstByRepresentativeAndStatus(User representative, MosqueStatus status);

    // Locks this mosque's row until the surrounding transaction ends, so that two
    // withdrawals made at the same moment are handled one after the other
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select m from Mosque m where m.id = ?1")
    Optional<Mosque> lockById(Long id);
}