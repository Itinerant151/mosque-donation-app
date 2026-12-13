package com.mosque_donation_app.backend.campaign;

import java.math.BigDecimal;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

@CrossOrigin(origins = "http://localhost:8082")
@RestController
@RequestMapping("/api/campaigns")
public class CampaignController {

    private final CampaignRepository repository;

    public CampaignController(CampaignRepository repository) {
        this.repository = repository;
    }

    record NewCampaign(String title, String description, BigDecimal targetAmount) {
    }

    @GetMapping
    public List<Campaign> list() {
        return repository.findAll();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public Campaign create(@RequestBody NewCampaign request) {
        return repository.save(new Campaign(
                request.title(), request.description(), request.targetAmount()));
    }
}