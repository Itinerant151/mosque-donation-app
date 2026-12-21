package com.mosque_donation_app.backend.member;

import com.mosque_donation_app.backend.mosque.Mosque;
import com.mosque_donation_app.backend.user.User;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface MembershipRepository extends JpaRepository<Membership, Long> {
    Optional<Membership> findByUserAndMosque(User user, Mosque mosque);

    List<Membership> findByUserOrderByJoinedAtDesc(User user);

    List<Membership> findByMosqueOrderByJoinedAtDesc(Mosque mosque);

    long countByDepartment(Department department);
}