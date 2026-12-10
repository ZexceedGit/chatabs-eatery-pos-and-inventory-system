INSERT INTO categories (
    name,
    category_type,
    description
)
VALUES
    ('Meat', 'inventory', 'Meat and poultry ingredients'),
    ('Dairy & Eggs', 'inventory', 'Dairy products and eggs'),
    ('Pantry', 'inventory', 'Rice, cooking oil, and dry ingredients'),
    ('Bakery', 'inventory', 'Bread, buns, and bakery products'),
    ('Drinks', 'inventory', 'Beverages and drink ingredients'),
    ('Other', 'inventory', 'Other restaurant supplies')
ON DUPLICATE KEY UPDATE
    description = VALUES(description);