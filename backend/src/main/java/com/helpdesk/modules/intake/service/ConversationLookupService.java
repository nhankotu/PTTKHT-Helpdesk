package com.helpdesk.modules.intake.service;

import com.helpdesk.modules.intake.repository.ConversationRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Optional;

@Service
public class ConversationLookupService {
    public record Route(Long channelAccountId, String externalThreadId) {}
    private final ConversationRepository repository;
    public ConversationLookupService(ConversationRepository repository) { this.repository = repository; }

    @Transactional(readOnly = true)
    public Optional<Route> findRoute(Long id) {
        return id == null ? Optional.empty() : repository.findById(id)
                .map(c -> new Route(c.getChannelAccountId(), c.getExternalThreadId()));
    }
}
