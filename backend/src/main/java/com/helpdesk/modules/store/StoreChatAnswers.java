package com.helpdesk.modules.store;

import com.helpdesk.common.security.HelpdeskUserPrincipal;
import com.helpdesk.modules.knowledge.rag.pipeline.RagPipeline;
import com.helpdesk.modules.knowledge.rag.pipeline.RagContracts.*;
import com.helpdesk.modules.store.StoreChatController.*;
import com.helpdesk.modules.store.StoreController.Product;
import org.springframework.stereotype.Service;

import java.text.NumberFormat;
import java.util.*;
import java.util.concurrent.Semaphore;
import java.util.stream.Collectors;
import static com.helpdesk.modules.store.ChatContext.*;

@Service
public class StoreChatAnswers {
    private final StoreService store;
    private final RagPipeline rag;
    private final Semaphore capacity = new Semaphore(4);

    public StoreChatAnswers(StoreService store, RagPipeline rag) {
        this.store = store;
        this.rag = rag;
    }

    record Reply(String kind, String text, String product, String citations) {}

    private static Reply reply(String kind, String text, Product product) {
        return new Reply(kind, text, product == null ? null : product.id(), "");
    }

    private static String price(long value) {
        return NumberFormat.getIntegerInstance(Locale.forLanguageTag("vi-VN")).format(value) + " ₫";
    }

    Reply answer(HelpdeskUserPrincipal principal, String owner, ChatQuestion body, ChatTurn last,
                 long age, List<ChatTurn> recent) {
        var products = store.products();
        var previous = last == null ? null : find(products, last.productId());
        boolean pending = last != null && last.outcome().equals("CONFIRM");
        String response = words(body.question());
        boolean confirming = pending && age < END && response.matches("dung|dung roi|phai|phai roi|co|ok|vang|uh|u");
        if (pending && response.matches("khong|khong phai|sai roi|may khac|doi chu de"))
            return reply("ASK", "Bạn muốn hỏi về sản phẩm nào?", null);
        boolean resume = (body.resume() || confirming) && previous != null && last.ticketId() == null;
        String question = resume && pending && age < END ? last.question() : body.question();
        String q = words(question);
        var matches = mentioned(q, products);
        var topic = resolve(q, age, previous, find(products, body.viewingId()),
                matches.size() == 1 ? matches.get(0) : null, resume, pending);
        Product product = topic.product();
        if (q.startsWith("tiep tuc tu van ") && matches.size() == 1)
            return reply("ANSWER", "Mình sẽ tiếp tục tư vấn " + product.name() + ". Bạn muốn hỏi gì?", product);
        if (matches.isEmpty() && q.matches(".*\\b(iphone|galaxy|xiaomi|oppo|samsung|redmi|macbook) [a-z]*[0-9]+.*")
                && !q.matches(".*\\b(chinh sach|bao hanh|doi tra)\\b.*"))
            return reply("ASK", "Bạn vui lòng chọn đúng mẫu máy trên trang sản phẩm để mình tư vấn nhé.", null);
        if (topic.confirm()) return reply("CONFIRM", "Bạn đang hỏi về " + product.name() + " phải không?", product);
        if (resume && (!pending || age >= END))
            return reply("ANSWER", "Mình sẽ tiếp tục tư vấn " + product.name() + ". Bạn muốn hỏi gì?", product);
        if (q.matches("(xin chao|chao|hello|hi|alo)( ban| shop)?"))
            return reply("ANSWER", "Chào bạn! Mình có thể giúp gì cho bạn?", product);
        if (q.matches(".*\\b(nhan vien|nguoi that|tong dai|agent|human)\\b.*") && !q.matches(".*\\b(khieu nai|bi loi|hoan tien|tru tien|bi hong)\\b.*"))
            return reply("ASK", "Bạn mô tả vấn đề cần hỗ trợ để mình kiểm tra nhé.", product);
        if (q.matches(".*\\b(hoan tien|khieu nai|boi thuong|bi loi|bi hong|tru tien|mat tien|doi may|otp|mat khau)\\b.*"))
            return handoff(product);

        if (q.matches(".*\\b(them|xoa|bo|doi so luong)\\b.*\\bgio\\b.*"))
            return reply("ASK", "Bạn vui lòng kiểm tra sản phẩm và xác nhận trực tiếp trên trang giỏ hàng.", product);
        if (q.matches(".*\\b(gio hang|tong tien gio)\\b.*")) {
            var cart = principal == null ? store.guestCart(HexFormat.of().parseHex(owner.substring(6))) : store.cart(principal.userId());
            long total = products.stream().mapToLong(p -> p.price() * cart.items().getOrDefault(p.id(), 0)).sum();
            return reply("ANSWER", cart.items().isEmpty() ? "Giỏ hàng đang trống." : "Tổng tiền tạm tính: " + price(total), product);
        }
        if (q.matches(".*\\b(ton kho|con hang|het hang)\\b.*")) {
            if (product == null) return reply("ASK","Bạn muốn kiểm tra sản phẩm nào?",null);
            return handoff(product);
        }
        if (q.contains("so sanh")) {
            var pair = new LinkedHashSet<>(matches);
            if (q.contains("truoc") && age < END && previous != null) pair.add(previous);
            if (pair.size()<2 && find(products,body.viewingId()) != null) pair.add(find(products,body.viewingId()));
            if (pair.size()!=2) return reply("ASK","Bạn muốn so sánh hai sản phẩm nào?",product);
            return reply("ANSWER", pair.stream().map(p -> p.name()+" · "+price(p.price())+"\n"+p.summary())
                    .collect(Collectors.joining("\n\n")), null);
        }
        if (q.matches(".*\\b(gia|man hinh|pin|ram|camera|thong so|cau hinh|con hang|mau|trong hop|phu kien|dung luong)\\b.*")
                && !q.matches(".*\\b(chinh sach|bao hanh|giao hang|doi tra|don hang)\\b.*")) {
            if (product == null || matches.size()>1)
                return reply("ASK", "Bạn muốn hỏi về sản phẩm nào? Hãy nhập tên đầy đủ hoặc mở trang sản phẩm.", null);
            if (q.contains("gia") && !q.contains("danh gia"))
                return reply("ANSWER", product.name()+" hiện có giá "+price(product.price())+".",product);
            if (q.contains("phu kien") || q.contains("trong hop"))
                return reply("ANSWER",product.name()+" · "+product.box(),product);
            var details = product.specs().stream().filter(s -> s.size()>=2 && (q.contains("thong so") || q.contains("cau hinh")
                    || q.contains(words(s.get(0))) || (q.contains("mau") && words(s.get(0)).contains("mau"))
                    || (q.contains("camera") && words(s.get(0)).contains("camera"))))
                    .map(s -> s.get(0)+": "+s.get(1)).collect(Collectors.joining("\n"));
            if (!details.isBlank()) return reply("ANSWER", product.name()+"\n"+details, product);
        }
        if (!capacity.tryAcquire()) return reply("ASK", "Hệ thống đang bận. Bạn vui lòng thử lại sau ít phút.", product);
        try {
            var sources = new ArrayList<Source>();
            sources.add(new Source("question",question));
            if (product != null) sources.add(new Source("subject",product.name()));
            if (!topic.expired() && !pending && Objects.equals(product,previous)) {
                for (int i=recent.size()-1; i>=0; i--) {
                    var turn = recent.get(i);
                    if (i+1 < recent.size() && recent.get(i+1).sentMs()-turn.sentMs() >= IDLE) break;
                    if (!Objects.equals(turn.productId(), product == null ? null : product.id()) || sources.size()>=5) break;
                    sources.add(new Source("message:"+turn.id(),turn.question()));
                    if (turn.outcome().equals("CONFIRM") || turn.outcome().equals("HANDOFF")) break;
                }
            }
            var draft = rag.customerAnswer(question, sources).draft();
            if (draft.decision()==Decision.ANSWER && !draft.citations().isEmpty())
                return new Reply("ANSWER",draft.text(),product == null ? null : product.id(),
                        draft.citations().stream().map(Evidence::articleCode).distinct().collect(Collectors.joining(", ")));
            if (draft.decision()==Decision.ASK_CLARIFICATION && (last == null || !last.outcome().equals("ASK") || topic.expired()))
                return reply("ASK", draft.text(),product);
            return handoff(product);
        } finally {
            capacity.release();
        }
    }

    private Reply handoff(Product product) {
        return reply("HANDOFF","Vấn đề này cần nhân viên kiểm tra. Hãy đăng nhập để chuyển cuộc trò chuyện.", product);
    }
}
