package com.helpdesk.modules.sla.service;

import com.helpdesk.common.config.SchedulerLockService;
import com.helpdesk.common.dto.PageResponse;
import com.helpdesk.common.exception.BusinessException;
import com.helpdesk.common.exception.ErrorCode;
import com.helpdesk.common.security.HelpdeskUserPrincipal;
import com.helpdesk.modules.identity.entity.AppUser;
import com.helpdesk.modules.identity.service.IdentityDirectoryService;
import com.helpdesk.modules.intake.event.TicketCreatedOutboxEvent;
import com.helpdesk.modules.sla.dto.SlaDtos.EscalationActionCreateRequest;
import com.helpdesk.modules.sla.dto.SlaDtos.EscalationActionDto;
import com.helpdesk.modules.sla.dto.SlaDtos.SlaEventDto;
import com.helpdesk.modules.sla.dto.SlaDtos.SlaPauseDto;
import com.helpdesk.modules.sla.dto.SlaDtos.SlaPolicyCreateRequest;
import com.helpdesk.modules.sla.dto.SlaDtos.SlaPolicyDto;
import com.helpdesk.modules.sla.dto.SlaDtos.SlaTargetCreateRequest;
import com.helpdesk.modules.sla.dto.SlaDtos.SlaTargetDto;
import com.helpdesk.modules.sla.dto.SlaDtos.TicketSlaDetailDto;
import com.helpdesk.modules.sla.entity.EscalationAction;
import com.helpdesk.modules.sla.entity.SlaEvent;
import com.helpdesk.modules.sla.entity.SlaEventType;
import com.helpdesk.modules.sla.entity.SlaMetric;
import com.helpdesk.modules.sla.entity.SlaPause;
import com.helpdesk.modules.sla.entity.SlaPauseReason;
import com.helpdesk.modules.sla.entity.SlaPolicy;
import com.helpdesk.modules.sla.entity.SlaPolicyTarget;
import com.helpdesk.modules.sla.entity.SlaTrackingStatus;
import com.helpdesk.modules.sla.entity.TicketSla;
import com.helpdesk.modules.sla.repository.EscalationActionRepository;
import com.helpdesk.modules.sla.repository.SlaEventRepository;
import com.helpdesk.modules.sla.repository.SlaPauseRepository;
import com.helpdesk.modules.sla.repository.SlaPolicyRepository;
import com.helpdesk.modules.sla.repository.SlaPolicyTargetRepository;
import com.helpdesk.modules.sla.repository.TicketSlaRepository;
import com.helpdesk.modules.ticket.entity.TicketStatus;
import com.helpdesk.modules.ticket.event.TicketPublicReplySentEvent;
import com.helpdesk.modules.ticket.event.TicketStatusChangedEvent;
import com.helpdesk.modules.ticket.service.TicketRoutingPort;
import com.helpdesk.modules.ticket.service.TicketRoutingPort.StatusTransitionRecord;
import com.helpdesk.modules.ticket.service.TicketRoutingPort.TicketSlaHistory;
import com.helpdesk.modules.ticket.service.TicketRoutingPort.TicketSnapshot;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.event.EventListener;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Collection;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;

@Service
public class SlaService {

    private static final Logger log = LoggerFactory.getLogger(SlaService.class);

    private final SlaPolicyRepository slaPolicyRepository;
    private final SlaPolicyTargetRepository slaPolicyTargetRepository;
    private final TicketSlaRepository ticketSlaRepository;
    private final SlaPauseRepository slaPauseRepository;
    private final SlaEventRepository slaEventRepository;
    private final EscalationActionRepository escalationActionRepository;
    private final TicketRoutingPort ticketRoutingPort;
    private final IdentityDirectoryService identityDirectoryService;
    private final NotificationPort notificationPort;
    private final Clock clock;
    private final SchedulerLockService schedulerLockService;
    private final TransactionTemplate txRequiresNew;

    public SlaService(
            SlaPolicyRepository slaPolicyRepository,
            SlaPolicyTargetRepository slaPolicyTargetRepository,
            TicketSlaRepository ticketSlaRepository,
            SlaPauseRepository slaPauseRepository,
            SlaEventRepository slaEventRepository,
            EscalationActionRepository escalationActionRepository,
            TicketRoutingPort ticketRoutingPort,
            IdentityDirectoryService identityDirectoryService,
            NotificationPort notificationPort,
            Clock clock
    ) {
        this(slaPolicyRepository, slaPolicyTargetRepository, ticketSlaRepository, slaPauseRepository,
                slaEventRepository, escalationActionRepository, ticketRoutingPort, identityDirectoryService,
                notificationPort, clock, null, null);
    }

    @Autowired
    public SlaService(
            SlaPolicyRepository slaPolicyRepository,
            SlaPolicyTargetRepository slaPolicyTargetRepository,
            TicketSlaRepository ticketSlaRepository,
            SlaPauseRepository slaPauseRepository,
            SlaEventRepository slaEventRepository,
            EscalationActionRepository escalationActionRepository,
            TicketRoutingPort ticketRoutingPort,
            IdentityDirectoryService identityDirectoryService,
            NotificationPort notificationPort,
            Clock clock,
            ObjectProvider<SchedulerLockService> schedulerLockProvider,
            ObjectProvider<PlatformTransactionManager> txManagerProvider
    ) {
        this.slaPolicyRepository = slaPolicyRepository;
        this.slaPolicyTargetRepository = slaPolicyTargetRepository;
        this.ticketSlaRepository = ticketSlaRepository;
        this.slaPauseRepository = slaPauseRepository;
        this.slaEventRepository = slaEventRepository;
        this.escalationActionRepository = escalationActionRepository;
        this.ticketRoutingPort = ticketRoutingPort;
        this.identityDirectoryService = identityDirectoryService;
        this.notificationPort = notificationPort;
        this.clock = clock;
        this.schedulerLockService = schedulerLockProvider != null ? schedulerLockProvider.getIfAvailable() : null;
        PlatformTransactionManager txManager = txManagerProvider != null ? txManagerProvider.getIfAvailable() : null;
        if (txManager != null) {
            TransactionTemplate template = new TransactionTemplate(txManager);
            template.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
            this.txRequiresNew = template;
        } else {
            this.txRequiresNew = null;
        }
    }

    // =========================================================================
    // EVENT LISTENERS (UC02 -> UC05 & UC03 -> UC05)
    // =========================================================================

    @EventListener
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void onTicketCreated(TicketCreatedOutboxEvent event) {
        initializeTicketSla(event.ticketId());
    }

    private record PendingPause(Instant pausedAt, Instant resumedAt, SlaPauseReason reason) {
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void initializeTicketSla(Long ticketId) {
        TicketSnapshot ticket = ticketRoutingPort.requireTicketSnapshot(ticketId);
        Optional<SlaPolicy> policyOpt = slaPolicyRepository.findByPriorityAndActiveTrue(ticket.priority());
        if (policyOpt.isEmpty()) {
            log.warn("No active SLA policy found for priority={}", ticket.priority());
            return;
        }
        List<SlaPolicyTarget> targets = slaPolicyTargetRepository.findByPolicyId(policyOpt.get().getId());
        Instant startedAt = ticket.createdAt();
        TicketSlaHistory rawHistory = ticketRoutingPort.findSlaReconciliationHistory(ticketId);
        TicketSlaHistory history = rawHistory != null ? rawHistory : TicketSlaHistory.empty();

        for (SlaPolicyTarget target : targets) {
            if (ticketSlaRepository.existsByTicketIdAndMetric(ticketId, target.getMetric())) {
                continue;
            }
            Instant deadlineAt = startedAt.plusSeconds(target.getTargetSeconds());
            TicketSla sla = new TicketSla(
                    ticketId,
                    target.getId(),
                    target.getMetric(),
                    target.getTargetSeconds(),
                    target.getWarningRatio(),
                    startedAt,
                    deadlineAt
            );

            List<PendingPause> pausesToSave = new ArrayList<>();
            Instant breachAt = reconcileInitialSlaState(sla, ticket, history, pausesToSave);

            TicketSla saved;
            try {
                saved = ticketSlaRepository.save(sla);
            } catch (DataIntegrityViolationException ex) {
                log.debug("Concurrent SLA initialization skipped for ticketId={} metric={}", ticketId, target.getMetric());
                continue;
            }

            if (saved != null && saved.getId() != null) {
                for (PendingPause pause : pausesToSave) {
                    slaPauseRepository.save(new SlaPause(
                            saved.getId(), pause.pausedAt(), pause.resumedAt(), pause.reason()
                    ));
                }
                if (breachAt != null) {
                    recordSlaEventIdempotent(saved, SlaEventType.BREACH, breachAt);
                }
            }
        }
    }

    private Instant reconcileInitialSlaState(
            TicketSla sla,
            TicketSnapshot ticket,
            TicketSlaHistory history,
            List<PendingPause> pausesToSave
    ) {
        Instant startedAt = sla.getStartedAt();
        if (sla.getMetric() == SlaMetric.FIRST_RESPONSE) {
            if (history.firstPublicReplySentAt() != null) {
                Instant completedAt = clampAtLeast(history.firstPublicReplySentAt(), startedAt);
                sla.setCompletedAt(completedAt);
                sla.setTrackingStatus(SlaTrackingStatus.COMPLETED);
                if (completedAt.isAfter(sla.getDeadlineAt())) {
                    sla.setBreachedAt(sla.getDeadlineAt());
                    return completedAt;
                }
                return null;
            }
            boolean cancelledInHistory = history.statusTransitions().stream()
                    .anyMatch(tr -> tr.newStatus() == TicketStatus.CANCELLED);
            if (ticket.status() == TicketStatus.CANCELLED || cancelledInHistory) {
                sla.setTrackingStatus(SlaTrackingStatus.CANCELLED);
            }
            return null;
        }

        // RESOLUTION metric: replay committed status transitions first, then reconcile against current ticket status
        PendingPause openPause = null;
        Instant breachAt = null;
        for (StatusTransitionRecord tr : history.statusTransitions()) {
            Instant eventAt = clampAtLeast(tr.occurredAt(), startedAt);
            if (tr.newStatus() == TicketStatus.CANCELLED) {
                if (sla.getTrackingStatus() == SlaTrackingStatus.RUNNING
                        || sla.getTrackingStatus() == SlaTrackingStatus.PAUSED) {
                    if (openPause != null) {
                        Instant closeAt = clampAtLeast(eventAt, openPause.pausedAt());
                        pausesToSave.add(new PendingPause(openPause.pausedAt(), closeAt, openPause.reason()));
                        openPause = null;
                    }
                    sla.setTrackingStatus(SlaTrackingStatus.CANCELLED);
                }
            } else if (tr.newStatus() == TicketStatus.WAITING_CUSTOMER
                    && sla.getTrackingStatus() == SlaTrackingStatus.RUNNING) {
                sla.setTrackingStatus(SlaTrackingStatus.PAUSED);
                if (openPause == null) {
                    openPause = new PendingPause(eventAt, null, SlaPauseReason.WAITING_CUSTOMER);
                }
            } else if (tr.previousStatus() == TicketStatus.WAITING_CUSTOMER
                    && tr.newStatus() == TicketStatus.IN_PROGRESS
                    && sla.getTrackingStatus() == SlaTrackingStatus.PAUSED) {
                if (openPause != null) {
                    Instant closeAt = clampAtLeast(eventAt, openPause.pausedAt());
                    pausesToSave.add(new PendingPause(openPause.pausedAt(), closeAt, openPause.reason()));
                    long pausedSec = Math.max(0, Duration.between(openPause.pausedAt(), closeAt).getSeconds());
                    sla.setDeadlineAt(sla.getDeadlineAt().plusSeconds(pausedSec));
                    openPause = null;
                }
                sla.setTrackingStatus(SlaTrackingStatus.RUNNING);
            } else if (tr.newStatus() == TicketStatus.RESOLVED
                    && (sla.getTrackingStatus() == SlaTrackingStatus.RUNNING
                    || sla.getTrackingStatus() == SlaTrackingStatus.PAUSED)) {
                if (openPause != null) {
                    Instant closeAt = clampAtLeast(eventAt, openPause.pausedAt());
                    pausesToSave.add(new PendingPause(openPause.pausedAt(), closeAt, openPause.reason()));
                    long pausedSec = Math.max(0, Duration.between(openPause.pausedAt(), closeAt).getSeconds());
                    sla.setDeadlineAt(sla.getDeadlineAt().plusSeconds(pausedSec));
                    openPause = null;
                }
                sla.setCompletedAt(eventAt);
                sla.setTrackingStatus(SlaTrackingStatus.COMPLETED);
                if (eventAt.isAfter(sla.getDeadlineAt()) && sla.getBreachedAt() == null) {
                    sla.setBreachedAt(sla.getDeadlineAt());
                    breachAt = eventAt;
                }
            } else if (tr.previousStatus() == TicketStatus.RESOLVED
                    && tr.newStatus() == TicketStatus.IN_PROGRESS
                    && sla.getTrackingStatus() == SlaTrackingStatus.COMPLETED
                    && sla.getCompletedAt() != null) {
                Instant resolvedAt = sla.getCompletedAt();
                Instant reopenAt = clampAtLeast(eventAt, resolvedAt);
                pausesToSave.add(new PendingPause(resolvedAt, reopenAt, SlaPauseReason.RESOLVED_UNTIL_REOPEN));
                long pausedSec = Math.max(0, Duration.between(resolvedAt, reopenAt).getSeconds());
                sla.setCompletedAt(null);
                sla.setDeadlineAt(sla.getDeadlineAt().plusSeconds(pausedSec));
                sla.setTrackingStatus(SlaTrackingStatus.RUNNING);
            }
        }

        // Fallback when current ticket status was modified without a matching TicketEvent (e.g. direct SQL or unit mock)
        Instant fallbackNow = clampAtLeast(Instant.now(clock), startedAt);
        if (ticket.status() == TicketStatus.CANCELLED
                && (sla.getTrackingStatus() == SlaTrackingStatus.RUNNING
                || sla.getTrackingStatus() == SlaTrackingStatus.PAUSED)) {
            if (openPause != null) {
                Instant closeAt = clampAtLeast(fallbackNow, openPause.pausedAt());
                pausesToSave.add(new PendingPause(openPause.pausedAt(), closeAt, openPause.reason()));
                openPause = null;
            }
            sla.setTrackingStatus(SlaTrackingStatus.CANCELLED);
        } else if (ticket.status() == TicketStatus.WAITING_CUSTOMER
                && sla.getTrackingStatus() == SlaTrackingStatus.RUNNING) {
            sla.setTrackingStatus(SlaTrackingStatus.PAUSED);
            openPause = new PendingPause(fallbackNow, null, SlaPauseReason.WAITING_CUSTOMER);
        } else if ((ticket.status() == TicketStatus.RESOLVED || ticket.status() == TicketStatus.CLOSED)
                && (sla.getTrackingStatus() == SlaTrackingStatus.RUNNING
                || sla.getTrackingStatus() == SlaTrackingStatus.PAUSED)) {
            if (openPause != null) {
                Instant closeAt = clampAtLeast(fallbackNow, openPause.pausedAt());
                pausesToSave.add(new PendingPause(openPause.pausedAt(), closeAt, openPause.reason()));
                long pausedSec = Math.max(0, Duration.between(openPause.pausedAt(), closeAt).getSeconds());
                sla.setDeadlineAt(sla.getDeadlineAt().plusSeconds(pausedSec));
                openPause = null;
            }
            sla.setCompletedAt(fallbackNow);
            sla.setTrackingStatus(SlaTrackingStatus.COMPLETED);
            if (fallbackNow.isAfter(sla.getDeadlineAt()) && sla.getBreachedAt() == null) {
                sla.setBreachedAt(sla.getDeadlineAt());
                breachAt = fallbackNow;
            }
        }

        if (openPause != null) {
            pausesToSave.add(openPause);
        }
        return breachAt;
    }

    private Instant clampAtLeast(Instant candidate, Instant minBound) {
        if (candidate == null) {
            return minBound;
        }
        return candidate.isBefore(minBound) ? minBound : candidate;
    }

    @EventListener
    @Transactional
    public void onPublicReplySent(TicketPublicReplySentEvent event) {
        ticketSlaRepository.findByTicketIdAndMetric(event.ticketId(), SlaMetric.FIRST_RESPONSE)
                .ifPresent(frSla -> {
                    if (frSla.getTrackingStatus() == SlaTrackingStatus.RUNNING) {
                        frSla.setCompletedAt(event.sentAt());
                        frSla.setTrackingStatus(SlaTrackingStatus.COMPLETED);
                        if (event.sentAt().isAfter(frSla.getDeadlineAt()) && frSla.getBreachedAt() == null) {
                            frSla.setBreachedAt(frSla.getDeadlineAt());
                            recordSlaEventIdempotent(frSla, SlaEventType.BREACH, event.sentAt());
                        }
                        ticketSlaRepository.save(frSla);
                    }
                });
    }

    @EventListener
    @Transactional
    public void onTicketStatusChanged(TicketStatusChangedEvent event) {
        Instant now = event.occurredAt();
        if (event.newStatus() == TicketStatus.CANCELLED) {
            for (TicketSla sla : ticketSlaRepository.findByTicketId(event.ticketId())) {
                if (sla.getTrackingStatus() == SlaTrackingStatus.RUNNING || sla.getTrackingStatus() == SlaTrackingStatus.PAUSED) {
                    if (sla.getTrackingStatus() == SlaTrackingStatus.PAUSED) {
                        slaPauseRepository.findByTicketSlaIdAndResumedAtIsNull(sla.getId()).ifPresent(pause -> {
                            pause.setResumedAt(clampAtLeast(now, pause.getPausedAt()));
                            slaPauseRepository.save(pause);
                        });
                    }
                    sla.setTrackingStatus(SlaTrackingStatus.CANCELLED);
                    ticketSlaRepository.save(sla);
                }
            }
            return;
        }

        ticketSlaRepository.findByTicketIdAndMetric(event.ticketId(), SlaMetric.RESOLUTION)
                .ifPresent(resSla -> handleResolutionStatusChange(resSla, event.previousStatus(), event.newStatus(), now));
    }

    private void handleResolutionStatusChange(TicketSla resSla, TicketStatus prev, TicketStatus next, Instant now) {
        if (next == TicketStatus.WAITING_CUSTOMER && resSla.getTrackingStatus() == SlaTrackingStatus.RUNNING) {
            resSla.setTrackingStatus(SlaTrackingStatus.PAUSED);
            ticketSlaRepository.save(resSla);
            if (slaPauseRepository.findByTicketSlaIdAndResumedAtIsNull(resSla.getId()).isEmpty()) {
                slaPauseRepository.save(new SlaPause(resSla.getId(), now, null, SlaPauseReason.WAITING_CUSTOMER));
            }
        } else if (prev == TicketStatus.WAITING_CUSTOMER && next == TicketStatus.IN_PROGRESS
                && resSla.getTrackingStatus() == SlaTrackingStatus.PAUSED) {
            slaPauseRepository.findByTicketSlaIdAndResumedAtIsNull(resSla.getId()).ifPresent(pause -> {
                pause.setResumedAt(now);
                slaPauseRepository.save(pause);
                long pausedSec = Math.max(0, Duration.between(pause.getPausedAt(), now).getSeconds());
                resSla.setDeadlineAt(resSla.getDeadlineAt().plusSeconds(pausedSec));
            });
            resSla.setTrackingStatus(SlaTrackingStatus.RUNNING);
            ticketSlaRepository.save(resSla);
        } else if (next == TicketStatus.RESOLVED && (resSla.getTrackingStatus() == SlaTrackingStatus.RUNNING
                || resSla.getTrackingStatus() == SlaTrackingStatus.PAUSED)) {
            slaPauseRepository.findByTicketSlaIdAndResumedAtIsNull(resSla.getId()).ifPresent(pause -> {
                pause.setResumedAt(now);
                slaPauseRepository.save(pause);
                long pausedSec = Math.max(0, Duration.between(pause.getPausedAt(), now).getSeconds());
                resSla.setDeadlineAt(resSla.getDeadlineAt().plusSeconds(pausedSec));
            });
            resSla.setCompletedAt(now);
            resSla.setTrackingStatus(SlaTrackingStatus.COMPLETED);
            if (now.isAfter(resSla.getDeadlineAt()) && resSla.getBreachedAt() == null) {
                resSla.setBreachedAt(resSla.getDeadlineAt());
                recordSlaEventIdempotent(resSla, SlaEventType.BREACH, now);
            }
            ticketSlaRepository.save(resSla);
        } else if (prev == TicketStatus.RESOLVED && next == TicketStatus.IN_PROGRESS
                && resSla.getTrackingStatus() == SlaTrackingStatus.COMPLETED && resSla.getCompletedAt() != null) {
            // UC05-A1: Mở lại ticket -> tạo sla_pause(RESOLVED_UNTIL_REOPEN), cộng bù deadline_at, giữ breached_at cũ
            Instant resolvedAt = resSla.getCompletedAt();
            long pausedSec = Math.max(0, Duration.between(resolvedAt, now).getSeconds());
            slaPauseRepository.save(new SlaPause(resSla.getId(), resolvedAt, now, SlaPauseReason.RESOLVED_UNTIL_REOPEN));
            resSla.setCompletedAt(null);
            resSla.setDeadlineAt(resSla.getDeadlineAt().plusSeconds(pausedSec));
            resSla.setTrackingStatus(SlaTrackingStatus.RUNNING);
            ticketSlaRepository.save(resSla);
        }
    }

    // =========================================================================
    // SCHEDULER QUÉT CẢNH BÁO 80% & QUÁ HẠN CHỐNG TRÙNG (UC05)
    // =========================================================================

    @Scheduled(fixedDelayString = "${app.sla.scan-ms:60000}")
    public int scanAndTriggerAlerts() {
        if (schedulerLockService != null && !schedulerLockService.tryAcquire("sla_scan_alerts", Duration.ofSeconds(50))) {
            return 0;
        }
        try {
            Instant now = Instant.now(clock);
            int eventsCreated = 0;
            int pageIdx = 0;
            final int batchSize = 200;

            Page<TicketSla> page = ticketSlaRepository.findByTrackingStatusOrderByDeadlineAtAsc(
                    SlaTrackingStatus.RUNNING, PageRequest.of(pageIdx, batchSize)
            );
            if (page == null) {
                for (TicketSla sla : ticketSlaRepository.findByTrackingStatus(SlaTrackingStatus.RUNNING)) {
                    if (processSingleSlaInNewTx(sla.getId(), sla, now)) {
                        eventsCreated++;
                    }
                }
                return eventsCreated;
            }

            while (true) {
                for (TicketSla sla : page.getContent()) {
                    if (processSingleSlaInNewTx(sla.getId(), sla, now)) {
                        eventsCreated++;
                    }
                }
                if (!page.hasNext()) {
                    break;
                }
                page = ticketSlaRepository.findByTrackingStatusOrderByDeadlineAtAsc(
                        SlaTrackingStatus.RUNNING, PageRequest.of(++pageIdx, batchSize)
                );
                if (page == null) {
                    break;
                }
            }
            return eventsCreated;
        } finally {
            if (schedulerLockService != null) {
                schedulerLockService.release("sla_scan_alerts");
            }
        }
    }

    private boolean processSingleSlaInNewTx(Long slaId, TicketSla fallbackSla, Instant now) {
        try {
            Boolean created = txRequiresNew != null
                    ? txRequiresNew.execute(status -> {
                        TicketSla sla = ticketSlaRepository.findById(slaId).orElse(fallbackSla);
                        return evaluateAndRecordSla(sla, now);
                    })
                    : evaluateAndRecordSla(fallbackSla, now);
            return Boolean.TRUE.equals(created);
        } catch (DataIntegrityViolationException ex) {
            log.debug("Concurrent SLA event already inserted for ticketSlaId={}", slaId);
            return false;
        }
    }

    private boolean evaluateAndRecordSla(TicketSla sla, Instant now) {
        if (sla.getTrackingStatus() != SlaTrackingStatus.RUNNING) {
            return false;
        }
        if (now.isAfter(sla.getDeadlineAt())) {
            // UC05-E1: Nếu đã quá hạn, ưu tiên BREACH và không tạo WARNING nữa
            if (sla.getBreachedAt() == null) {
                sla.setBreachedAt(sla.getDeadlineAt());
                ticketSlaRepository.save(sla);
            }
            return recordSlaEventIdempotent(sla, SlaEventType.BREACH, now);
        }
        long remainingSec = Duration.between(now, sla.getDeadlineAt()).getSeconds();
        double warningThresholdRemaining = sla.getTargetSeconds() * (1.0 - sla.getWarningRatio().doubleValue());
        if (remainingSec <= warningThresholdRemaining) {
            return recordSlaEventIdempotent(sla, SlaEventType.WARNING, now);
        }
        return false;
    }

    private boolean recordSlaEventIdempotent(TicketSla sla, SlaEventType eventType, Instant now) {
        if (slaEventRepository.existsByTicketSlaIdAndEventType(sla.getId(), eventType)) {
            return false;
        }
        SlaEvent savedEvent = slaEventRepository.save(new SlaEvent(sla.getId(), eventType, now));
        TicketSnapshot ticket = ticketRoutingPort.requireTicketSnapshot(sla.getTicketId());
        Long supervisorId = identityDirectoryService.findSupervisorIdOfTeam(ticket.teamId()).orElse(null);

        if (eventType == SlaEventType.WARNING) {
            Long recipient = ticket.assignedAgentId() != null ? ticket.assignedAgentId() : supervisorId;
            if (recipient != null) {
                notificationPort.notifySlaEvent(recipient, ticket.id(), savedEvent.getId());
            }
        } else {
            if (ticket.assignedAgentId() != null) {
                notificationPort.notifySlaEvent(ticket.assignedAgentId(), ticket.id(), savedEvent.getId());
            }
            if (supervisorId != null) {
                notificationPort.notifySlaEvent(supervisorId, ticket.id(), savedEvent.getId());
            }
        }
        return true;
    }

    // =========================================================================
    // REST APIs (UC05)
    // =========================================================================

    @Transactional(readOnly = true)
    public List<SlaPolicyDto> listPolicies() {
        return slaPolicyRepository.findAllByOrderByPriorityAscVersionDesc().stream()
                .map(p -> new SlaPolicyDto(
                        p.getId(), p.getName(), p.getPriority(), p.getVersion(), p.isActive(), p.getCreatedAt(),
                        slaPolicyTargetRepository.findByPolicyId(p.getId()).stream()
                                .map(t -> new SlaTargetDto(t.getId(), t.getMetric(), t.getTargetSeconds(), t.getWarningRatio()))
                                .toList()
                ))
                .toList();
    }

    @Transactional
    public SlaPolicyDto createNewPolicyVersion(SlaPolicyCreateRequest request) {
        Set<SlaMetric> metrics = request.targets().stream().map(SlaTargetCreateRequest::metric).collect(Collectors.toSet());
        if (!metrics.contains(SlaMetric.FIRST_RESPONSE) || !metrics.contains(SlaMetric.RESOLUTION) || request.targets().size() != 2) {
            throw BusinessException.unprocessable(
                    ErrorCode.VALIDATION_ERROR,
                    "Chính sách SLA bắt buộc phải có đúng 2 mục tiêu: FIRST_RESPONSE và RESOLUTION."
            );
        }

        slaPolicyRepository.findByPriorityAndActiveTrue(request.priority()).ifPresent(old -> {
            old.setActive(false);
            slaPolicyRepository.saveAndFlush(old);
        });

        int nextVersion = slaPolicyRepository.findFirstByPriorityOrderByVersionDesc(request.priority())
                .map(p -> p.getVersion() + 1)
                .orElse(1);

        SlaPolicy policy = slaPolicyRepository.save(
                new SlaPolicy(request.name().trim(), request.priority(), nextVersion, true, Instant.now(clock))
        );

        List<SlaTargetDto> targetDtos = request.targets().stream()
                .map(t -> {
                    SlaPolicyTarget saved = slaPolicyTargetRepository.save(
                            new SlaPolicyTarget(policy.getId(), t.metric(), t.targetSeconds(), t.warningRatio())
                    );
                    return new SlaTargetDto(saved.getId(), saved.getMetric(), saved.getTargetSeconds(), saved.getWarningRatio());
                })
                .toList();

        return new SlaPolicyDto(policy.getId(), policy.getName(), policy.getPriority(),
                policy.getVersion(), policy.isActive(), policy.getCreatedAt(), targetDtos);
    }

    @Transactional(readOnly = true)
    public List<TicketSlaDetailDto> getTicketSlaDetails(HelpdeskUserPrincipal principal, Long ticketId) {
        TicketSnapshot snapshot = ticketRoutingPort.requireTicketSnapshot(ticketId);
        enforceTicketScope(principal, snapshot);
        return ticketSlaRepository.findByTicketId(ticketId).stream()
                .map(sla -> {
                    List<SlaPauseDto> pauses = slaPauseRepository.findByTicketSlaIdOrderByPausedAtAsc(sla.getId()).stream()
                            .map(p -> new SlaPauseDto(p.getId(), p.getPausedAt(), p.getResumedAt(), p.getReason()))
                            .toList();
                    List<SlaEventDto> events = slaEventRepository.findByTicketSlaIdOrderByCreatedAtAsc(sla.getId()).stream()
                            .map(e -> toSlaEventDto(e, sla))
                            .toList();
                    return new TicketSlaDetailDto(
                            sla.getId(), sla.getTicketId(), sla.getMetric(), sla.getTargetSeconds(),
                            sla.getWarningRatio(), sla.getStartedAt(), sla.getDeadlineAt(),
                            sla.getCompletedAt(), sla.getTrackingStatus(), sla.getBreachedAt(), pauses, events
                    );
                })
                .toList();
    }

    @Transactional(readOnly = true)
    public PageResponse<SlaEventDto> listEscalationEvents(
            HelpdeskUserPrincipal principal,
            SlaEventType eventType,
            Pageable pageable
    ) {
        Page<SlaEvent> page;
        if (principal.hasRole("ADMIN")) {
            page = (eventType != null)
                    ? slaEventRepository.findByEventTypeOrderByCreatedAtDesc(eventType, pageable)
                    : slaEventRepository.findAllByOrderByCreatedAtDesc(pageable);
        } else {
            Set<Long> allowedTeams = new HashSet<>(principal.teamIds());
            List<Long> supervisedTeams = identityDirectoryService.findSupervisedTeamIds(principal.userId());
            if (supervisedTeams != null) {
                allowedTeams.addAll(supervisedTeams);
            }
            Collection<Long> teamIdsParam = allowedTeams.isEmpty() ? List.of(-1L) : allowedTeams;
            Pageable effectivePageable = pageable.getSort().isSorted()
                    ? pageable
                    : PageRequest.of(
                            pageable.getPageNumber(),
                            pageable.getPageSize(),
                            Sort.by(Sort.Order.desc("createdAt"), Sort.Order.desc("id"))
                    );
            page = slaEventRepository.findScopedEscalationEvents(eventType, principal.userId(), teamIdsParam, effectivePageable);
        }

        List<Long> ticketSlaIds = page.getContent().stream().map(SlaEvent::getTicketSlaId).distinct().toList();
        Map<Long, TicketSla> slaById = ticketSlaIds.isEmpty()
                ? Map.of()
                : ticketSlaRepository.findAllById(ticketSlaIds).stream()
                        .collect(Collectors.toMap(TicketSla::getId, s -> s));

        return PageResponse.from(page.map(e -> toSlaEventDto(e, slaById.get(e.getTicketSlaId()))));
    }

    @Transactional
    public EscalationActionDto recordEscalationAction(
            HelpdeskUserPrincipal principal,
            Long slaEventId,
            EscalationActionCreateRequest request
    ) {
        SlaEvent slaEvent = slaEventRepository.findById(slaEventId)
                .orElseThrow(() -> BusinessException.notFound("SlaEvent", slaEventId));
        TicketSla ticketSla = ticketSlaRepository.findById(slaEvent.getTicketSlaId())
                .orElseThrow(() -> BusinessException.notFound("TicketSla", slaEvent.getTicketSlaId()));
        TicketSnapshot snapshot = ticketRoutingPort.requireTicketSnapshot(ticketSla.getTicketId());
        enforceTicketScope(principal, snapshot);

        EscalationAction saved = escalationActionRepository.save(new EscalationAction(
                slaEventId, principal.userId(), request.action().trim(), request.note(), Instant.now(clock)
        ));
        return toActionDto(saved);
    }

    private void enforceTicketScope(HelpdeskUserPrincipal principal, TicketSnapshot ticket) {
        if (principal.hasRole("ADMIN")) {
            return;
        }
        List<Long> supervisedTeams = identityDirectoryService.findSupervisedTeamIds(principal.userId());
        if (!isAccessibleToSupervisor(principal, supervisedTeams, ticket)) {
            throw BusinessException.forbidden(
                    ErrorCode.TICKET_ACCESS_DENIED,
                    "Ticket nằm ngoài phạm vi nhóm bạn được phân quyền."
            );
        }
    }

    private boolean isAccessibleToSupervisor(
            HelpdeskUserPrincipal principal,
            List<Long> supervisedTeams,
            TicketSnapshot ticket
    ) {
        boolean isAssigned = principal.userId().equals(ticket.assignedAgentId());
        boolean inTeam = ticket.teamId() != null && principal.isInTeam(ticket.teamId());
        boolean supervised = ticket.teamId() != null && supervisedTeams.contains(ticket.teamId());
        boolean unassigned = ticket.teamId() == null && ticket.assignedAgentId() == null;
        return isAssigned || inTeam || supervised || unassigned;
    }

    private SlaEventDto toSlaEventDto(SlaEvent e, TicketSla sla) {
        List<EscalationActionDto> actions = escalationActionRepository.findBySlaEventIdOrderByHandledAtAsc(e.getId()).stream()
                .map(this::toActionDto)
                .toList();
        return new SlaEventDto(
                e.getId(), e.getTicketSlaId(),
                sla != null ? sla.getTicketId() : null,
                sla != null ? sla.getMetric() : null,
                e.getEventType(), e.getCreatedAt(), actions
        );
    }

    private EscalationActionDto toActionDto(EscalationAction a) {
        String name = identityDirectoryService.findUserById(a.getHandledBy())
                .map(AppUser::getFullName)
                .orElse(null);
        return new EscalationActionDto(a.getId(), a.getSlaEventId(), a.getHandledBy(), name, a.getAction(), a.getNote(), a.getHandledAt());
    }
}
