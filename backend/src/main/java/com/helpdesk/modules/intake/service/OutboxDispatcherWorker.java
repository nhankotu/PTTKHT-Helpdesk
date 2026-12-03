package com.helpdesk.modules.intake.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.helpdesk.modules.intake.entity.OutboxEvent;
import com.helpdesk.modules.intake.event.TicketCreatedOutboxEvent;
import com.helpdesk.modules.intake.repository.OutboxEventRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Clock;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

/**
 * Transactional Outbox Worker:
 * 1) Claim batch ngắn trong transaction riêng (PROCESSING + locked_until lease) bằng FOR UPDATE SKIP LOCKED.
 * 2) Dispatch từng sự kiện ngoài transaction dài để không giữ lock/connection DB trong lúc gọi AI.
 * 3) Cập nhật trạng thái PUBLISHED hoặc retry backoff trong transaction REQUIRES_NEW độc lập từng event (chống PIT-003).
 */
@Component
public class OutboxDispatcherWorker {

    private static final Logger log = LoggerFactory.getLogger(OutboxDispatcherWorker.class);
    private static final int BATCH_SIZE = 20;
    private static final int MAX_RETRIES = 5;
    private static final long LEASE_SECONDS = 120L;
    private static final long BASE_BACKOFF_SECONDS = 10L;

    private record ClaimedOutbox(Long id, String eventType, String payload, int retryCount) {
    }

    private final OutboxEventRepository outboxEventRepository;
    private final ApplicationEventPublisher eventPublisher;
    private final ObjectMapper objectMapper;
    private final Clock clock;
    private final TransactionTemplate txRequiresNew;

    public OutboxDispatcherWorker(
            OutboxEventRepository outboxEventRepository,
            ApplicationEventPublisher eventPublisher,
            ObjectMapper objectMapper,
            Clock clock
    ) {
        this.outboxEventRepository = outboxEventRepository;
        this.eventPublisher = eventPublisher;
        this.objectMapper = objectMapper;
        this.clock = clock;
        this.txRequiresNew = null;
    }

    @Autowired
    public OutboxDispatcherWorker(
            OutboxEventRepository outboxEventRepository,
            ApplicationEventPublisher eventPublisher,
            ObjectMapper objectMapper,
            Clock clock,
            ObjectProvider<PlatformTransactionManager> txManagerProvider
    ) {
        this.outboxEventRepository = outboxEventRepository;
        this.eventPublisher = eventPublisher;
        this.objectMapper = objectMapper;
        this.clock = clock;
        PlatformTransactionManager txManager = txManagerProvider != null ? txManagerProvider.getIfAvailable() : null;
        if (txManager != null) {
            TransactionTemplate template = new TransactionTemplate(txManager);
            template.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
            this.txRequiresNew = template;
        } else {
            this.txRequiresNew = null;
        }
    }

    @Scheduled(fixedDelayString = "${app.outbox.poll-ms:3000}")
    public void pollAndDispatch() {
        List<ClaimedOutbox> claimed = runInNewTx(this::claimBatch);
        if (claimed == null || claimed.isEmpty()) {
            return;
        }

        for (ClaimedOutbox item : claimed) {
            try {
                dispatchEvent(item);
                runInNewTx(() -> {
                    outboxEventRepository.findById(item.id()).ifPresent(ev -> {
                        ev.markPublished(Instant.now(clock));
                        outboxEventRepository.save(ev);
                    });
                    return null;
                });
            } catch (Exception ex) {
                log.error("Failed to dispatch outbox event id={}: {}", item.id(), ex.getMessage());
                runInNewTx(() -> {
                    outboxEventRepository.findById(item.id()).ifPresent(ev -> {
                        boolean markFailed = ev.getRetryCount() + 1 >= MAX_RETRIES;
                        long backoffSec = BASE_BACKOFF_SECONDS * (1L << Math.min(ev.getRetryCount(), 6));
                        Instant retryAt = Instant.now(clock).plusSeconds(backoffSec);
                        ev.scheduleRetry(retryAt, markFailed);
                        outboxEventRepository.save(ev);
                    });
                    return null;
                });
            }
        }
    }

    private List<ClaimedOutbox> claimBatch() {
        Instant now = Instant.now(clock);
        Instant leaseUntil = now.plusSeconds(LEASE_SECONDS);
        List<OutboxEvent> batch = outboxEventRepository.lockClaimableBatch(now, BATCH_SIZE);
        List<ClaimedOutbox> claimed = new ArrayList<>(batch.size());
        for (OutboxEvent event : batch) {
            event.markProcessing(leaseUntil);
            outboxEventRepository.save(event);
            claimed.add(new ClaimedOutbox(event.getId(), event.getEventType(), event.getPayload(), event.getRetryCount()));
        }
        return claimed;
    }

    private void dispatchEvent(ClaimedOutbox item) throws Exception {
        if ("TicketCreated".equals(item.eventType())) {
            Instant now = Instant.now(clock);
            JsonNode node = objectMapper.readTree(item.payload());
            Long ticketId = node.get("ticketId").asLong();
            String ticketCode = node.path("ticketCode").asText("");
            Instant createdAt = Instant.parse(node.path("createdAt").asText(now.toString()));
            eventPublisher.publishEvent(new TicketCreatedOutboxEvent(item.id(), ticketId, ticketCode, createdAt));
        }
    }

    private <T> T runInNewTx(java.util.function.Supplier<T> action) {
        if (txRequiresNew != null) {
            return txRequiresNew.execute(status -> action.get());
        }
        return action.get();
    }
}
