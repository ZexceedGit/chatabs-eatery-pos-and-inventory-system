
INSERT INTO restaurant_tables (
    table_number,
    capacity
)
VALUES
    ('Table 1', 4),
    ('Table 2', 2),
    ('Table 3', 4),
    ('Table 4', 6),
    ('Table 5', 2),
    ('Table 6', 4)
ON DUPLICATE KEY UPDATE
    capacity = VALUES(capacity);
