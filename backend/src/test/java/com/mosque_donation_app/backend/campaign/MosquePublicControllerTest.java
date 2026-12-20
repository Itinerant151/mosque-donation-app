package com.mosque_donation_app.backend.campaign;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.mosque_donation_app.backend.donation.Donation;
import com.mosque_donation_app.backend.donation.DonationRepository;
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
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.web.server.ResponseStatusException;

class MosquePublicControllerTest {

    private final MosqueRepository mosques = mock(MosqueRepository.class);
    private final CampaignRepository campaigns = mock(CampaignRepository.class);
    private final CampaignUpdateRepository updates = mock(CampaignUpdateRepository.class);
    private final DonationRepository donations = mock(DonationRepository.class);
    private final MosquePublicController controller =
            new MosquePublicController(mosques, campaigns, updates, donations);

    private Mosque mosque;

    private Campaign campaign(long id, String title, String target) {
        Campaign result = new Campaign(title, "About " + title, new BigDecimal(target), mosque);
        ReflectionTestUtils.setField(result, "id", id);
        return result;
    }

    @BeforeEach
    void setUp() {
        User rep = new User("Imam", "imam@example.com", "hash", Role.MOSQUE_ADMIN);
        mosque = new Mosque("Central Mosque", "1 Secret Road", "Lagos", "Nigeria", rep, "Imam",
                "+2348011111111", "Musa", "+2348022222222");
        mosque.setStatus(MosqueStatus.APPROVED);
        ReflectionTestUtils.setField(mosque, "id", 10L);
        when(mosques.findById(10L)).thenReturn(Optional.of(mosque));

        when(donations.total(any(Campaign.class), any(Donation.Status.class)))
                .thenReturn(BigDecimal.ZERO);
        when(donations.offlineTotal(any(Campaign.class), any(Donation.Status.class)))
                .thenReturn(BigDecimal.ZERO);
    }

    @Test
    void theMosquePageShowsOnlyThePublicDetails() {
        MosquePublicController.MosquePage page = controller.page(10L);

        assertEquals(10L, page.id());
        assertEquals("Central Mosque", page.name());
        assertEquals("Lagos", page.city());
        assertEquals("Nigeria", page.country());
    }

    @Test
    void anUnknownOrUnapprovedMosqueIsNotFound() {
        assertEquals(404, assertThrows(ResponseStatusException.class,
                () -> controller.page(99L)).getStatusCode().value());

        mosque.setStatus(MosqueStatus.PENDING);
        assertEquals(404, assertThrows(ResponseStatusException.class,
                () -> controller.page(10L)).getStatusCode().value());
    }

    @Test
    void campaignsAreSplitIntoActiveAndPast() {
        Campaign running = campaign(1L, "Roof", "500000");
        Campaign reached = campaign(2L, "Wudu area", "100000");
        Campaign closedEarly = campaign(3L, "Carpets", "200000");
        closedEarly.setOpen(false);
        when(campaigns.findByMosqueOrderByIdDesc(mosque))
                .thenReturn(List.of(closedEarly, reached, running));
        when(donations.total(running, Donation.Status.SUCCESS)).thenReturn(new BigDecimal("150000"));
        when(donations.total(reached, Donation.Status.SUCCESS)).thenReturn(new BigDecimal("100000"));
        when(donations.total(closedEarly, Donation.Status.SUCCESS)).thenReturn(new BigDecimal("80000"));

        MosquePublicController.MosquePage page = controller.page(10L);

        assertEquals(1, page.active().size());
        assertEquals("Roof", page.active().get(0).title());
        assertEquals(2, page.past().size());
        assertEquals("CLOSED", page.past().get(0).status());
        assertEquals("Carpets", page.past().get(0).title());
        assertEquals("COMPLETED", page.past().get(1).status());
        assertEquals("Wudu area", page.past().get(1).title());
    }

    @Test
    void latestUpdatesCarryTheirCampaignTitle() {
        Campaign roof = campaign(1L, "Roof", "500000");
        when(updates.findTop10ByCampaign_MosqueOrderByCreatedAtDescIdDesc(mosque))
                .thenReturn(List.of(new CampaignUpdate(roof, "Work has started")));

        MosquePublicController.MosquePage page = controller.page(10L);

        assertEquals(1, page.updates().size());
        assertEquals("Roof", page.updates().get(0).campaign());
        assertEquals("Work has started", page.updates().get(0).body());
    }

    @Test
    void aMosqueWithNothingYetHasEmptyLists() {
        MosquePublicController.MosquePage page = controller.page(10L);

        assertEquals(0, page.active().size());
        assertEquals(0, page.past().size());
        assertEquals(0, page.updates().size());
    }
}