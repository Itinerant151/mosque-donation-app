package com.mosque_donation_app.backend.event;

import com.mosque_donation_app.backend.mosque.Mosque;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface EventRepository extends JpaRepository<Event, Long> {
    List<Event> findByMosque(Mosque mosque);
}