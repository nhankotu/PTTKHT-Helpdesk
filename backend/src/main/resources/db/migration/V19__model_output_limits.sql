CREATE TABLE model_output_limits (
    id TINYINT PRIMARY KEY CHECK (id = 1),
    model1 INT NOT NULL CHECK (model1 BETWEEN 16 AND 8000),
    model2 INT NOT NULL CHECK (model2 BETWEEN 16 AND 8000),
    updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    updated_by BIGINT NULL,
    FOREIGN KEY (updated_by) REFERENCES app_user(id)
);
INSERT INTO model_output_limits (id, model1, model2) VALUES (1, 2500, 4000);
