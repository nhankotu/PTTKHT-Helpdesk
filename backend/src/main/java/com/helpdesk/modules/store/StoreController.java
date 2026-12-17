package com.helpdesk.modules.store;

import com.helpdesk.common.security.SecurityUtils;
import jakarta.validation.Valid;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.time.Instant;
import jakarta.validation.constraints.*;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1")
public class StoreController {
    private final StoreService store;

    public StoreController(StoreService store) {
        this.store = store;
    }

    public record Product(String id, String name, String group, long price, Long originalPrice,
                          String brand, String image, String fallbackImage, String summary,
                          String description, List<List<String>> specs, String box,
                          Double rating, Integer reviewCount) {}

    public record Cart(@NotNull @PositiveOrZero Long version,
                       @NotNull @Size(max = 1000)
                       Map<@Pattern(regexp = "[a-zA-Z0-9-]{1,100}") String,
                           @NotNull @Min(1) @Max(99) Integer> items) {}

    @GetMapping("/products")
    public List<Product> products() {
        return store.products();
    }

    public record Merge(@NotNull @PositiveOrZero Long version, @NotNull @Positive Long guestVersion) {}
    public record Comment(long id, String text, Instant time, String author) {}
    public record NewComment(@NotBlank @Size(max = 1000) String text) {}

    @GetMapping("/guest/cart")
    public Cart guestCart(HttpServletRequest request, HttpServletResponse response) {
        return store.guestCart(GuestIdentity.get(request, response));
    }

    @PutMapping("/guest/cart")
    public Cart replaceGuest(HttpServletRequest request, @Valid @RequestBody Cart cart) {
        return store.replaceGuest(GuestIdentity.get(request, null), cart);
    }

    @PostMapping(value = "/customer/cart/merge", consumes = "application/json")
    public Cart merge(HttpServletRequest request, @Valid @RequestBody Merge merge) {
        return store.merge(SecurityUtils.requireCurrentPrincipal().userId(), GuestIdentity.get(request, null), merge);
    }

    @GetMapping("/products/{id}/comments")
    public List<Comment> comments(@PathVariable String id) {
        return store.comments(id);
    }

    @PostMapping(value = "/products/{id}/comments", consumes = "application/json")
    public Comment comment(@PathVariable String id, @Valid @RequestBody NewComment body, HttpServletRequest request) {
        Long user = SecurityUtils.getCurrentPrincipalOptional().map(p -> p.userId()).orElse(null);
        return store.comment(id, user, user == null ? GuestIdentity.get(request, null) : null, body.text().strip());
    }

    @GetMapping("/customer/cart")
    public Cart cart() {
        return store.cart(SecurityUtils.requireCurrentPrincipal().userId());
    }

    @PutMapping("/customer/cart")
    public Cart replace(@Valid @RequestBody Cart cart) {
        return store.replace(SecurityUtils.requireCurrentPrincipal().userId(), cart);
    }
}
