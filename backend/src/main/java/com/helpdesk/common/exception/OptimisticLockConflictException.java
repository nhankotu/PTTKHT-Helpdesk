package com.helpdesk.common.exception;

import org.springframework.http.HttpStatus;

import java.util.LinkedHashMap;
import java.util.Map;

public class OptimisticLockConflictException extends BusinessException {

    private final int currentVersion;

    public OptimisticLockConflictException(int currentVersion) {
        this(
                currentVersion,
                "Dữ liệu đã được cập nhật bởi một thao tác khác. Vui lòng tải lại bản mới nhất.",
                Map.of()
        );
    }

    public OptimisticLockConflictException(int currentVersion, String message, Map<String, Object> extraProperties) {
        super(
                HttpStatus.CONFLICT,
                ErrorCode.OPTIMISTIC_LOCK_CONFLICT,
                message,
                buildProperties(currentVersion, extraProperties)
        );
        this.currentVersion = currentVersion;
    }

    private static Map<String, Object> buildProperties(int currentVersion, Map<String, Object> extraProperties) {
        Map<String, Object> props = new LinkedHashMap<>();
        props.put("currentVersion", currentVersion);
        if (extraProperties != null) {
            extraProperties.forEach((k, v) -> {
                if (k != null && v != null) {
                    props.put(k, v);
                }
            });
        }
        return props;
    }

    public int getCurrentVersion() {
        return currentVersion;
    }
}
