package com.helpdesk.common.ai;

import com.helpdesk.common.ai.structured.BoundedJsonHttpTransport.ModelFailure;
import org.springframework.web.client.HttpStatusCodeException;

import java.util.Arrays;
import java.util.List;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.function.BiFunction;

public final class ApiKeyPool {
    private final List<String> keys;
    private final AtomicInteger cursor = new AtomicInteger();

    public ApiKeyPool(String config) {
        keys = Arrays.stream((config == null ? "" : config).split(","))
                .map(String::trim).filter(key -> !key.isEmpty()).distinct().toList();
        if (keys.size() > 3) throw new IllegalArgumentException("Maximum three keys per provider");
    }

    public boolean isEmpty() { return keys.isEmpty(); }

    public static boolean shouldRotate(Integer status) {
        return status != null && (status == 401 || status == 403 || status == 429);
    }

    public <T> T call(int timeoutMs, BiFunction<String, Integer, T> send) {
        if (isEmpty()) throw new IllegalStateException("Model key missing");
        long start = System.nanoTime();
        int first = Math.floorMod(cursor.getAndIncrement(), keys.size());
        int remaining = timeoutMs;
        for (int i = 0; ; i++) {
            try {
                return send.apply(keys.get((first + i) % keys.size()), remaining);
            } catch (RuntimeException failure) {
                Integer status = failure instanceof ModelFailure model ? model.httpStatus() : null;
                if (failure instanceof HttpStatusCodeException http) status = http.getStatusCode().value();
                remaining = timeoutMs - (int) ((System.nanoTime() - start) / 1_000_000);
                boolean open = failure instanceof ModelFailure model
                        && model.code() == com.helpdesk.common.ai.structured.BoundedJsonHttpTransport.FailureCode.CIRCUIT_OPEN;
                if ((!open && !shouldRotate(status)) || i + 1 >= keys.size() || remaining < 100) throw failure;
            }
        }
    }
}
