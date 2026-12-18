package com.mosque_donation_app.backend.message;

import com.mosque_donation_app.backend.mosque.Mosque;
import com.mosque_donation_app.backend.user.User;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ConversationRepository extends JpaRepository<Conversation, Long> {

    Optional<Conversation> findByDonorAndMosque(User donor, Mosque mosque);

    List<Conversation> findByDonorOrderByLastMessageAtDesc(User donor);

    List<Conversation> findByMosqueOrderByLastMessageAtDesc(Mosque mosque);
}