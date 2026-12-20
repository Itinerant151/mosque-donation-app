package com.mosque_donation_app.backend.campaign;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.mosque_donation_app.backend.mosque.Mosque;
import com.mosque_donation_app.backend.mosque.MosqueRepository;
import com.mosque_donation_app.backend.mosque.MosqueStatus;
import com.mosque_donation_app.backend.user.Role;
import com.mosque_donation_app.backend.user.User;
import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.function.Executable;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.web.server.ResponseStatusException;

class CampaignUpdateControllerTest {

    private final CampaignRepository campaigns = mock(CampaignRepository.class);
    private final CampaignUpdateRepository updates = mock(CampaignUpdateRepository.class);
    private final MosqueRepository mosques = mock(MosqueRepository.class);
    private final CampaignUpdateController controller =
            new CampaignUpdateController(campaigns, updates, mosques);

    private User donor;
    private User rep;      // representative of the mosque that owns the campaign
    private User otherRep; // representative of a different mosque
    private Mosque mosque;
    private Campaign campaign;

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
        donor = person(1L, "Ali", Role.DONOR);
        rep = person(3L, "Imam", Role.MOSQUE_ADMIN);
        otherRep = person(4L, "Other", Role.MOSQUE_ADMIN);
        mosque = approvedMosque(10L, "Central Mosque", rep);
        approvedMosque(11L, "Other Mosque", otherRep);

        campaign = new Campaign("Roof", "Fix the roof", new BigDecimal("500000"), mosque);
        ReflectionTestUtils.setField(campaign, "id", 5L);
        when(campaigns.findById(5L)).thenReturn(Optional.of(campaign));
        when(updates.save(any(CampaignUpdate.class))).thenAnswer(call -> call.getArgument(0));
    }

    @Test
    void theOwningMosquePostsAnUpdateThatIsTrimmedAndSaved() {
        CampaignUpdateController.UpdateItem item = controller.post(5L,
                new CampaignUpdateController.UpdateRequest("  The roof work has started  "), rep);

        assertEquals("The roof work has started", item.body());
        verify(updates).save(any(CampaignUpdate.class));
    }

    @Test
    void anUpdateCanBePostedOnAClosedCampaign() {
        campaign.setOpen(false);

        CampaignUpdateController.UpdateItem item = controller.post(5L,
                new CampaignUpdateController.UpdateRequest("Alhamdulillah, it is finished"), rep);

        assertEquals("Alhamdulillah, it is finished", item.body());
    }

    @Test
    void anotherMosqueCannotPostOnThisCampaign() {
        assertEquals(404, statusOf(() -> controller.post(5L,
                new CampaignUpdateController.UpdateRequest("Hello"), otherRep)));
        verify(updates, never()).save(any(CampaignUpdate.class));
    }

    @Test
    void donorsCannotPost() {
        assertEquals(403, statusOf(() -> controller.post(5L,
                new CampaignUpdateController.UpdateRequest("Hello"), donor)));
        verify(updates, never()).save(any(CampaignUpdate.class));
    }

    @Test
    void aMosqueAccountWithoutAnApprovedMosqueCannotPost() {
        User unapproved = person(6L, "Pending", Role.MOSQUE_ADMIN);

        assertEquals(403, statusOf(() -> controller.post(5L,
                new CampaignUpdateController.UpdateRequest("Hello"), unapproved)));
    }

    @Test
    void emptyAndTooLongUpdatesAreRefused() {
        assertEquals(400, statusOf(() -> controller.post(5L,
                new CampaignUpdateController.UpdateRequest("   "), rep)));
        assertEquals(400, statusOf(() -> controller.post(5L,
                new CampaignUpdateController.UpdateRequest(null), rep)));
        assertEquals(400, statusOf(() -> controller.post(5L,
                new CampaignUpdateController.UpdateRequest("x".repeat(1001)), rep)));
        verify(updates, never()).save(any(CampaignUpdate.class));
    }

    @Test
    void anUnknownCampaignIsNotFound() {
        assertEquals(404, statusOf(() -> controller.post(99L,
                new CampaignUpdateController.UpdateRequest("Hello"), rep)));
        assertEquals(404, statusOf(() -> controller.list(99L)));
    }

    @Test
    void anyoneCanReadTheUpdatesNewestFirst() {
        CampaignUpdate newer = new CampaignUpdate(campaign, "Second note");
        CampaignUpdate older = new CampaignUpdate(campaign, "First note");
        when(updates.findByCampaignOrderByCreatedAtDescIdDesc(campaign))
                .thenReturn(List.of(newer, older));

        List<CampaignUpdateController.UpdateItem> items = controller.list(5L);

        assertEquals(2, items.size());
        assertEquals("Second note", items.get(0).body());
        assertEquals("First note", items.get(1).body());
    }

    @Test
    void updatesOfAnUnapprovedMosqueAreNotShown() {
        mosque.setStatus(MosqueStatus.PENDING);

        assertEquals(404, statusOf(() -> controller.list(5L)));
    }
}