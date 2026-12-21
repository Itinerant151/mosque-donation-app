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

    // Only the mosques this person registered as representative (the Imam's account)
    List<Mosque> findByRepresentativeAndStatus(User representative, MosqueStatus status);

    // The mosques this account acts for: the one it represents, or the one whose committee it
    // sits on
    @Query("select m from Mosque m where m.status = ?2 and (m.representative = ?1 "
            + "or exists (select c.id from CommitteeMember c where c.user = ?1 and c.mosque = m)) "
            + "order by m.id")
    List<Mosque> actingFor(User user, MosqueStatus status);

    // The name is kept so that every controller that already calls it also works for the
    // committee member's account: it now finds the mosque the account acts for
    default Optional<Mosque> findFirstByRepresentativeAndStatus(User user, MosqueStatus status) {
        return actingFor(user, status).stream().findFirst();
    }

    // Locks this mosque's row until the surrounding transaction ends, so that two
    // withdrawals made at the same moment are handled one after the other
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select m from Mosque m where m.id = ?1")
    Optional<Mosque> lockById(Long id);
}