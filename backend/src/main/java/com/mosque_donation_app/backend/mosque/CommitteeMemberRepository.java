package com.mosque_donation_app.backend.mosque;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CommitteeMemberRepository extends JpaRepository<CommitteeMember, Long> {
    List<CommitteeMember> findByMosqueOrderByIdAsc(Mosque mosque);

    long countByMosque(Mosque mosque);
}