package com.helpdesk.modules.store;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.helpdesk.modules.store.StoreController.Cart;
import com.helpdesk.modules.store.StoreController.Product;
import com.helpdesk.modules.store.StoreController.Comment;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;

import java.util.*;

@Repository
class StoreRepository {
    private final JdbcTemplate jdbc;
    private final ObjectMapper mapper;

    StoreRepository(JdbcTemplate jdbc, ObjectMapper mapper) {
        this.jdbc = jdbc;
        this.mapper = mapper;
    }

    List<Product> products() {
        return jdbc.query("""
                SELECT JSON_SET(details, '$.id', id, '$.name', name, '$.group', category, '$.price', price)
                FROM store_product ORDER BY display_order
                """, (rs, row) -> {
            try {
                return mapper.readValue(rs.getString(1), Product.class);
            } catch (JsonProcessingException e) {
                throw new IllegalStateException("Invalid product metadata at row " + row, e);
            }
        });
    }

    Cart cart(long userId) {
        return jdbc.query("""
                SELECT c.version, i.product_id, i.quantity FROM store_cart c
                LEFT JOIN store_cart_item i ON i.user_id = c.user_id WHERE c.user_id = ?
                """, rs -> {
            long version = 0;
            Map<String, Integer> items = new LinkedHashMap<>();
            while (rs.next()) {
                version = rs.getLong(1);
                if (rs.getString(2) != null) items.put(rs.getString(2), rs.getInt(3));
            }
            return new Cart(version, items);
        }, userId);
    }

    private static final org.springframework.jdbc.core.RowMapper<Comment> COMMENT_ROW =
            (rs, row) -> new Comment(rs.getLong("id"), rs.getString("body"),
                    rs.getTimestamp("created_at").toInstant(), rs.getBoolean("member") ? "Thành viên" : "Khách");

    List<Comment> comments(String product) {
        return jdbc.query("""
                SELECT id, body, created_at, user_id IS NOT NULL AS member FROM store_product_comment
                WHERE product_id=? ORDER BY id DESC
                """, COMMENT_ROW, product);
    }

    Comment comment(String product, Long user, byte[] guest, String text) {
        jdbc.update("INSERT INTO store_product_comment(product_id,user_id,guest_hash,body) VALUES (?,?,?,?)",
                product, user, guest, text);
        return jdbc.queryForObject("""
                SELECT id, body, created_at, user_id IS NOT NULL AS member
                FROM store_product_comment WHERE id=LAST_INSERT_ID()
                """, COMMENT_ROW);
    }

    boolean advanceVersion(long userId, long version) {
        jdbc.update("INSERT INTO store_cart(user_id) VALUES (?) ON DUPLICATE KEY UPDATE version = version", userId);
        return jdbc.update("UPDATE store_cart SET version = version + 1 WHERE user_id = ? AND version = ?",
                userId, version) == 1;
    }

    boolean hasProducts(Set<String> ids) {
        if (ids.isEmpty()) return true;
        Integer count = new NamedParameterJdbcTemplate(jdbc).queryForObject(
                "SELECT COUNT(*) FROM store_product WHERE id IN (:ids)", Map.of("ids", ids), Integer.class);
        return Objects.equals(count, ids.size());
    }

    void replaceItems(long userId, Map<String, Integer> items) {
        jdbc.update("DELETE FROM store_cart_item WHERE user_id = ?", userId);
        if (items.isEmpty()) return;
        jdbc.batchUpdate("INSERT INTO store_cart_item(user_id, product_id, quantity) VALUES (?, ?, ?)",
                items.entrySet(), 100, (ps, entry) -> {
                    ps.setLong(1, userId);
                    ps.setString(2, entry.getKey());
                    ps.setInt(3, entry.getValue());
                });
    }
}
