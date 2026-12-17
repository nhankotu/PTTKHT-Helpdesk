package com.helpdesk.modules.store;

import com.helpdesk.common.exception.BusinessException;
import com.helpdesk.common.exception.ErrorCode;
import com.helpdesk.modules.store.StoreController.Cart;
import com.helpdesk.modules.store.StoreController.Product;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Map;
import java.util.HashMap;
import java.util.Set;
import com.helpdesk.modules.store.StoreController.Comment;
import com.helpdesk.modules.store.StoreController.Merge;

@Service
public class StoreService {
    private final StoreRepository repository;

    private final GuestCartRepository guests;

    public StoreService(StoreRepository repository, GuestCartRepository guests) {
        this.repository = repository;
        this.guests = guests;
    }

    @Transactional(readOnly = true)
    public List<Product> products() {
        return repository.products();
    }

    @Transactional(readOnly = true)
    public Cart cart(long userId) {
        return repository.cart(userId);
    }

    @Transactional
    public Cart replace(long userId, Cart cart) {
        if (!repository.advanceVersion(userId, cart.version())) {
            throw new BusinessException(HttpStatus.CONFLICT, ErrorCode.OPTIMISTIC_LOCK_CONFLICT,
                    "Giỏ hàng đã được cập nhật ở nơi khác. Hãy kiểm tra lại.");
        }
        validateProducts(cart.items().keySet());
        repository.replaceItems(userId, cart.items());
        return new Cart(cart.version() + 1, cart.items());
    }

    private void validateProducts(Set<String> ids) {
        if (!repository.hasProducts(ids)) {
            throw new BusinessException(HttpStatus.BAD_REQUEST, ErrorCode.VALIDATION_ERROR,
                    "Giỏ hàng chứa mã sản phẩm không tồn tại.");
        }
    }

    public Cart guestCart(byte[] guest) {
        return guests.read(guest);
    }

    @Transactional
    public Cart replaceGuest(byte[] guest, Cart cart) {
        validateProducts(cart.items().keySet());
        if (!guests.replace(guest, cart)) throw conflict();
        return new Cart(cart.version() + 1, cart.items());
    }

    @Transactional
    public Cart merge(long userId, byte[] guest, Merge request) {
        Cart source = guests.read(guest);
        Cart target = repository.cart(userId);
        if (!source.version().equals(request.guestVersion()) || source.items().isEmpty()
                || !target.version().equals(request.version())) throw conflict();
        var items = new HashMap<>(target.items());
        source.items().forEach((id, quantity) -> items.merge(id, quantity, Integer::sum));
        if (items.size() > 1000 || items.values().stream().anyMatch(q -> q > 99)) {
            throw new BusinessException(HttpStatus.BAD_REQUEST, ErrorCode.VALIDATION_ERROR,
                    "Số lượng sau khi gộp vượt giới hạn giỏ hàng.");
        }
        // Both conditional updates must succeed in this transaction.
        replaceGuest(guest, new Cart(source.version(), Map.of()));
        return replace(userId, new Cart(target.version(), items));
    }

    private BusinessException conflict() {
        return new BusinessException(HttpStatus.CONFLICT, ErrorCode.OPTIMISTIC_LOCK_CONFLICT,
                "Giỏ hàng đã thay đổi. Hãy kiểm tra lại.");
    }

    public List<Comment> comments(String product) {
        return repository.comments(product);
    }

    @Transactional
    public Comment comment(String product, Long user, byte[] guest, String text) {
        validateProducts(Set.of(product));
        return repository.comment(product, user, guest, text);
    }
}
