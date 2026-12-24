package com.helpdesk.common.ai;

import com.helpdesk.common.ai.structured.BoundedJsonHttpTransport.*;
import java.util.*;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class ApiKeyPoolTest {
    @Test void rotatesAndFailsOverOncePerDistinctKey() {
        var pool = new ApiKeyPool(" a, b, ,a,c");
        List<String> tried = new ArrayList<>();
        String result = pool.call(5000, (key, ms) -> {
            tried.add(key);
            if (!key.equals("c")) throw new ModelFailure(FailureCode.HTTP_STATUS, 429);
            return "ok";
        });
        assertEquals("ok", result);
        assertEquals(List.of("a","b","c"), tried);
        assertEquals("b", pool.call(5000, (key, ms) -> key));
    }

    @Test void stopsOnExhaustionAndUnrelatedFailures() {
        for (int status : List.of(401,403,429,500,400)) {
            List<String> tried = new ArrayList<>();
            assertThrows(ModelFailure.class, () -> new ApiKeyPool("a,b,c").call(5000, (key, ms) -> {
                tried.add(key);
                throw new ModelFailure(FailureCode.HTTP_STATUS, status);
            }));
            assertEquals(status == 400 || status == 500 ? 1 : 3, tried.size());
        }
        assertThrows(IllegalArgumentException.class, () -> new ApiKeyPool("a,b,c,d"));
    }
}
