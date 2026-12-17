package com.helpdesk.modules.intake.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.Instant;

@Entity
@Table(name = "outbox_event")
public class OutboxEvent {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "aggregate_type", nullable = false, length = 40)
    private String aggregateType;

    @Column(name = "aggregate_id", nullable = false)
    private Long aggregateId;

    @Column(name = "event_type", nullable = false, length = 60)
    private String eventType;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "payload", nullable = false, columnDefinition = "json")
    private String payload;

    @Enumerated(EnumType.STRING)
    @Column(name = "publish_status", nullable = false, length = 20)
    private OutboxPublishStatus publishStatus = OutboxPublishStatus.PENDING;

    @Column(name = "retry_count", nullable = false)
    private int retryCount = 0;

    @Column(name = "locked_until")
    private Instant lockedUntil;

    @Column(name = "next_retry_at")
    private Instant nextRetryAt;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "published_at")
    private Instant publishedAt;

    protected OutboxEvent() {
    }

    public OutboxEvent(String aggregateType, Long aggregateId, String eventType, String payload, Instant createdAt) {
        this.aggregateType = aggregateType;
        this.aggregateId = aggregateId;
        this.eventType = eventType;
        this.payload = payload;
        this.publishStatus = OutboxPublishStatus.PENDING;
        this.createdAt = createdAt;
    }

    @PrePersist
    void onCreate() {
        if (this.createdAt == null) {
            this.createdAt = Instant.now();
        }
    }

    public void markProcessing(Instant lockedUntil) {
        this.publishStatus = OutboxPublishStatus.PROCESSING;
        this.lockedUntil = lockedUntil;
    }

    public void markPublished(Instant publishedAt) {
        this.publishStatus = OutboxPublishStatus.PUBLISHED;
        this.publishedAt = publishedAt;
        this.lockedUntil = null;
        this.nextRetryAt = null;
    }

    public void incrementRetry(boolean markFailed) {
        scheduleRetry(null, markFailed);
    }

    public void scheduleRetry(Instant nextRetryAt, boolean markFailed) {
        this.retryCount++;
        this.lockedUntil = null;
        if (markFailed) {
            this.publishStatus = OutboxPublishStatus.FAILED;
            this.nextRetryAt = null;
        } else {
            this.publishStatus = OutboxPublishStatus.PENDING;
            this.nextRetryAt = nextRetryAt;
        }
    }

    public Long getId() { return id; }
    public String getAggregateType() { return aggregateType; }
    public Long getAggregateId() { return aggregateId; }
    public String getEventType() { return eventType; }
    public String getPayload() { return payload; }
    public OutboxPublishStatus getPublishStatus() { return publishStatus; }
    public int getRetryCount() { return retryCount; }
    public Instant getLockedUntil() { return lockedUntil; }
    public Instant getNextRetryAt() { return nextRetryAt; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getPublishedAt() { return publishedAt; }
}
