ALTER TABLE model_output_limits
    ADD COLUMN monthly1 BIGINT NULL CHECK (monthly1 >= 0),
    ADD COLUMN monthly2 BIGINT NULL CHECK (monthly2 >= 0);

CREATE TABLE model_month_usage (
    period CHAR(7) NOT NULL,
    stage VARCHAR(8) NOT NULL,
    model VARCHAR(200) NOT NULL,
    input_tokens BIGINT NOT NULL DEFAULT 0,
    output_tokens BIGINT NOT NULL DEFAULT 0,
    pending_tokens BIGINT NOT NULL DEFAULT 0,
    missing_count BIGINT NOT NULL DEFAULT 0,
    PRIMARY KEY (period,stage,model)
);

-- Import recorded usage once. A mock call never consumes a provider allocation.
INSERT INTO model_month_usage(period,stage,model,input_tokens,output_tokens,missing_count)
SELECT DATE_FORMAT(DATE_ADD(r.created_at, INTERVAL 7 HOUR),'%Y-%m'), s.stage,
       CONCAT(u.provider,':',u.model), SUM(COALESCE(u.tin,0)), SUM(COALESCE(u.tout,0)),
       SUM(u.tin IS NULL OR u.tout IS NULL)
FROM rag_metric r CROSS JOIN (SELECT 'model1' stage UNION ALL SELECT 'model2') s
JOIN JSON_TABLE(JSON_EXTRACT(r.stages, CONCAT('$.',s.stage)), '$' COLUMNS (
    provider VARCHAR(80) PATH '$.provider', model VARCHAR(100) PATH '$.model',
    tin BIGINT PATH '$.inputTokens', tout BIGINT PATH '$.outputTokens')) u ON TRUE
WHERE u.provider <> 'mock' AND u.model IS NOT NULL
GROUP BY 1,2,3;
