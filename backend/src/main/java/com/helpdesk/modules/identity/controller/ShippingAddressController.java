package com.helpdesk.modules.identity.controller;

import com.helpdesk.common.security.SecurityUtils;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/customer/shipping-address")
@PreAuthorize("hasRole('CUSTOMER')")
public class ShippingAddressController {
    private final JdbcTemplate jdbc;

    public ShippingAddressController(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public record ShippingAddress(
            @NotBlank @Size(max = 150) String recipient,
            @NotBlank @Size(max = 30) @Pattern(regexp = "[+]?[0-9](?:[ .()-]*[0-9]){8,14}") String phone,
            @NotBlank @Size(max = 100) String province,
            @NotBlank @Size(max = 100) String ward,
            @NotBlank @Size(max = 255) String street
    ) {}

    @GetMapping
    public ResponseEntity<ShippingAddress> getShippingAddress() {
        var addresses = jdbc.query("""
                SELECT recipient, phone, province, ward, street FROM shipping_address WHERE user_id = ?
                """, (rs, i) -> new ShippingAddress(rs.getString("recipient"), rs.getString("phone"),
                rs.getString("province"), rs.getString("ward"), rs.getString("street")),
                SecurityUtils.requireCurrentPrincipal().userId());
        return addresses.isEmpty() ? ResponseEntity.noContent().build() : ResponseEntity.ok(addresses.get(0));
    }

    @PutMapping
    public ResponseEntity<Void> saveShippingAddress(@Valid @RequestBody ShippingAddress address) {
        jdbc.update("""
                INSERT INTO shipping_address (user_id, recipient, phone, province, ward, street)
                VALUES (?, ?, ?, ?, ?, ?) AS incoming
                ON DUPLICATE KEY UPDATE recipient = incoming.recipient, phone = incoming.phone,
                    province = incoming.province, ward = incoming.ward, street = incoming.street
                """, SecurityUtils.requireCurrentPrincipal().userId(), address.recipient().strip(),
                address.phone().strip(), address.province().strip(), address.ward().strip(), address.street().strip());
        return ResponseEntity.noContent().build();
    }
}
