package com.mosque_donation_app.backend.message;

import com.mosque_donation_app.backend.campaign.Campaign;
import com.mosque_donation_app.backend.campaign.CampaignRepository;
import com.mosque_donation_app.backend.mosque.Mosque;
import com.mosque_donation_app.backend.mosque.MosqueRepository;
import com.mosque_donation_app.backend.mosque.MosqueStatus;
import com.mosque_donation_app.backend.user.Role;
import com.mosque_donation_app.backend.user.User;
import java.time.Duration;
import java.time.Instant;
import java.util.Comparator;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

// Donors write to mosques and mosque representatives reply. A donor starts a conversation;
// a mosque never starts one, so nobody receives messages they did not invite.
@CrossOrigin(origins = "http://localhost:8082")
@RestController
@RequestMapping("/api/messages")
public class MessageController {

    private static final int MAX_LENGTH = 1000;
    private static final Duration CHANGE_WINDOW = Duration.ofMinutes(15);

    private final ConversationRepository conversations;
    private final MessageRepository messages;
    private final MosqueRepository mosques;
    private final CampaignRepository campaigns;

    public MessageController(ConversationRepository conversations, MessageRepository messages,
                             MosqueRepository mosques, CampaignRepository campaigns) {
        this.conversations = conversations;
        this.messages = messages;
        this.mosques = mosques;
        this.campaigns = campaigns;
    }

    record MosqueItem(Long id, String name, String city, String country) {
    }

    // Either a mosque or a campaign (meaning the mosque behind it) must be given
    record StartRequest(Long mosqueId, Long campaignId) {
    }

    // name is the other side: the mosque for a donor, the donor for a mosque (never the email)
    // lastMine and lastStatus describe the newest message when you wrote it yourself
    record ConversationItem(Long id, String name, String lastMessage, Instant lastMessageAt,
                            long unread, boolean lastMine, String lastStatus) {
    }

    // status is SENT, DELIVERED or READ for your own messages, and null for the other side's
    record MessageItem(Long id, boolean mine, String body, Instant date, String status,
                       boolean edited, boolean deleted, boolean canChange) {
    }

    record ConversationView(Long id, String name, List<MessageItem> messages) {
    }

    record SendRequest(String body) {
    }

    record Unread(long count) {
    }

    // The approved mosques a donor can write to
    @GetMapping("/mosques")
    public List<MosqueItem> listMosques(@AuthenticationPrincipal User user) {
        if (!asDonor(user)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        }
        return mosques.findAll().stream()
                .filter(m -> m.getStatus() == MosqueStatus.APPROVED)
                .sorted(Comparator.comparing(
                        (Mosque m) -> m.getName() == null ? "" : m.getName(),
                        String.CASE_INSENSITIVE_ORDER))
                .map(m -> new MosqueItem(m.getId(), m.getName(), m.getCity(), m.getCountry()))
                .toList();
    }

    // Opens the donor's conversation with a mosque, creating it the first time
    @PostMapping("/conversations")
    public ConversationItem start(@RequestBody StartRequest request,
                                  @AuthenticationPrincipal User user) {
        if (!asDonor(user) || (request.mosqueId() == null && request.campaignId() == null)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        }
        Mosque mosque = (request.campaignId() != null
                ? campaigns.findById(request.campaignId()).map(Campaign::getMosque)
                : mosques.findById(request.mosqueId()))
                .filter(m -> m.getStatus() == MosqueStatus.APPROVED)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        Conversation conversation = conversations.findByDonorAndMosque(user, mosque)
                .orElseGet(() -> conversations.save(new Conversation(user, mosque)));
        return toItem(conversation, true);
    }

    // The logged-in person's conversations, newest first; empty ones are left out
    @GetMapping("/conversations")
    public List<ConversationItem> list(@AuthenticationPrincipal User user) {
        boolean donor = asDonor(user);
        List<Conversation> mine = myConversations(user, donor);
        markDelivered(mine, donor);
        return mine.stream()
                .map(c -> toItem(c, donor))
                .filter(item -> item.lastMessageAt() != null)
                .toList();
    }

    // Opening a conversation shows its messages and marks them as read
    @GetMapping("/conversations/{id}")
    public ConversationView open(@PathVariable Long id, @AuthenticationPrincipal User user) {
        boolean donor = asDonor(user);
        Conversation conversation = mine(id, user, donor);
        conversation.markRead(donor, Instant.now());
        conversations.save(conversation);
        List<MessageItem> items = messages
                .findByConversationOrderByCreatedAtAscIdAsc(conversation).stream()
                .map(m -> new MessageItem(m.getId(), m.isFromDonor() == donor, m.getBody(),
                        m.getCreatedAt(),
                        m.isFromDonor() == donor ? statusOf(m, conversation, donor) : null,
                        m.isEdited(), m.isDeleted(),
                        m.isFromDonor() == donor && changeable(m)))
                .toList();
        return new ConversationView(conversation.getId(), otherName(conversation, donor), items);
    }

    @PostMapping("/conversations/{id}/messages")
    @ResponseStatus(HttpStatus.CREATED)
    public MessageItem send(@PathVariable Long id, @RequestBody SendRequest request,
                            @AuthenticationPrincipal User user) {
        boolean donor = asDonor(user);
        Conversation conversation = mine(id, user, donor);
        String body = request.body() == null ? "" : request.body().trim();
        if (body.isEmpty() || body.length() > MAX_LENGTH) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        }
        Message message = messages.save(new Message(conversation, donor, body));
        conversation.touch(message.getCreatedAt());
        conversation.markRead(donor, message.getCreatedAt());
        conversations.save(conversation);
        return new MessageItem(message.getId(), true, message.getBody(), message.getCreatedAt(),
                "SENT", false, false, true);
    }

    @PutMapping("/conversations/{id}/messages/{messageId}")
    public void edit(@PathVariable Long id, @PathVariable Long messageId,
                     @RequestBody SendRequest request, @AuthenticationPrincipal User user) {
        Message message = ownRecent(id, messageId, user);
        String body = request.body() == null ? "" : request.body().trim();
        if (body.isEmpty() || body.length() > MAX_LENGTH) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        }
        message.edit(body);
        messages.save(message);
    }

    @DeleteMapping("/conversations/{id}/messages/{messageId}")
    public void delete(@PathVariable Long id, @PathVariable Long messageId,
                       @AuthenticationPrincipal User user) {
        Message message = ownRecent(id, messageId, user);
        message.delete();
        messages.save(message);
    }

    // A message this side wrote, in its own conversation, that can still be changed (409 if not)
    private Message ownRecent(Long id, Long messageId, User user) {
        boolean donor = asDonor(user);
        Conversation conversation = mine(id, user, donor);
        Message message = messages.findById(messageId)
                .filter(m -> m.getConversation().getId().equals(conversation.getId())
                        && m.isFromDonor() == donor)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        if (!changeable(message)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT);
        }
        return message;
    }

    private static boolean changeable(Message message) {
        return !message.isDeleted()
                && message.getCreatedAt().isAfter(Instant.now().minus(CHANGE_WINDOW));
    }

    // How many messages are waiting to be read, for the badge on the Messages button
    @GetMapping("/unread")
    public Unread unread(@AuthenticationPrincipal User user) {
        boolean donor = asDonor(user);
        List<Conversation> mine = myConversations(user, donor);
        // The app asks this every few seconds, so asking is what "delivers" new messages
        markDelivered(mine, donor);
        long count = mine.stream()
                .mapToLong(c -> unreadIn(c, donor))
                .sum();
        return new Unread(count);
    }

    // true for a donor, false for a mosque representative; anyone else is turned away
    private boolean asDonor(User user) {
        if (user.getRole() == Role.DONOR) {
            return true;
        }
        if (user.getRole() == Role.MOSQUE_ADMIN) {
            return false;
        }
        throw new ResponseStatusException(HttpStatus.FORBIDDEN);
    }

    // The mosque of the logged-in representative; anyone else is turned away
    private Mosque approvedMosque(User user) {
        return mosques.findFirstByRepresentativeAndStatus(user, MosqueStatus.APPROVED)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN));
    }

    private List<Conversation> myConversations(User user, boolean donor) {
        return donor
                ? conversations.findByDonorOrderByLastMessageAtDesc(user)
                : conversations.findByMosqueOrderByLastMessageAtDesc(approvedMosque(user));
    }

    // A conversation only its own donor or its own mosque can reach; anyone else gets 404
    private Conversation mine(Long id, User user, boolean donor) {
        Conversation conversation = conversations.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        boolean allowed = donor
                ? conversation.getDonor().getId().equals(user.getId())
                : conversation.getMosque().getId().equals(approvedMosque(user).getId());
        if (!allowed) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        }
        return conversation;
    }

    private ConversationItem toItem(Conversation conversation, boolean donor) {
        Message last = messages.findFirstByConversationOrderByCreatedAtDescIdDesc(conversation)
                .orElse(null);
        boolean lastMine = last != null && last.isFromDonor() == donor;
        return new ConversationItem(conversation.getId(), otherName(conversation, donor),
                last == null ? null
                        : last.isDeleted() ? "Message deleted" : preview(last.getBody()),
                last == null ? null : last.getCreatedAt(),
                unreadIn(conversation, donor),
                lastMine, lastMine ? statusOf(last, conversation, donor) : null);
    }

    private long unreadIn(Conversation conversation, boolean donor) {
        return donor
                ? messages.countByConversationAndFromDonorAndCreatedAtAfter(
                conversation, false, conversation.getDonorReadAt())
                : messages.countByConversationAndFromDonorAndCreatedAtAfter(
                conversation, true, conversation.getMosqueReadAt());
    }

    // What the other side has done with a message you wrote: SENT (it reached the server),
    // DELIVERED (their app received it) or READ (they opened the conversation)
    private static String statusOf(Message message, Conversation conversation, boolean donor) {
        Instant when = message.getCreatedAt();
        Instant readByOther = donor ? conversation.getMosqueReadAt() : conversation.getDonorReadAt();
        Instant deliveredToOther = donor
                ? conversation.getMosqueDeliveredAt() : conversation.getDonorDeliveredAt();
        if (!when.isAfter(readByOther)) {
            return "READ";
        }
        if (!when.isAfter(deliveredToOther)) {
            return "DELIVERED";
        }
        return "SENT";
    }

    // Marks the messages as received by this person's app, only when something is new
    private void markDelivered(List<Conversation> list, boolean donor) {
        Instant now = Instant.now();
        for (Conversation conversation : list) {
            Instant delivered = donor
                    ? conversation.getDonorDeliveredAt() : conversation.getMosqueDeliveredAt();
            if (conversation.getLastMessageAt().isAfter(delivered)) {
                conversation.markDelivered(donor, now);
                conversations.save(conversation);
            }
        }
    }

    private static String otherName(Conversation conversation, boolean donor) {
        return donor ? conversation.getMosque().getName() : conversation.getDonor().getName();
    }

    private static String preview(String body) {
        String flat = body.replaceAll("\\s+", " ");
        return flat.length() <= 80 ? flat : flat.substring(0, 80) + "...";
    }
}