package com.helpdesk.common.security;

/**
 * Kiểm tra trạng thái hiệu lực của Access Token (tài khoản chưa bị khóa và token_version chưa bị thu hồi).
 */
public interface TokenRevocationChecker {

    boolean isAccessTokenActive(Long userId, int tokenVersion);
}
