package com.helpdesk.modules.store;

import com.helpdesk.common.exception.BusinessException;
import com.helpdesk.common.exception.ErrorCode;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseCookie;
import org.springframework.web.util.WebUtils;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Duration;
import java.util.UUID;

final class GuestIdentity {
    private static final String COOKIE = "helpdesk_store_guest";

    private GuestIdentity() {}

    static byte[] get(HttpServletRequest request, HttpServletResponse response) {
        var cookie = WebUtils.getCookie(request, COOKIE);
        String token = cookie == null ? "" : cookie.getValue();
        if (!token.matches("[0-9a-f]{32}")) {
            if (response == null) {
                throw new BusinessException(HttpStatus.BAD_REQUEST, ErrorCode.VALIDATION_ERROR,
                        "Không nhận được cookie giỏ khách. Hãy bật cookie và tải lại trang.");
            }
            token = UUID.randomUUID().toString().replace("-", "");
            boolean secure = request.isSecure() || "https".equalsIgnoreCase(request.getHeader("X-Forwarded-Proto"));
            response.addHeader(HttpHeaders.SET_COOKIE, ResponseCookie.from(COOKIE, token)
                    .path("/api/v1").httpOnly(true).secure(secure).sameSite(secure ? "None" : "Lax")
                    .maxAge(Duration.ofDays(30)).build().toString());
        }
        try {
            return MessageDigest.getInstance("SHA-256").digest(token.getBytes(StandardCharsets.US_ASCII));
        } catch (NoSuchAlgorithmException impossible) {
            throw new IllegalStateException(impossible);
        }
    }
}
