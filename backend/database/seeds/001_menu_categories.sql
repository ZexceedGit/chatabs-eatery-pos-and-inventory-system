
INSERT INTO categories (
    name,
    category_type,
    description
)
VALUES
    ('Sisig', 'menu', 'Our signature sisig dishes'),
    ('Rice Meals', 'menu', 'Complete rice meals'),
    ('Silog', 'menu', 'Classic silog favorites'),
    ('Burgers', 'menu', 'Freshly prepared burgers'),
    ('Sides', 'menu', 'Extra servings and sides'),
    ('Drinks', 'menu', 'Refreshing beverages')
ON DUPLICATE KEY UPDATE
    description = VALUES(description);
