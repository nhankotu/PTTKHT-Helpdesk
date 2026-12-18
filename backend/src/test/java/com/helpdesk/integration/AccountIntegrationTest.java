package com.helpdesk.integration;

import com.helpdesk.modules.identity.dto.AuthResponse;
import com.helpdesk.modules.identity.dto.LoginRequest;
import com.helpdesk.modules.identity.dto.RegisterRequest;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.web.client.TestRestTemplate;
import org.springframework.http.*;
import org.springframework.jdbc.core.JdbcTemplate;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

class AccountIntegrationTest extends AbstractMySqlIntegrationTest {
    @Autowired TestRestTemplate http;
    @Autowired JdbcTemplate jdbc;

    private AuthResponse customer() {
        var form = new RegisterRequest("Customer", UUID.randomUUID() + "@example.com", "Password123!", null);
        return http.postForObject("/api/v1/auth/register", form, AuthResponse.class);
    }

    private ResponseEntity<String> purchases(AuthResponse auth) {
        var headers = new HttpHeaders();
        headers.setBearerAuth(auth.accessToken());
        return http.exchange("/api/v1/customer/purchases", HttpMethod.GET, new HttpEntity<>(headers), String.class);
    }

    @Test
    void shippingAddressCanBeReplacedOnlyForCurrentAccount() {
        var headers = new HttpHeaders();
        headers.setBearerAuth(customer().accessToken());
        headers.setContentType(MediaType.APPLICATION_JSON);
        var path = "/api/v1/customer/shipping-address";
        for (String street : new String[]{"12 Test Street", "24 Test Street"}) {
            var body = java.util.Map.of("recipient", "Test User", "phone", "0901234567",
                    "province", "Hà Nội", "ward", "Bạch Mai", "street", street);
            assertThat(http.exchange(path, HttpMethod.PUT, new HttpEntity<>(body, headers), String.class)
                    .getStatusCode()).isEqualTo(HttpStatus.NO_CONTENT);
            assertThat(http.exchange(path, HttpMethod.GET, new HttpEntity<>(headers), String.class)
                    .getBody()).contains(street, "Bạch Mai");
        }
        headers.setBearerAuth(customer().accessToken());
        assertThat(http.exchange(path, HttpMethod.GET, new HttpEntity<>(headers), String.class)
                .getStatusCode()).isEqualTo(HttpStatus.NO_CONTENT);
    }

    @Test
    void onlyTheOwnerCanSeeImportedPurchases() {
        var owner = customer();
        var other = customer();
        jdbc.update("""
                INSERT INTO purchase_history(customer_id, order_code, purchased_at, product_summary, total_vnd)
                VALUES (?, 'CH-123', CURRENT_TIMESTAMP, 'Phone', 12345)
                """, owner.user().customerId());
        var result = purchases(owner);
        assertThat(result.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(result.getBody()).contains("CH-123", "Phone", "12345");
        var unrelated = purchases(other);
        assertThat(unrelated.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(unrelated.getBody()).doesNotContain("CH-123");
    }

    @Test
    void changingPasswordInvalidatesOldCredentials() throws Exception {
        var auth = customer();
        var request = HttpRequest.newBuilder(URI.create(http.getRootUri() + "/api/v1/auth/me/password"))
                .header("Authorization", "Bearer " + auth.accessToken())
                .header("Content-Type", "application/json")
                .method("PATCH", HttpRequest.BodyPublishers.ofString("""
                        {"currentPassword":"Password123!", "newPassword":"Replacement123!"}
                        """)).build();
        var client = HttpClient.newHttpClient();
        assertThat(client.send(request, HttpResponse.BodyHandlers.ofString()).statusCode()).isEqualTo(204);
        assertThat(purchases(auth).getStatusCode()).isEqualTo(HttpStatus.UNAUTHORIZED);
        var email = auth.user().email();
        assertThat(http.postForEntity("/api/v1/auth/login", new LoginRequest(email, "Password123!"), String.class)
                .getStatusCode()).isEqualTo(HttpStatus.UNAUTHORIZED);
        assertThat(http.postForEntity("/api/v1/auth/login", new LoginRequest(email, "Replacement123!"), String.class)
                .getStatusCode()).isEqualTo(HttpStatus.OK);
    }
}
