package com.mosque_donation_app.backend.event;

import com.mosque_donation_app.backend.mosque.*;
import com.mosque_donation_app.backend.user.User;
import java.time.*;
import java.util.Comparator;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@CrossOrigin(origins = "http://localhost:8082")
@RestController
public class EventController {

    private final EventRepository events;
    private final MosqueRepository mosques;
    private final MosqueAccess access;

    public EventController(EventRepository events, MosqueRepository mosques, MosqueAccess access) {
        this.events = events;
        this.mosques = mosques;
        this.access = access;
    }

    record EventRequest(String title, String type, Instant startsAt, String zone, String venue,
                        String notes, boolean weekly) {
    }

    record Item(Long id, String title, String type, Instant startsAt, String venue, String notes,
                boolean weekly, boolean cancelled) {
    }

    // Anyone may see the upcoming events of an approved mosque
    @GetMapping("/api/mosques/{mosqueId}/events")
    public List<Item> upcoming(@PathVariable Long mosqueId) {
        Mosque mosque = mosques.findById(mosqueId)
                .filter(m -> m.getStatus() == MosqueStatus.APPROVED)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        return list(mosque);
    }

    @GetMapping("/api/events/mine")
    public List<Item> mine(@AuthenticationPrincipal User user) {
        return list(access.approvedMosque(user));
    }

    @PostMapping("/api/events")
    @ResponseStatus(HttpStatus.CREATED)
    public Item create(@RequestBody EventRequest request, @AuthenticationPrincipal User user) {
        return save(new Event(access.approvedMosque(user)), request);
    }

    @PutMapping("/api/events/{id}")
    public Item edit(@PathVariable Long id, @RequestBody EventRequest request,
                     @AuthenticationPrincipal User user) {
        return save(own(id, user), request);
    }

    @PostMapping("/api/events/{id}/cancel")
    public Item cancel(@PathVariable Long id, @AuthenticationPrincipal User user) {
        Event event = own(id, user);
        event.cancel();
        return toItem(events.save(event));
    }

    private Event own(Long id, User user) {
        Mosque mosque = access.approvedMosque(user);
        return events.findById(id)
                .filter(e -> e.getMosque().getId().equals(mosque.getId()))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
    }

    private Item save(Event event, EventRequest r) {
        if (blank(r.title()) || r.title().length() > 100 || blank(r.type()) || r.type().length() > 30
                || r.startsAt() == null || long_(r.venue()) || long_(r.notes())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        }
        String zone;
        try {
            zone = ZoneId.of(r.zone()).getId();
        } catch (RuntimeException e) {
            zone = "Africa/Lagos";
        }
        event.set(r.title().trim(), r.type().trim(), r.startsAt(), zone, r.venue(), r.notes(),
                r.weekly());
        return toItem(events.save(event));
    }

    // Events that have not finished (three hours after the start), soonest first
    private List<Item> list(Mosque mosque) {
        Instant cutoff = Instant.now().minus(Duration.ofHours(3));
        return events.findByMosque(mosque).stream()
                .map(EventController::toItem)
                .filter(i -> i.startsAt().isAfter(cutoff))
                .sorted(Comparator.comparing(Item::startsAt))
                .toList();
    }

    // A weekly event is shown at its next date, at the same clock time in its own time zone
    private static Item toItem(Event e) {
        Instant when = e.getStartsAt();
        if (e.isWeekly()) {
            Instant cutoff = Instant.now().minus(Duration.ofHours(3));
            ZonedDateTime next = when.atZone(ZoneId.of(e.getZone()));
            ZonedDateTime first = next;
            for (int week = 1; !next.toInstant().isAfter(cutoff); week++) {
                next = first.plusWeeks(week);
            }
            when = next.toInstant();
        }
        return new Item(e.getId(), e.getTitle(), e.getType(), when, e.getVenue(), e.getNotes(),
                e.isWeekly(), e.isCancelled());
    }

    private static boolean blank(String text) {
        return text == null || text.isBlank();
    }

    private static boolean long_(String text) {
        return text != null && text.length() > 255;
    }
}