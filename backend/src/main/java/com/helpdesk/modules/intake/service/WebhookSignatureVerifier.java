package com.helpdesk.modules.intake.service;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.InvalidKeyException;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Instant;
import java.util.HexFormat;

/**
 * Xác thực chữ ký HMAC-SHA256 trên raw body webhook và chống replay attack qua X-Webhook-Timestamp.
 */
public final class WebhookSignatureVerifier {

    public static final long MAX_CLOCK_SKEW_SECONDS = 300L;
    private static final String HMAC_SHA256 = "HmacSHA256";
    private static final String PREFIX = "sha256=";

    private WebhookSignatureVerifier() {
    }

    public static boolean isTimestampValid(String timestampHeader, Instant now) {
        if (timestampHeader == null || timestampHeader.isBlank()) {
            return false;
        }
        try {
            long epochSeconds = Long.parseLong(timestampHeader.trim());
            long diff = Math.abs(now.getEpochSecond() - epochSeconds);
            return diff <= MAX_CLOCK_SKEW_SECONDS;
        } catch (NumberFormatException ex) {
            return false;
        }
    }

    public static String sign(String secret, String timestampHeader, String rawBody) {
        try {
            Mac mac = Mac.getInstance(HMAC_SHA256);
            mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), HMAC_SHA256));
            String signedPayload = timestampHeader.trim() + "." + (rawBody != null ? rawBody : "");
            byte[] digest = mac.doFinal(signedPayload.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (NoSuchAlgorithmException | InvalidKeyException ex) {
            throw new IllegalStateException("Cannot compute webhook HMAC signature", ex);
        }
    }

    public static boolean verify(String secret, String timestampHeader, String rawBody, String signatureHeader, Instant now) {
        if (secret == null || secret.isBlank() || signatureHeader == null || signatureHeader.isBlank()) {
            return false;
        }
        if (!isTimestampValid(timestampHeader, now)) {
            return false;
        }
        String normalizedSig = signatureHeader.trim();
        if (normalizedSig.regionMatches(true, 0, PREFIX, 0, PREFIX.length())) {
            normalizedSig = normalizedSig.substring(PREFIX.length());
        }
        String expectedHex = sign(secret, timestampHeader, rawBody);
        return MessageDigest.isEqual(
                expectedHex.getBytes(StandardCharsets.UTF_8),
                normalizedSig.toLowerCase(java.util.Locale.ROOT).getBytes(StandardCharsets.UTF_8)
        );
    }
}
