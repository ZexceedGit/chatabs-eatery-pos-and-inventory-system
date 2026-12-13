import { useEffect, useState } from 'react'
import '../../pages-css/Menu.css'
import Navbar from '../../components/Navbar/Navbar'
import Footer from '../../components/Footer/Footer'

const foodDescription = 'Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.'

const createFoodItems = (category, items, images = {}) => {
    return items.map(([name, price]) => ({
        name,
        price,
        description: foodDescription,
        category,
        image: images[name] || null
    }))
}

const foodItems = [
    ...createFoodItems('Silog', [
        ['Shanghai', '₱60'],
        ['Luncheon', '₱60'],
        ['Footlong', '₱60'],
        ['Cornbeef', '₱75'],
        ['Burger Steak', '₱75'],
        ['Nuggets', '₱80'],
        ['Hungarian', '₱85'],
        ['Fried Chicken', '₱97'],
        ['Porkchop', '₱99'],
        ['Crispy Liempo', '₱99'],
        ['Pork Tapa', '₱110'],
        ['Grilled Liempo', '₱115'],
        ['Beef Tapa', '₱119']
    ]),

    ...createFoodItems('Sizzling', [
        ['Tokwat Baboy', '₱70'],
        ['Sisig w/ Rice', '₱70'],
        ['Sisig w/ Egg', '₱75'],
        ['Sisig w/ Rice & Egg', '₱80']
    ], {
        'Sisig w/ Rice': '../assets/images/menu/sisig-rice.jpg',
        'Sisig w/ Egg': '../assets/images/menu/sisig.jpg',
        'Sisig w/ Rice & Egg': '../assets/images/menu/sisig.jpg'
    }),

    ...createFoodItems('Fries', [
        ['Plain', '₱60'],
        ['BBQ', '₱60'],
        ['Cheese', '₱60'],
        ['Sour & Cream', '₱60'],
        ['Salt & Pepper', '₱60']
    ]),

    ...createFoodItems('Bagnet', [
        ['Bagnet', '₱70'],
        ['Bagnet + Rice', '₱85'],
        ['Bagnet + Rice & Egg', '₱95']
    ]),

    ...createFoodItems('Add-Ons', [
        ['Egg', '₱15'],
        ['Rice', '₱15'],
        ['Gravy', '₱15'],
        ['Cheese Sauce', '₱15'],
        ['Ham', '₱15'],
        ['Bacon', '₱20']
    ]),

    ...createFoodItems('Pancit', [
        ['Bihon', '₱122'],
        ['Canton', '₱128'],
        ['Canton Bihon', '₱135']
    ]),

    ...createFoodItems('Flavored Wings', [
        ['Teriyaki', '₱97'],
        ['Soy Garlic', '₱97'],
        ['Honey Glaze', '₱97'],
        ['Cheesy', '₱97'],
        ['Buffalo', '₱99'],
        ['Butter Garlic', '₱99']
    ]),

    ...createFoodItems('Flavored Chicken Fillet', [
        ['Teriyaki', '₱69'],
        ['Soy Garlic', '₱69'],
        ['Honey Glaze', '₱69'],
        ['Cheesy', '₱69'],
        ['Buffalo', '₱74'],
        ['Butter Garlic', '₱74']
    ]),

    ...createFoodItems('Platter', [
        ['Shanghai', '₱96'],
        ['Tokwa', '₱120'],
        ['Sisig', '₱135'],
        ['Bagnet', '₱140'],
        ['Wings', '₱170']
    ]),

    ...createFoodItems('Burgers', [
        ['Eyos Classic', '₱69'],
        ['Eyos Cheesy', '₱79'],
        ['Eyos Cheesy w/ Egg', '₱89'],
        ['Eyos Ham & Cheese', '₱91'],
        ['Eyos Regular w/ Veggie', '₱95'],
        ['Eyos Bacon & Cheese', '₱97'],
        ['Eyos Ham & Bacon', '₱99'],
        ['Eyos Double Decker w/ Veggie', '₱145'],
        ['Eyos Overload w/ Veggie', '₱165'],
        ['Eyay Classic Chicken Burger', '₱75'],
        ['Eyay Chicken Burger w/ Veggie', '₱85'],
        ['Eyay Double Chicken Burger', '₱131']
    ], {
        'Eyos Classic': '../assets/images/menu/classic-burger.jpg',
        'Eyos Cheesy': '../assets/images/menu/cheese-burger.jpg'
    })
]

const juiceItems = [
    {
        name: 'Lemonade',
        price: 'From ₱30',
        servings: [
            { label: 'Glass', price: 30 },
            { label: 'Pitcher', price: 50 },
            { label: 'Tower', price: 85 }
        ]
    },
    {
        name: 'Blue Lemonade',
        price: 'From ₱30',
        servings: [
            { label: 'Glass', price: 30 },
            { label: 'Pitcher', price: 50 },
            { label: 'Tower', price: 85 }
        ]
    },
    {
        name: 'Melon',
        price: 'From ₱33',
        servings: [
            { label: 'Glass', price: 33 },
            { label: 'Pitcher', price: 53 },
            { label: 'Tower', price: 88 }
        ]
    },
    {
        name: 'Ice Tea',
        price: 'From ₱35',
        servings: [
            { label: 'Glass', price: 35 },
            { label: 'Pitcher', price: 55 },
            { label: 'Tower', price: 99 }
        ]
    },
    {
        name: 'Cucumber',
        price: 'From ₱35',
        servings: [
            { label: 'Glass', price: 35 },
            { label: 'Pitcher', price: 55 },
            { label: 'Tower', price: 110 }
        ]
    }
].map((juice) => ({
    ...juice,
    description: 'Lorem ipsum dolor sit amet, consectetur adipiscing elit. A refreshing drink selection available in different serving sizes.',
    category: 'Drinks',
    image: null
}))

const menuItems = [
    ...foodItems,
    ...juiceItems
]

const categories = [
    'All',
    ...new Set(menuItems.map((item) => item.category))
]

const Menu = () => {
    const [searchQuery, setSearchQuery] = useState('')
    const [activeCategory, setActiveCategory] = useState('All')
    const [selectedItem, setSelectedItem] = useState(null)

    useEffect(() => {
        if (!selectedItem) return

        const previousOverflow = document.body.style.overflow

        document.body.style.overflow = 'hidden'

        const handleEscape = (event) => {
            if (event.key === 'Escape') {
                setSelectedItem(null)
            }
        }

        window.addEventListener('keydown', handleEscape)

        return () => {
            document.body.style.overflow = previousOverflow
            window.removeEventListener('keydown', handleEscape)
        }
    }, [selectedItem])

    const filteredItems = menuItems.filter((item) => {
        const matchesCategory =
            activeCategory === 'All' || item.category === activeCategory

        const searchableText = [
            item.name,
            item.category,
            item.description,
            item.price,
            ...(item.servings || []).map(
                (serving) => `${serving.label} ₱${serving.price}`
            )
        ].join(' ').toLowerCase()

        const matchesSearch = searchableText.includes(
            searchQuery.trim().toLowerCase()
        )

        return matchesCategory && matchesSearch
    })

    const groupedItems = categories
        .filter((category) => category !== 'All')
        .map((category) => ({
            category,
            items: filteredItems.filter((item) => item.category === category)
        }))
        .filter((group) => group.items.length > 0)

    const handleFilterWheel = (event) => {
        const filterContainer = event.currentTarget

        if (
            filterContainer.scrollWidth > filterContainer.clientWidth &&
            Math.abs(event.deltaY) > Math.abs(event.deltaX)
        ) {
            filterContainer.scrollLeft += event.deltaY
            event.preventDefault()
        }
    }

    const clearFilters = () => {
        setSearchQuery('')
        setActiveCategory('All')
    }

    const renderMenuItems = (items) => (
        <div className="menu-grid">
            {items.map((item) => (
                <article
                    className="menu-item"
                    key={`${item.category}-${item.name}`}
                    role="button"
                    tabIndex={0}
                    aria-haspopup="dialog"
                    aria-label={`View details for ${item.name}`}
                    onClick={() => setSelectedItem(item)}
                    onKeyDown={(event) => {
                        if (event.key === 'Enter' || event.key === ' ') {
                            event.preventDefault()
                            setSelectedItem(item)
                        }
                    }}
                >
                    <div className="menu-item-image">
                        {item.image && (
                            <img src={item.image} alt={item.name} />
                        )}
                    </div>

                    <div className="menu-item-info">
                        <div className="menu-item-heading">
                            <h3>{item.name}</h3>
                            <span className="menu-item-price">
                                {item.price}
                            </span>
                        </div>

                        <p>{item.description}</p>

                        {item.servings && (
                            <div className="menu-item-drink-sizes">
                                {item.servings.map((serving) => (
                                    <div
                                        className="menu-item-drink-size"
                                        key={serving.label}
                                    >
                                        <span>{serving.label}</span>
                                        <strong>₱{serving.price}</strong>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </article>
            ))}
        </div>
    )

    return (
        <>
            <Navbar />

            <main className="menu-page">
                <section className="menu-heading">
                    <span className="menu-eyebrow">FRESHLY PREPARED, ALWAYS SATISFYING</span>
                    <h1>Our Menu</h1>
                    <p>
                        Discover your favorites, from our signature dishes
                        to satisfying everyday meals. There's always something
                        delicious waiting for you.
                    </p>
                </section>

                <section className="menu-content">
                    <div className="menu-search">
                        <span className="search-icon">⌕</span>
                        <input
                            type="search"
                            placeholder="Search for a dish..."
                            aria-label="Search menu"
                            value={searchQuery}
                            onChange={(event) => setSearchQuery(event.target.value)}
                        />
                    </div>

                    <div
                        className="menu-filters"
                        onWheel={handleFilterWheel}
                    >
                        {categories.map((category) => (
                            <button
                                type="button"
                                className={`menu-filter ${activeCategory === category ? 'active' : ''}`}
                                key={category}
                                aria-pressed={activeCategory === category}
                                onClick={() => setActiveCategory(category)}
                            >
                                {category}
                            </button>
                        ))}
                    </div>

                    <div className="menu-results-heading">
                        <h2>
                            {activeCategory === 'All'
                                ? 'Explore our dishes'
                                : activeCategory}
                        </h2>
                        <span>{filteredItems.length} items</span>
                    </div>

                    {filteredItems.length > 0 ? (
                        activeCategory === 'All' ? (
                            <div className="menu-category-groups">
                                {groupedItems.map((group) => (
                                    <section
                                        className="menu-category-section"
                                        key={group.category}
                                    >
                                        <div className="menu-category-heading">
                                            <h2>{group.category}</h2>
                                            <span>
                                                {group.items.length} items
                                            </span>
                                        </div>

                                        {renderMenuItems(group.items)}
                                    </section>
                                ))}
                            </div>
                        ) : (
                            renderMenuItems(filteredItems)
                        )
                    ) : (
                        <div className="menu-empty">
                            <h3>No menu items found</h3>
                            <p>Try another search or choose a different category.</p>
                            <button type="button" onClick={clearFilters}>
                                Clear Filters
                            </button>
                        </div>
                    )}
                </section>

                {selectedItem && (
                    <div
                        className="menu-modal-overlay"
                        onClick={() => setSelectedItem(null)}
                    >
                        <div
                            className="menu-modal"
                            role="dialog"
                            aria-modal="true"
                            aria-labelledby="menu-modal-title"
                            onClick={(event) => event.stopPropagation()}
                        >
                            <button
                                type="button"
                                className="menu-modal-close"
                                aria-label="Close item details"
                                onClick={() => setSelectedItem(null)}
                            >
                                ×
                            </button>

                            {selectedItem.image && (
                                <div className="menu-modal-image">
                                    <img
                                        src={selectedItem.image}
                                        alt={selectedItem.name}
                                    />
                                </div>
                            )}

                            <div className="menu-modal-content">
                                <span className="menu-modal-category">
                                    {selectedItem.category}
                                </span>

                                <h2 id="menu-modal-title">
                                    {selectedItem.name}
                                </h2>

                                <p className="menu-modal-description">
                                    {selectedItem.description}
                                </p>

                                {!selectedItem.servings ? (
                                    <div className="menu-modal-price">
                                        <span>Price</span>
                                        <strong>{selectedItem.price}</strong>
                                    </div>
                                ) : (
                                    <div className="menu-modal-serving-section">
                                        <h3>Available Serving Sizes</h3>

                                        <div className="menu-modal-servings">
                                            {selectedItem.servings.map((serving) => (
                                                <div
                                                    className="menu-modal-serving"
                                                    key={serving.label}
                                                >
                                                    <span>{serving.label}</span>
                                                    <strong>₱{serving.price}</strong>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                )}

                                <div className="menu-modal-footer">
                                    <span>CHATABS</span>
                                    <span>Good Food. Good Mood.</span>
                                </div>
                            </div>
                        </div>
                    </div>
                )}
            </main>

            <Footer />
        </>
    )
}

export default Menu