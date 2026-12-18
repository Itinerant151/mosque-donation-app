package com.mosque_donation_app.backend.message;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface MessageRepository extends JpaRepository<Message, Long> {

    List<Message> findByConversationOrderByCreatedAtAscIdAsc(Conversation conversation);

    Optional<Message> findFirstByConversationOrderByCreatedAtDescIdDesc(Conversation conversation);

    // Messages written by one side after a given moment: what the other side has not read
    long countByConversationAndFromDonorAndCreatedAtAfter(Conversation conversation,
                                                          boolean fromDonor, Instant after);
}