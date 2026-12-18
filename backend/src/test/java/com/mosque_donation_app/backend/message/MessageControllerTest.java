package com.mosque_donation_app.backend.message;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.mosque_donation_app.backend.campaign.Campaign;
import com.mosque_donation_app.backend.campaign.CampaignRepository;
import com.mosque_donation_app.backend.mosque.Mosque;
import com.mosque_donation_app.backend.mosque.MosqueRepository;
import com.mosque_donation_app.backend.mosque.MosqueStatus;
import com.mosque_donation_app.backend.user.Role;
import com.mosque_donation_app.backend.user.User;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.function.Executable;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.web.server.ResponseStatusException;

class MessageControllerTest {

    private final ConversationRepository conversations = mock(ConversationRepository.class);
    private final MessageRepository messages = mock(MessageRepository.class);
    private final MosqueRepository mosques = mock(MosqueRepository.class);
    private final CampaignRepository campaigns = mock(CampaignRepository.class);
    private final MessageController controller =
            new MessageController(conversations, messages, mosques, campaigns);

    private User ali;      // the donor in the conversation
    private User sodiq;    // another donor
    private User rep;      // representative of the mosque in the conversation
    private User otherRep; // representative of a different mosque
    private Mosque mosque;
    private Conversation conversation;

    private static User person(long id, String name, Role role) {
        User user = new User(name, name.toLowerCase() + "@example.com", "hash", role);
        ReflectionTestUtils.setField(user, "id", id);
        return user;
    }

    private Mosque approvedMosque(long id, String name, User representative) {
        Mosque result = new Mosque(name, "1 Road", "Lagos", "Nigeria", representative, "Imam",
                "+2348011111111", "Musa", "+2348022222222");
        result.setStatus(MosqueStatus.APPROVED);
        ReflectionTestUtils.setField(result, "id", id);
        when(mosques.findFirstByRepresentativeAndStatus(representative, MosqueStatus.APPROVED))
                .thenReturn(Optional.of(result));
        return result;
    }

    private static int statusOf(Executable call) {
        return assertThrows(ResponseStatusException.class, call).getStatusCode().value();
    }

    @BeforeEach
    void setUp() {
        ali = person(1L, "Ali", Role.DONOR);
        sodiq = person(2L, "Sodiq", Role.DONOR);
        rep = person(3L, "Imam", Role.MOSQUE_ADMIN);
        otherRep = person(4L, "Other", Role.MOSQUE_ADMIN);
        mosque = approvedMosque(10L, "Central Mosque", rep);
        approvedMosque(11L, "Other Mosque", otherRep);

        conversation = new Conversation(ali, mosque);
        ReflectionTestUtils.setField(conversation, "id", 100L);
        when(conversations.findById(100L)).thenReturn(Optional.of(conversation));
        when(messages.save(any(Message.class))).thenAnswer(call -> call.getArgument(0));
    }

    @Test
    void theDonorAndTheMosqueCanOpenTheirConversation() {
        assertEquals("Central Mosque", controller.open(100L, ali).name());
        assertEquals("Ali", controller.open(100L, rep).name());
    }

    @Test
    void everyoneElseGetsNotFound() {
        assertEquals(404, statusOf(() -> controller.open(100L, sodiq)));
        assertEquals(404, statusOf(() -> controller.open(100L, otherRep)));
        assertEquals(404, statusOf(() ->
                controller.send(100L, new MessageController.SendRequest("hi"), sodiq)));
    }

    @Test
    void generalAdminsCannotUseMessages() {
        User admin = person(9L, "Admin", Role.GENERAL_ADMIN);

        assertEquals(403, statusOf(() -> controller.list(admin)));
        assertEquals(403, statusOf(() -> controller.unread(admin)));
    }

    @Test
    void aDonorSendsAMessageThatIsTrimmedAndSaved() {
        MessageController.MessageItem sent =
                controller.send(100L, new MessageController.SendRequest("  Salam, a question  "), ali);

        assertEquals("Salam, a question", sent.body());
        assertTrue(sent.mine());
        verify(conversations).save(conversation);
    }

    @Test
    void emptyAndTooLongMessagesAreRefused() {
        assertEquals(400, statusOf(() ->
                controller.send(100L, new MessageController.SendRequest("   "), ali)));
        assertEquals(400, statusOf(() ->
                controller.send(100L, new MessageController.SendRequest(null), ali)));
        assertEquals(400, statusOf(() -> controller.send(100L,
                new MessageController.SendRequest("x".repeat(1001)), ali)));
    }

    @Test
    void aDonorStartsAConversationFromACampaign() {
        Campaign campaign = mock(Campaign.class);
        when(campaign.getMosque()).thenReturn(mosque);
        when(campaigns.findById(5L)).thenReturn(Optional.of(campaign));
        when(conversations.save(any(Conversation.class))).thenAnswer(call -> call.getArgument(0));

        MessageController.ConversationItem item =
                controller.start(new MessageController.StartRequest(null, 5L), ali);

        assertEquals("Central Mosque", item.name());
        verify(conversations).save(any(Conversation.class));
    }

    @Test
    void youCannotStartWithAnUnapprovedMosqueOrNothing() {
        mosque.setStatus(MosqueStatus.PENDING);
        when(mosques.findById(10L)).thenReturn(Optional.of(mosque));

        assertEquals(404, statusOf(() ->
                controller.start(new MessageController.StartRequest(10L, null), ali)));
        assertEquals(400, statusOf(() ->
                controller.start(new MessageController.StartRequest(null, null), ali)));
    }

    @Test
    void mosquesCannotStartConversations() {
        assertEquals(400, statusOf(() ->
                controller.start(new MessageController.StartRequest(10L, null), rep)));
    }

    @Test
    void unreadMessagesAreCountedForTheBadge() {
        when(conversations.findByDonorOrderByLastMessageAtDesc(ali))
                .thenReturn(List.of(conversation));
        when(messages.countByConversationAndFromDonorAndCreatedAtAfter(
                conversation, false, Instant.EPOCH)).thenReturn(3L);

        assertEquals(3L, controller.unread(ali).count());
    }

    @Test
    void aMessageGoesFromSentToDeliveredToRead() {
        MessageController.MessageItem sent =
                controller.send(100L, new MessageController.SendRequest("Salam"), ali);
        assertEquals("SENT", sent.status());

        Message stored = new Message(conversation, true, "Salam");
        when(messages.findByConversationOrderByCreatedAtAscIdAsc(conversation))
                .thenReturn(List.of(stored));
        assertEquals("SENT", controller.open(100L, ali).messages().get(0).status());

        // the mosque's app checks for new messages
        when(conversations.findByMosqueOrderByLastMessageAtDesc(mosque))
                .thenReturn(List.of(conversation));
        controller.unread(rep);
        assertEquals("DELIVERED", controller.open(100L, ali).messages().get(0).status());

        // the mosque opens the conversation
        controller.open(100L, rep);
        assertEquals("READ", controller.open(100L, ali).messages().get(0).status());
    }

    @Test
    void theOtherSidesMessagesHaveNoStatus() {
        Message theirs = new Message(conversation, false, "Wa alaykum salam");
        when(messages.findByConversationOrderByCreatedAtAscIdAsc(conversation))
                .thenReturn(List.of(theirs));

        MessageController.MessageItem item = controller.open(100L, ali).messages().get(0);

        assertEquals(false, item.mine());
        assertEquals(null, item.status());
    }

    @Test
    void theListShowsTheStatusOfYourLastMessage() {
        Message mine = new Message(conversation, true, "Salam");
        when(messages.findFirstByConversationOrderByCreatedAtDescIdDesc(conversation))
                .thenReturn(Optional.of(mine));
        when(conversations.findByDonorOrderByLastMessageAtDesc(ali))
                .thenReturn(List.of(conversation));

        MessageController.ConversationItem item = controller.list(ali).get(0);

        assertTrue(item.lastMine());
        assertEquals("SENT", item.lastStatus());
    }
}