package com.helpdesk.modules.intake.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.helpdesk.modules.intake.entity.OutboxEvent;
import com.helpdesk.modules.intake.entity.OutboxPublishStatus;
import com.helpdesk.modules.intake.event.TicketCreatedOutboxEvent;
import com.helpdesk.modules.intake.repository.OutboxEventRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.test.util.ReflectionTestUtils;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class OutboxDispatcherWorkerTest {

    @Mock private OutboxEventRepository outboxEventRepository;
    @Mock private ApplicationEventPublisher eventPublisher;

    private OutboxDispatcherWorker worker;
    private final Instant fixedNow = Instant.parse("2026-11-22T02:00:00Z");

    @BeforeEach
    void setUp() {
        worker = new OutboxDispatcherWorker(
                outboxEventRepository,
                eventPublisher,
                new ObjectMapper(),
                Clock.fixed(fixedNow, ZoneOffset.UTC)
        );
    }

    @Test
    @DisplayName("ISS-03: Lỗi ở 1 outbox event chỉ đẩy retry backoff event đó, không chặn các event khác trong batch")
    void singleFailureSchedulesRetryWithoutBlockingRemainingBatch() {
        OutboxEvent failing = new OutboxEvent(
                "TICKET", 101L, "TicketCreated",
                "{\"ticketId\":101,\"ticketCode\":\"HD-2026-0101\",\"createdAt\":\"2026-11-22T01:59:00Z\"}",
                fixedNow.minusSeconds(60)
        );
        ReflectionTestUtils.setField(failing, "id", 1L);

        OutboxEvent succeeding = new OutboxEvent(
                "TICKET", 102L, "TicketCreated",
                "{\"ticketId\":102,\"ticketCode\":\"HD-2026-0102\",\"createdAt\":\"2026-11-22T01:59:30Z\"}",
                fixedNow.minusSeconds(30)
        );
        ReflectionTestUtils.setField(succeeding, "id", 2L);

        when(outboxEventRepository.lockClaimableBatch(any(Instant.class), anyInt()))
                .thenReturn(List.of(failing, succeeding));
        when(outboxEventRepository.findById(1L)).thenReturn(Optional.of(failing));
        when(outboxEventRepository.findById(2L)).thenReturn(Optional.of(succeeding));
        when(outboxEventRepository.save(any(OutboxEvent.class))).thenAnswer(inv -> inv.getArgument(0));

        doAnswer(inv -> {
            TicketCreatedOutboxEvent ev = inv.getArgument(0);
            if (ev.ticketId().equals(101L)) {
                throw new RuntimeException("Transient AI error");
            }
            return null;
        }).when(eventPublisher).publishEvent(any(TicketCreatedOutboxEvent.class));

        worker.pollAndDispatch();

        assertThat(failing.getPublishStatus()).isEqualTo(OutboxPublishStatus.PENDING);
        assertThat(failing.getRetryCount()).isEqualTo(1);
        assertThat(failing.getNextRetryAt()).isEqualTo(fixedNow.plusSeconds(10));
        assertThat(failing.getLockedUntil()).isNull();

        assertThat(succeeding.getPublishStatus()).isEqualTo(OutboxPublishStatus.PUBLISHED);
        assertThat(succeeding.getPublishedAt()).isEqualTo(fixedNow);
        assertThat(succeeding.getLockedUntil()).isNull();
    }

    @Test
    @DisplayName("ISS-03: Event lỗi chạm MAX_RETRIES (lần thứ 5) chuyển sang FAILED")
    void fifthFailureMarksOutboxEventFailed() {
        OutboxEvent failing = new OutboxEvent(
                "TICKET", 103L, "TicketCreated",
                "{\"ticketId\":103,\"ticketCode\":\"HD-2026-0103\",\"createdAt\":\"2026-11-22T01:59:00Z\"}",
                fixedNow.minusSeconds(300)
        );
        ReflectionTestUtils.setField(failing, "id", 3L);
        ReflectionTestUtils.setField(failing, "retryCount", 4);

        when(outboxEventRepository.lockClaimableBatch(any(Instant.class), anyInt()))
                .thenReturn(List.of(failing));
        when(outboxEventRepository.findById(3L)).thenReturn(Optional.of(failing));
        when(outboxEventRepository.save(any(OutboxEvent.class))).thenAnswer(inv -> inv.getArgument(0));
        doAnswer(inv -> {
            throw new RuntimeException("Permanent error");
        }).when(eventPublisher).publishEvent(any(TicketCreatedOutboxEvent.class));

        worker.pollAndDispatch();

        assertThat(failing.getPublishStatus()).isEqualTo(OutboxPublishStatus.FAILED);
        assertThat(failing.getRetryCount()).isEqualTo(5);
        assertThat(failing.getNextRetryAt()).isNull();
    }
}
