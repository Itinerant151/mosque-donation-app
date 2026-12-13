package com.mosque_donation_app.backend.mosque;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface MosqueRepository extends JpaRepository<Mosque, Long> {
    List<Mosque> findByStatus(MosqueStatus status);
}