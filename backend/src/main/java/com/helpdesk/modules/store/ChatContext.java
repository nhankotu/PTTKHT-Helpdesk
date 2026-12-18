package com.helpdesk.modules.store;

import com.helpdesk.modules.store.StoreController.Product;
import java.time.Duration;
import java.util.*;
import static com.helpdesk.modules.knowledge.rag.pipeline.RagGuards.fold;

/** Browsing a product is distinct from choosing it as the topic of a conversation. */
final class ChatContext {
    static final long IDLE = Duration.ofMinutes(30).toMillis();
    static final long END = Duration.ofHours(24).toMillis();

    record Topic(Product product, boolean confirm, boolean fresh, boolean expired) {}

    static String words(String text) {
        return fold(text).replaceAll("[^a-z0-9]+", " ").strip();
    }

    static List<Product> mentioned(String q, List<Product> products) {
        String sentence = " " + q + " ";
        var matches = products.stream().filter(p -> sentence.contains(" " + words(p.name().split("\\|")[0]) + " ")).toList();
        if (matches.isEmpty()) {
            // A model name without storage is useful only if it identifies a single variant.
            matches = products.stream().filter(p -> {
                String model = words(p.name().split("\\|")[0]).replaceFirst(" \\d+ ?(gb|tb).*", "");
                return model.length() >= 5 && sentence.contains(" " + model + " ");
            }).toList();
            return matches;
        }
        var exact = matches;
        return matches.stream().filter(p -> exact.stream().noneMatch(other ->
                other != p && words(other.name()).startsWith(words(p.name()) + " "))).toList();
    }

    static Product find(List<Product> products, String id) {
        return products.stream().filter(p -> p.id().equals(id)).findFirst().orElse(null);
    }

    static Topic resolve(String q, long age, Product previous, Product viewing, Product named,
                         boolean resume, boolean pending) {
        boolean fresh = age >= END;
        boolean expired = age >= IDLE;
        if (named != null) return new Topic(named, false, fresh, expired);
        if (resume && previous != null) return new Topic(previous, false, fresh, expired);
        if (q.matches(".*\\b(may khac|san pham khac|doi chu de|van de moi)\\b.*"))
            return new Topic(null, false, fresh, true);
        if (viewing != null && q.matches(".*\\b(may nay|san pham nay|chiec nay|dang xem)\\b.*"))
            return new Topic(viewing, false, fresh, expired);
        if (fresh) return new Topic(viewing, false, true, true);
        if (previous != null && q.matches(".*\\b(luc nay|may truoc|san pham truoc|vua hoi)\\b.*"))
            return new Topic(previous, false, false, expired);
        if (previous != null && (expired || pending)) {
            boolean ambiguous = q.matches(".*\\b(mau|gia|bao nhieu|con hang|pin|man hinh|may do|may nay|cai do|ram|camera|them vao gio|dung luong|thong so|phu kien)\\b.*")
                    && !q.matches(".*\\b(don hang|chinh sach|bao hanh|giao hang|doi tra|tong tien)\\b.*");
            return new Topic(ambiguous ? previous : null, ambiguous, false, true);
        }
        return new Topic(previous != null ? previous : viewing, false, false, false);
    }
}
