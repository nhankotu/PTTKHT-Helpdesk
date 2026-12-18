package com.helpdesk.integration;

import com.helpdesk.modules.identity.dto.AuthResponse;
import com.helpdesk.modules.identity.dto.RegisterRequest;
import com.helpdesk.modules.store.StoreController.Cart;
import com.helpdesk.modules.store.StoreController.Product;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.web.client.TestRestTemplate;
import org.springframework.http.*;

import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

class StoreIntegrationTest extends AbstractMySqlIntegrationTest {
    @Autowired TestRestTemplate http;
    @Autowired org.springframework.jdbc.core.JdbcTemplate jdbc;

    @Test void guestRatingRequiresOwnCookieAndValidStars() {
        String url = "/api/v1/guest/chat";
        var guest = new HttpHeaders();
        guest.add(HttpHeaders.COOKIE, http.getForEntity(url, String.class).getHeaders()
                .getFirst(HttpHeaders.SET_COOKIE).split(";")[0]);
        var turn = http.postForObject(url,new HttpEntity<>(Map.of("question","Xin chào",
                "requestId",UUID.randomUUID(),"lastId",0),guest),com.fasterxml.jackson.databind.JsonNode.class)
                .path("turns").path(0);
        var payload = new java.util.HashMap<String,Object>();
        payload.put("conversationId",turn.path("conversationId").asText());
        payload.put("lastId",turn.path("id").asLong());
        payload.put("rating",6);
        assertThat(http.postForEntity(url+"/finish",new HttpEntity<>(payload,guest),String.class)
                .getStatusCode().is4xxClientError()).isTrue();
        payload.put("rating",2);
        assertThat(http.postForEntity(url+"/finish",new HttpEntity<>(payload,guest),String.class)
                .getStatusCode()).isEqualTo(HttpStatus.OK);
        payload.put("rating",4);
        assertThat(http.postForEntity(url+"/finish",new HttpEntity<>(payload,guest),String.class)
                .getStatusCode()).isEqualTo(HttpStatus.CONFLICT);
    }

    @Test void onlyOwnerCanFinishRateOnceAndStartFresh() {
        String url = "/api/v1/customer/chat";
        var owner = customer();
        var first = http.postForObject(url, new HttpEntity<>(Map.of("requestId",UUID.randomUUID(),
                "question","Xin chào","lastId",0),owner),com.fasterxml.jackson.databind.JsonNode.class).path("turns").path(0);
        long id = first.path("id").asLong();
        String conversation = first.path("conversationId").asText();
        var rating = Map.of("conversationId",conversation,"lastId",id,"rating",5);
        assertThat(http.postForEntity(url+"/finish",new HttpEntity<>(rating,customer()),String.class)
                .getStatusCode()).isEqualTo(HttpStatus.CONFLICT);
        var finish = Map.of("conversationId",conversation,"lastId",id);
        assertThat(http.postForEntity(url+"/finish",new HttpEntity<>(finish,owner),String.class)
                .getStatusCode()).isEqualTo(HttpStatus.OK);
        for(int i=0;i<2;i++) {
            var result = http.postForObject(url+"/finish",new HttpEntity<>(rating,owner),com.fasterxml.jackson.databind.JsonNode.class);
            assertThat(result.path("turns").path(0).path("aiRating").asInt()).isEqualTo(5);
        }
        var next = http.postForObject(url,new HttpEntity<>(Map.of("requestId",UUID.randomUUID(),
                "question","Xin chào","lastId",id),owner),com.fasterxml.jackson.databind.JsonNode.class);
        assertThat(next.path("turns").path(1).path("conversationId").asText()).isNotEqualTo(conversation);
        assertThat(http.postForEntity(url+"/finish",new HttpEntity<>(rating,owner),String.class)
                .getStatusCode()).isEqualTo(HttpStatus.CONFLICT);
    }

    @Test void chatSurvivesReloadAndExpiresWithoutRevivingTickets() {
        String url = "/api/v1/guest/chat";
        var guest = new HttpHeaders();
        guest.add(HttpHeaders.COOKIE, http.getForEntity(url, String.class).getHeaders()
                .getFirst(HttpHeaders.SET_COOKIE).split(";")[0]);
        var first = new HttpEntity<>(Map.of("requestId",UUID.randomUUID(),"question","Máy này giá bao nhiêu?",
                "viewingId","laptop","lastId",0),guest);
        var reply = http.postForObject(url, first, com.fasterxml.jackson.databind.JsonNode.class);
        var turn = reply.path("turns").path(0);
        assertThat(turn.path("answer").asText()).contains("Laptop Air 13");
        assertThat(http.postForObject(url,first,com.fasterxml.jackson.databind.JsonNode.class).path("turns").size()).isOne();
        assertThat(http.getForObject(url, String.class)).doesNotContain("Laptop Air 13");
        long id = turn.path("id").asLong();
        jdbc.update("UPDATE store_chat_turn SET sent_ms=sent_ms-1800000 WHERE id=?",id);
        var next = new HttpEntity<>(Map.of("requestId", UUID.randomUUID(),"question","Giá bao nhiêu?", "lastId",id),guest);
        var prompt = http.postForObject(url,next,com.fasterxml.jackson.databind.JsonNode.class).path("turns").path(1);
        assertThat(prompt.path("outcome").asText()).isEqualTo("CONFIRM");
        assertThat(prompt.path("conversationId")).isEqualTo(turn.path("conversationId"));
        var resume = new HttpEntity<>(Map.of("requestId", UUID.randomUUID(),"question","Đúng rồi","resume",true,
                "lastId",prompt.path("id").asLong()),guest);
        var resumed = http.postForObject(url,resume,com.fasterxml.jackson.databind.JsonNode.class).path("turns").path(2);
        assertThat(resumed.path("answer").asText()).contains("Laptop Air 13");
        jdbc.update("UPDATE store_chat_turn SET sent_ms=sent_ms-86400000 WHERE id=?",resumed.path("id").asLong());
        var fresh = new HttpEntity<>(Map.of("requestId",UUID.randomUUID(),"question","Giá bao nhiêu?",
                "lastId",resumed.path("id").asLong()),guest);
        var reset = http.postForObject(url,fresh,com.fasterxml.jackson.databind.JsonNode.class).path("turns").path(3);
        assertThat(reset.path("conversationId")).isNotEqualTo(turn.path("conversationId"));
        assertThat(reset.path("outcome").asText()).isEqualTo("ASK");
        var issue = new HttpEntity<>(Map.of("requestId", UUID.randomUUID(),"question","Máy bị lỗi",
                "lastId",reset.path("id").asLong()),guest);
        var handoff = http.postForObject(url, issue,com.fasterxml.jackson.databind.JsonNode.class).path("turns").path(4);
        assertThat(handoff.path("ticketId").isNull()).isTrue();
        var member = customer();
        member.add(HttpHeaders.COOKIE,guest.getFirst(HttpHeaders.COOKIE));
        String account = "/api/v1/customer/chat";
        var claim = new HttpEntity<>(Map.of("conversationId",handoff.path("conversationId").asText()),member);
        var linked = http.postForObject(account+"/claim",claim,com.fasterxml.jackson.databind.JsonNode.class);
        assertThat(linked.path("turns").size()).isEqualTo(2);
        var ticket = linked.path("turns").path(1);
        assertThat(ticket.path("ticketId").asLong()).isPositive();
        var premature = Map.of("conversationId",ticket.path("conversationId").asText(),
                "lastId",ticket.path("id").asLong(),"rating",4);
        assertThat(http.postForEntity(account+"/finish",new HttpEntity<>(premature,member),String.class)
                .getStatusCode()).isEqualTo(HttpStatus.CONFLICT);
        jdbc.update("UPDATE store_chat_turn SET sent_ms=sent_ms-86400000 WHERE id=?",ticket.path("id").asLong());
        var blocked = new HttpEntity<>(Map.of("requestId",UUID.randomUUID(),"question","Xin chào",
                "lastId",ticket.path("id").asLong()),member);
        assertThat(http.postForEntity(account,blocked,String.class).getStatusCode()).isEqualTo(HttpStatus.CONFLICT);
        assertThat(http.exchange(account,HttpMethod.GET,new HttpEntity<>(customer()),String.class).getBody())
                .doesNotContain("Máy bị lỗi");
    }

    static final String CART = "/api/v1/customer/cart";

    private HttpHeaders customer() {
        var request = new RegisterRequest("Store test", UUID.randomUUID() + "@example.com", "Password123!", null);
        var auth = http.postForObject("/api/v1/auth/register", request, AuthResponse.class);
        var headers = new HttpHeaders();
        headers.setBearerAuth(auth.accessToken());
        return headers;
    }

    @Test
    void publicCommentsAreSharedPerProductWhileGuestCartsStayPrivate() {
        String guestUrl = "/api/v1/guest/cart";
        String comments = "/api/v1/products/phone/comments";
        var visit = http.getForEntity(guestUrl, Cart.class);
        String cookie = visit.getHeaders().getFirst(HttpHeaders.SET_COOKIE);
        assertThat(cookie).contains("HttpOnly");
        var guest = new HttpHeaders();
        guest.add(HttpHeaders.COOKIE, cookie.split(";")[0]);
        Cart update = new Cart(0L, Map.of("phone", 2));
        var saved = http.exchange(guestUrl, HttpMethod.PUT, new HttpEntity<>(update, guest), Cart.class);
        assertThat(saved.getBody()).isEqualTo(new Cart(1L, update.items()));
        assertThat(http.getForObject(guestUrl, Cart.class).items()).isEmpty();
        assertThat(http.exchange(guestUrl, HttpMethod.PUT, new HttpEntity<>(update, guest), String.class)
                .getStatusCode()).isEqualTo(HttpStatus.CONFLICT);

        var member = customer();
        var post = Map.of("text", "Public product comment");
        assertThat(http.postForEntity(comments, new HttpEntity<>(post, member), String.class)
                .getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(http.getForObject(comments, String.class)).contains("Public product comment")
                .doesNotContain("guest_hash", "userId", "email");
        assertThat(http.getForObject("/api/v1/products/watch/comments", String.class))
                .doesNotContain("Public product comment");
        assertThat(http.postForEntity(comments, new HttpEntity<>(Map.of("text", "Guest comment"), guest),
                String.class).getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(http.exchange(comments, HttpMethod.GET, new HttpEntity<>(customer()), String.class)
                .getBody()).contains("Guest comment", "Public product comment");

        member.add(HttpHeaders.COOKIE, cookie.split(";")[0]);
        var body = new HttpEntity<>(Map.of("version", 0, "guestVersion", 1), member);
        assertThat(http.postForObject(CART + "/merge", body, Cart.class))
                .isEqualTo(new Cart(1L, update.items()));
        assertThat(http.postForEntity(CART + "/merge", body, String.class).getStatusCode())
                .isEqualTo(HttpStatus.CONFLICT);
        assertThat(http.exchange(guestUrl, HttpMethod.GET, new HttpEntity<>(guest), Cart.class)
                .getBody().items()).isEmpty();
    }

    @Test
    void publicCatalogAndPrivateVersionedCarts() {
        Product[] products = http.getForObject("/api/v1/products", Product[].class);
        assertThat(products).hasSize(120).extracting(Product::id).doesNotHaveDuplicates().contains("iphone-18-pro");
        assertThat(http.getForEntity(CART, String.class).getStatusCode().is4xxClientError()).isTrue();
        var first = customer();
        var second = customer();
        Cart initial = new Cart(0L, Map.of("phone", 2));
        Cart saved = http.exchange(CART, HttpMethod.PUT, new HttpEntity<>(initial, first), Cart.class).getBody();
        assertThat(saved).isEqualTo(new Cart(1L, initial.items()));
        assertThat(http.exchange(CART, HttpMethod.GET, new HttpEntity<>(second), Cart.class).getBody())
                .isEqualTo(new Cart(0L, Map.of()));
        assertThat(http.exchange(CART, HttpMethod.PUT, new HttpEntity<>(initial, first), String.class).getStatusCode())
                .isEqualTo(HttpStatus.CONFLICT);
        for (var invalid : java.util.List.of(Map.of("missing-item", 1), Map.of("phone", 100))) {
            var body = new HttpEntity<>(new Cart(1L, invalid), first);
            assertThat(http.exchange(CART, HttpMethod.PUT, body, String.class).getStatusCode())
                    .isEqualTo(HttpStatus.BAD_REQUEST);
        }
        assertThat(http.exchange(CART, HttpMethod.GET, new HttpEntity<>(first), Cart.class).getBody()).isEqualTo(saved);
        var empty = new HttpEntity<>(new Cart(1L, Map.of()), first);
        assertThat(http.exchange(CART, HttpMethod.PUT, empty, Cart.class).getBody()).isEqualTo(new Cart(2L, Map.of()));
    }
}
