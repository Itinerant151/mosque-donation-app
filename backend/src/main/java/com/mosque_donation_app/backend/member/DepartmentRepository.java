package com.mosque_donation_app.backend.member;

import com.mosque_donation_app.backend.mosque.Mosque;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface DepartmentRepository extends JpaRepository<Department, Long> {
    List<Department> findByMosqueOrderByNameAsc(Mosque mosque);

    boolean existsByMosqueAndNameIgnoreCase(Mosque mosque, String name);

    long countByMosque(Mosque mosque);
}