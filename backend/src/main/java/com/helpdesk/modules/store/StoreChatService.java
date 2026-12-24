package com.helpdesk.modules.store;

import com.helpdesk.common.exception.BusinessException;
import com.helpdesk.common.exception.ErrorCode;
import com.helpdesk.common.security.HelpdeskUserPrincipal;
import com.helpdesk.modules.intake.dto.IntakeDtos.WebIntakeRequest;
import com.helpdesk.modules.intake.dto.IntakeDtos.WebIntakeResponse;
import com.helpdesk.modules.intake.service.IntakeService;
import com.helpdesk.modules.store.StoreChatController.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Clock;
import java.util.*;
import java.util.stream.Collectors;

@Service
public class StoreChatService {
    private final JdbcTemplate db;
    private final Clock clock;
    private final TransactionTemplate transactions;
    private final StoreChatAnswers answers;
    private final IntakeService intake;

    public StoreChatService(JdbcTemplate db, Clock clock, TransactionTemplate transactions,
                            StoreChatAnswers answers, IntakeService intake) {
        this.db = db;
        this.clock = clock;
        this.transactions = transactions;
        this.answers = answers;
        this.intake = intake;
    }

    public ChatHistory history(String owner, Long before) {
        var rows = db.query("""
            SELECT c.*, t.status AS ticket_status FROM store_chat_turn c
              LEFT JOIN ticket t ON c.ticket_id=t.id
            WHERE c.owner_key=? AND c.id<? ORDER BY c.id DESC LIMIT 41
            """, (rs, i) -> new ChatTurn(rs.getLong("id"), rs.getString("conversation_id"),
                rs.getString("question"), rs.getString("answer"), rs.getString("product_id"),
                rs.getString("outcome"), rs.getString("citations"), rs.getObject("ticket_id", Long.class),
                rs.getString("ticket_status"), rs.getLong("sent_ms"),
                rs.getObject("ended_ms", Long.class), rs.getObject("ai_rating", Integer.class)), owner, before == null ? Long.MAX_VALUE : before);
        boolean more = rows.size() > 40;
        if (more) rows.remove(40);
        Collections.reverse(rows);
        return new ChatHistory(rows, clock.millis(), more);
    }

    private void lock(String owner) {
        db.update("INSERT INTO store_chat_stream(owner_key) VALUES(?) ON DUPLICATE KEY UPDATE last_turn=last_turn", owner);
    }

    private static BusinessException conflict() {
        return BusinessException.conflict(ErrorCode.OPTIMISTIC_LOCK_CONFLICT,
                "Hội thoại đã thay đổi. Hãy tải lại và kiểm tra tin nhắn trước khi gửi.");
    }

    private static boolean waiting(ChatTurn turn) {
        return turn != null && turn.ticketId() != null &&
                !Set.of("CLOSED", "CANCELLED").contains(turn.ticketStatus());
    }

    private boolean replay(String owner, ChatQuestion body) {
        var previous = db.queryForList("SELECT question FROM store_chat_turn WHERE owner_key=? AND request_id=?",
                String.class, owner, body.requestId().toString());
        if (previous.isEmpty()) return false;
        if (!previous.get(0).equals(body.question())) throw conflict();
        return true;
    }

    private ChatTurn last(ChatHistory history) {
        return history.turns().isEmpty() ? null : history.turns().get(history.turns().size()-1);
    }

    public ChatHistory finish(String owner, FinishChat body) {
        return transactions.execute(status -> {
            lock(owner);
            var current = last(history(owner, null));
            if (current == null || current.id() != body.lastId() || waiting(current)
                    || !current.conversationId().equals(body.conversationId().toString())) throw conflict();
            if (current.aiRating() != null && !current.aiRating().equals(body.rating())) throw conflict();
            db.update("""
                    UPDATE store_chat_turn SET ended_ms=COALESCE(ended_ms, ?), ai_rating=?
                    WHERE owner_key=? AND id=?
                    """, clock.millis(), body.rating(), owner, current.id());
            return history(owner, null);
        });
    }

    public ChatHistory send(String owner, HelpdeskUserPrincipal principal, ChatQuestion body) {
        var history = history(owner, null);
        if (replay(owner, body)) return history(owner, null);
        var last = last(history);
        if (body.lastId() != (last == null ? 0 : last.id()) || waiting(last)) throw conflict();
        long age = last == null || last.endedMs() != null || last.ticketId() != null ? Long.MAX_VALUE : history.nowMs() - last.sentMs();
        String conversation = age >= ChatContext.END ? UUID.randomUUID().toString() : last.conversationId();
        var recent = history.turns().stream().filter(t -> conversation.equals(t.conversationId())).toList();

        // No transaction spans an AI call. Check the stream head again before writing or creating a ticket.
        var answer = answers.answer(principal, owner, body, age >= ChatContext.END ? null : last, age, recent);
        return transactions.execute(status -> {
            lock(owner);
            if (replay(owner, body)) return history(owner, null);
            Long head = db.queryForObject("SELECT last_turn FROM store_chat_stream WHERE owner_key=?", Long.class, owner);
            if (head == null || head != body.lastId()) throw conflict();
            if (last != null && last.endedMs() == null && last(history(owner, null)).endedMs() != null) throw conflict();
            Long ticket = null;
            String text = answer.text();
            if ("HANDOFF".equals(answer.kind()) && principal != null) {
                WebIntakeResponse created = createTicket(principal, conversation, recent, body.question(), answer.product());
                ticket = created.ticketId();
                text = handoffReply(created.ticketCode());
            }
            db.update("""
                INSERT INTO store_chat_turn(owner_key,conversation_id,request_id,question,answer,product_id,outcome,citations,ticket_id,sent_ms)
                VALUES (?,?,?,?,?,?,?,?,?,?)
                """, owner, conversation, body.requestId().toString(), body.question(), text,
                    answer.product(), answer.kind(), answer.citations(), ticket, clock.millis());
            db.update("UPDATE store_chat_stream SET last_turn=LAST_INSERT_ID() WHERE owner_key=?", owner);
            return history(owner, null);
        });
    }

    private static String handoffReply(String ticketCode) {
        String codePart = (ticketCode != null && !ticketCode.isBlank()) ? " (mã " + ticketCode + ")" : "";
        return "Đã chuyển yêu cầu" + codePart + " cho bộ phận hỗ trợ. Bạn vui lòng chờ nhân viên phản hồi hoặc nhắn bổ sung tại đây.";
    }

    private WebIntakeResponse createTicket(HelpdeskUserPrincipal principal, String conversation, List<ChatTurn> recent,
                                           String question, String product) {
        String transcript = recent.stream().skip(Math.max(0, recent.size() - 6))
                .map(t -> "Khách: " + t.question() + "\nAI: " + t.answer().substring(0, Math.min(t.answer().length(), 800)))
                .collect(Collectors.joining("\n"));
        String description = question + (product == null ? "" : "\nMã sản phẩm: " + product) + "\n" + transcript;
        var request = new WebIntakeRequest("[Chat] " + question.substring(0, Math.min(question.length(), 240)),
                description, null, null, List.of());
        WebIntakeResponse created = intake.submitWebRequest("chat-" + conversation, request, principal);
        Objects.requireNonNull(created.ticketId());
        return created;
    }

    /** Transfer only the explicitly selected, cookie-owned conversation after sign-in. */
    public ChatHistory claim(String guest, HelpdeskUserPrincipal principal, UUID id) {
        String user = "user:" + principal.userId();
        return transactions.execute(status -> {
            lock(guest);
            lock(user);
            var anonymous = history(guest, null);
            var current = last(anonymous);
            var account = last(history(user, null));
            if (current == null || current.endedMs() != null || !current.conversationId().equals(id.toString()) ||
                    waiting(account) || (account != null && account.id() > current.id())) throw conflict();
            db.update("UPDATE store_chat_turn SET owner_key=? WHERE owner_key=? AND conversation_id=?", user,guest,id.toString());
            db.update("UPDATE store_chat_stream SET last_turn=? WHERE owner_key=?", current.id(), user);
            db.update("UPDATE store_chat_stream SET last_turn=(SELECT COALESCE(MAX(id),0) FROM store_chat_turn WHERE owner_key=?) WHERE owner_key=?", guest, guest);
            if ("HANDOFF".equals(current.outcome()) && clock.millis() - current.sentMs() < ChatContext.END) {
                var recent = anonymous.turns().stream().filter(t -> t.id()!=current.id() && t.conversationId().equals(id.toString())).toList();
                WebIntakeResponse created = createTicket(principal, id.toString(), recent, current.question(), current.productId());
                db.update("UPDATE store_chat_turn SET ticket_id=?,answer=? WHERE id=?", created.ticketId(),
                        handoffReply(created.ticketCode()), current.id());
            }
            return history(user,null);
        });
    }
}
