INSERT INTO menu_items (
    name,
    category_id,
    description,
    price,
    is_available,
    is_active
)
SELECT
    seed.name,
    c.id,
    seed.description,
    seed.price,
    TRUE,
    TRUE
FROM (
    SELECT
        'Sisig Rice Meal' AS name,
        'Sisig' AS category_name,
        'Our popular sizzling sisig served with rice.' AS description,
        99.00 AS price

    UNION ALL SELECT
        'Sizzling Sisig',
        'Sisig',
        'Savory sisig served sizzling hot.',
        89.00

    UNION ALL SELECT
        'Fried Itik Meal',
        'Rice Meals',
        'Crispy fried itik served with rice.',
        149.00

    UNION ALL SELECT
        'Tapsilog',
        'Silog',
        'Beef tapa, fried rice, and egg.',
        89.00

    UNION ALL SELECT
        'Hotsilog',
        'Silog',
        'Hotdog, fried rice, and egg.',
        75.00

    UNION ALL SELECT
        'Classic Burger',
        'Burgers',
        'Classic burger with a juicy patty.',
        65.00

    UNION ALL SELECT
        'Cheeseburger',
        'Burgers',
        'Classic burger topped with cheese.',
        75.00

    UNION ALL SELECT
        'Extra Rice',
        'Sides',
        'Additional serving of rice.',
        15.00

    UNION ALL SELECT
        'Fried Egg',
        'Sides',
        'One freshly fried egg.',
        15.00

    UNION ALL SELECT
        'Iced Tea',
        'Drinks',
        'Refreshing iced tea.',
        25.00

    UNION ALL SELECT
        'Bottled Water',
        'Drinks',
        'Chilled bottled drinking water.',
        20.00
) AS seed
INNER JOIN categories c
    ON c.name = seed.category_name
    AND c.category_type = 'menu'
WHERE NOT EXISTS (
    SELECT 1
    FROM menu_items existing
    WHERE existing.name = seed.name
      AND existing.category_id = c.id
);