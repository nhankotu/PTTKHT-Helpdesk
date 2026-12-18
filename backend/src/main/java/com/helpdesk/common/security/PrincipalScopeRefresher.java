package com.helpdesk.common.security;

import java.util.Set;

/**
 * Tải lại danh sách team active hiện tại từ CSDL cho principal đã xác thực,
 * bảo đảm thay đổi thành viên/nhóm có hiệu lực ngay lập tức với JWT đang còn hạn.
 */
public interface PrincipalScopeRefresher {

    Set<Long> findActiveTeamIds(Long userId, boolean supervisor);
}
