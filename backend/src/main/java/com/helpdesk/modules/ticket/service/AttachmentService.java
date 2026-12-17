package com.helpdesk.modules.ticket.service;

import com.helpdesk.common.exception.BusinessException;
import com.helpdesk.common.exception.ErrorCode;
import com.helpdesk.common.security.HelpdeskUserPrincipal;
import com.helpdesk.modules.ticket.entity.Attachment;
import com.helpdesk.modules.ticket.entity.MessageDeliveryStatus;
import com.helpdesk.modules.ticket.entity.MessageDirection;
import com.helpdesk.modules.ticket.entity.MessageVisibility;
import com.helpdesk.modules.ticket.entity.Ticket;
import com.helpdesk.modules.ticket.entity.TicketMessage;
import com.helpdesk.modules.ticket.repository.AttachmentRepository;
import com.helpdesk.modules.ticket.repository.TicketMessageRepository;
import com.helpdesk.modules.ticket.repository.TicketRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.time.Clock;
import java.time.Instant;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

@Service
public class AttachmentService {

    private static final long MAX_SIZE_BYTES = 26_214_400L; // 25MB khớp chk_attachment_size
    private static final Map<String, String> EXTENSION_TO_MIME = Map.of(
            "png", "image/png",
            "jpg", "image/jpeg",
            "jpeg", "image/jpeg",
            "webp", "image/webp",
            "pdf", "application/pdf",
            "txt", "text/plain",
            "docx", "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            "xlsx", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    );
    private static final Set<String> ALLOWED_MIME_TYPES = Set.copyOf(EXTENSION_TO_MIME.values());

    private final AttachmentRepository attachmentRepository;
    private final TicketMessageRepository ticketMessageRepository;
    private final TicketRepository ticketRepository;
    private final Path uploadRoot;
    private final Clock clock;

    public AttachmentService(
            AttachmentRepository attachmentRepository,
            TicketMessageRepository ticketMessageRepository,
            TicketRepository ticketRepository,
            @Value("${app.storage.upload-dir:uploads}") String uploadDir,
            Clock clock
    ) {
        this.attachmentRepository = attachmentRepository;
        this.ticketMessageRepository = ticketMessageRepository;
        this.ticketRepository = ticketRepository;
        this.uploadRoot = Paths.get(uploadDir).toAbsolutePath().normalize();
        this.clock = clock;
    }

    public record AttachmentDto(
            Long id,
            Long messageId,
            String fileName,
            String mimeType,
            long sizeBytes,
            Instant createdAt
    ) {
    }

    public record DownloadedAttachment(
            String fileName,
            String mimeType,
            long sizeBytes,
            Resource resource
    ) {
    }

    @Transactional
    public AttachmentDto upload(HelpdeskUserPrincipal principal, Long messageId, MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw BusinessException.unprocessable(ErrorCode.VALIDATION_ERROR, "Tệp đính kèm không được để trống.");
        }
        if (file.getSize() > MAX_SIZE_BYTES) {
            throw BusinessException.unprocessable(ErrorCode.ATTACHMENT_TOO_LARGE, "Kích thước tệp vượt quá giới hạn 25MB.");
        }

        TicketMessage message = ticketMessageRepository.findById(messageId)
                .orElseThrow(() -> BusinessException.notFound("TicketMessage", messageId));
        Ticket ticket = ticketRepository.findById(message.getTicketId())
                .orElseThrow(() -> BusinessException.notFound("Ticket", message.getTicketId()));

        enforceUploadAccess(principal, ticket, message);

        String originalName = file.getOriginalFilename();
        String safeFileName = (originalName == null || originalName.isBlank())
                ? "attachment.bin"
                : Paths.get(originalName).getFileName().toString();
        if (safeFileName.length() > 255) {
            safeFileName = safeFileName.substring(safeFileName.length() - 255);
        }
        String canonicalMime = validateAndResolveMimeType(safeFileName, file.getContentType());

        String storageKey = UUID.randomUUID() + "_" + safeFileName.replaceAll("[^a-zA-Z0-9._-]", "_");
        Path targetPath = uploadRoot.resolve(storageKey).normalize();
        if (!targetPath.startsWith(uploadRoot)) {
            throw BusinessException.unprocessable(ErrorCode.VALIDATION_ERROR, "Tên tệp không hợp lệ.");
        }

        try {
            Files.createDirectories(uploadRoot);
            Files.copy(file.getInputStream(), targetPath, StandardCopyOption.REPLACE_EXISTING);
            registerRollbackCleanup(targetPath);
        } catch (IOException ex) {
            throw new IllegalStateException("Không thể lưu tệp đính kèm lên hệ thống lưu trữ.", ex);
        }

        Attachment saved = attachmentRepository.save(new Attachment(
                message.getId(), safeFileName, canonicalMime, file.getSize(), storageKey, Instant.now(clock)
        ));
        return new AttachmentDto(
                saved.getId(), saved.getMessageId(), saved.getFileName(),
                saved.getMimeType(), saved.getSizeBytes(), saved.getCreatedAt()
        );
    }

    @Transactional(readOnly = true)
    public DownloadedAttachment download(HelpdeskUserPrincipal principal, Long attachmentId) {
        Attachment attachment = attachmentRepository.findById(attachmentId)
                .orElseThrow(() -> BusinessException.notFound("Attachment", attachmentId));
        TicketMessage message = ticketMessageRepository.findById(attachment.getMessageId())
                .orElseThrow(() -> BusinessException.notFound("TicketMessage", attachment.getMessageId()));
        Ticket ticket = ticketRepository.findById(message.getTicketId())
                .orElseThrow(() -> BusinessException.notFound("Ticket", message.getTicketId()));

        enforceDownloadAccess(principal, ticket, message);

        Path targetPath = uploadRoot.resolve(attachment.getStorageKey()).normalize();
        if (!targetPath.startsWith(uploadRoot) || !Files.exists(targetPath)) {
            throw BusinessException.notFound("AttachmentFile", attachmentId);
        }
        return new DownloadedAttachment(
                attachment.getFileName(),
                attachment.getMimeType(),
                attachment.getSizeBytes(),
                new FileSystemResource(targetPath)
        );
    }

    private String validateAndResolveMimeType(String safeFileName, String rawContentType) {
        int dotIdx = safeFileName.lastIndexOf('.');
        String ext = (dotIdx >= 0 && dotIdx < safeFileName.length() - 1)
                ? safeFileName.substring(dotIdx + 1).toLowerCase(Locale.ROOT)
                : "";
        String expectedMime = EXTENSION_TO_MIME.get(ext);
        if (expectedMime == null) {
            throw BusinessException.unprocessable(
                    ErrorCode.VALIDATION_ERROR,
                    "Định dạng tệp không được hỗ trợ. Chỉ chấp nhận: png, jpg, jpeg, webp, pdf, txt, docx, xlsx."
            );
        }

        if (rawContentType == null || rawContentType.isBlank()) {
            return expectedMime;
        }
        String baseMime = rawContentType.split(";")[0].trim().toLowerCase(Locale.ROOT);
        if ("application/octet-stream".equals(baseMime)) {
            return expectedMime;
        }
        if ("image/jpg".equals(baseMime) && "image/jpeg".equals(expectedMime)) {
            return expectedMime;
        }
        if (!ALLOWED_MIME_TYPES.contains(baseMime) || !baseMime.equals(expectedMime)) {
            throw BusinessException.unprocessable(
                    ErrorCode.VALIDATION_ERROR,
                    "Kiểu MIME tệp không hợp lệ hoặc không khớp phần mở rộng: " + baseMime
            );
        }
        return expectedMime;
    }

    private void registerRollbackCleanup(Path targetPath) {
        if (!TransactionSynchronizationManager.isActualTransactionActive()) {
            return;
        }
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override
            public void afterCompletion(int status) {
                if (status != TransactionSynchronization.STATUS_COMMITTED) {
                    try {
                        Files.deleteIfExists(targetPath);
                    } catch (IOException ignored) {
                        // Best-effort cleanup of orphan file on rollback.
                    }
                }
            }
        });
    }

    private void enforceUploadAccess(HelpdeskUserPrincipal principal, Ticket ticket, TicketMessage message) {
        enforceDownloadAccess(principal, ticket, message);
        if (!principal.hasRole("ADMIN") && !principal.hasRole("SUPERVISOR") && !principal.hasRole("AGENT")) {
            if (message.getSenderUserId() == null || !principal.userId().equals(message.getSenderUserId())) {
                throw BusinessException.forbidden(
                        ErrorCode.TICKET_ACCESS_DENIED,
                        "Khách hàng chỉ được đính kèm tệp vào tin nhắn do chính mình gửi."
                );
            }
        }
    }

    private void enforceDownloadAccess(HelpdeskUserPrincipal principal, Ticket ticket, TicketMessage message) {
        if (principal.hasRole("ADMIN")) {
            return;
        }
        if (principal.hasRole("SUPERVISOR") || principal.hasRole("AGENT")) {
            boolean isAssigned = principal.userId().equals(ticket.getAssignedAgentId());
            boolean inTeam = ticket.getTeamId() != null && principal.isInTeam(ticket.getTeamId());
            boolean unassigned = ticket.getTeamId() == null && ticket.getAssignedAgentId() == null;
            if (!isAssigned && !inTeam && !unassigned) {
                throw BusinessException.forbidden(
                        ErrorCode.TICKET_ACCESS_DENIED,
                        "Tệp đính kèm nằm ngoài phạm vi nhóm bạn được phân quyền."
                );
            }
            return;
        }
        // HARD INVARIANT: CUSTOMER không bao giờ được đọc/tải file thuộc tin nhắn INTERNAL, tin outbound chưa gửi xong hoặc ticket của người khác
        if (message.getVisibility() == MessageVisibility.INTERNAL) {
            throw BusinessException.forbidden(ErrorCode.TICKET_ACCESS_DENIED, "Khách hàng không có quyền truy cập tệp thuộc ghi chú nội bộ.");
        }
        if (message.getDirection() == MessageDirection.OUTBOUND
                && message.getDeliveryStatus() != MessageDeliveryStatus.SENT
                && message.getDeliveryStatus() != MessageDeliveryStatus.DELIVERED) {
            throw BusinessException.forbidden(
                    ErrorCode.TICKET_ACCESS_DENIED,
                    "Khách hàng không có quyền truy cập tệp của tin nhắn chưa gửi thành công."
            );
        }
        if (principal.customerId() == null || !principal.customerId().equals(ticket.getCustomerId())) {
            throw BusinessException.forbidden(ErrorCode.TICKET_ACCESS_DENIED, "Bạn không có quyền truy cập tệp của ticket này.");
        }
    }
}
