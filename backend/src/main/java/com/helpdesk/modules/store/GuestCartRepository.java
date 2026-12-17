package com.helpdesk.modules.store;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.helpdesk.modules.store.StoreController.Cart;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.util.Map;

@Repository
class GuestCartRepository {
    private final JdbcTemplate jdbc;
    private final ObjectMapper mapper;

    GuestCartRepository(JdbcTemplate jdbc, ObjectMapper mapper) {
        this.jdbc = jdbc;
        this.mapper = mapper;
    }

    Cart read(byte[] guest) {
        return jdbc.query("""
                SELECT JSON_OBJECT('version',version,'items',items) FROM store_guest_cart
                WHERE guest_hash = ? AND expires_at > UTC_TIMESTAMP()
                """, rs -> {
            if (!rs.next()) return new Cart(0L, Map.of());
            try {
                return mapper.readValue(rs.getString(1), Cart.class);
            } catch (JsonProcessingException ex) {
                throw new IllegalStateException("Invalid guest cart", ex);
            }
        }, guest);
    }

    boolean replace(byte[] guest, Cart cart) {
        if (cart.version() == 0) {
            jdbc.update("""
                    INSERT INTO store_guest_cart (guest_hash,version,items,expires_at)
                    VALUES (?,0,JSON_OBJECT(),UTC_TIMESTAMP()+INTERVAL 30 DAY)
                    ON DUPLICATE KEY UPDATE version=IF(expires_at<=UTC_TIMESTAMP(),0,version)
                    """, guest);
        }
        try {
            return jdbc.update("""
                    UPDATE store_guest_cart SET version=version+1, items=?, expires_at=UTC_TIMESTAMP()+INTERVAL 30 DAY
                    WHERE guest_hash=? AND version=? AND (version=0 OR expires_at>UTC_TIMESTAMP())
                    """, mapper.writeValueAsString(cart.items()), guest, cart.version()) == 1;
        } catch (JsonProcessingException ex) {
            throw new IllegalStateException(ex);
        }
    }
}
