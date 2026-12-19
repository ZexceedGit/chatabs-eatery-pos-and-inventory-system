
import { useEffect, useState } from 'react'
import '../../pages-css/Menu.css'
import Navbar from '../../components/Navbar/Navbar'
import Footer from '../../components/Footer/Footer'

const API_BASE_URL =
    import.meta.env.VITE_API_URL ||
    `${window.location.protocol}//${window.location.hostname}:3000`

const CATEGORY_ORDER = [
    'Silog',
    'Sizzling',
    'Fries',
    'Bagnet',
    'Add-Ons',
    'Pancit',
    'Flavored Wings',
    'Flavored Chicken Fillet',
    'Platter',
    'Burgers',
    'Drinks'
]

const FALLBACK_IMAGES = {
    'Sisig w/ Rice': '../assets/images/menu/sisig-rice.jpg',
    'Sisig w/ Egg': '../assets/images/menu/sisig.jpg',
    'Sisig w/ Rice & Egg': '../assets/images/menu/sisig.jpg',
    'Eyos Classic': '../assets/images/menu/classic-burger.jpg',
    'Eyos Cheesy': '../assets/images/menu/cheese-burger.jpg'
}

const SERVING_ORDER = {
    Glass: 1,
    Pitcher: 2,
    Tower: 3
}

const toBoolean = (value, defaultValue = true) => {
    if (
        value === undefined ||
        value === null ||
        value === ''
    ) {
        return defaultValue
    }

    if (
        value === false ||
        value === 0 ||
        value === '0' ||
        value === 'false'
    ) {
        return false
    }

    return true
}

const parsePrice = (value) => {
    const price = Number(
        String(value ?? '').replace(/[^\d.-]/g, '')
    )

    return Number.isFinite(price) ? price : 0
}

const formatPrice = (price) => {
    return `₱${Number(price).toLocaleString('en-PH', {
        maximumFractionDigits: 2
    })}`
}

const isBeverageCategory = (category) => {
    return /drink|beverage|juice|refreshment|milk\s*tea/i.test(
        String(category || '')
    )
}

const getGenericDescription = (category) => {
    if (isBeverageCategory(category)) {
        return 'A refreshing drink to enjoy on its own or alongside your favorite meal. Choose from the available serving sizes to suit your visit.'
    }

    if (String(category).toLowerCase().includes('add-on')) {
        return 'A simple extra to pair with your meal and customize your order. A little addition to make your dining experience more satisfying.'
    }

    return 'A satisfying choice from the Chatabs menu, prepared with care and served for an enjoyable meal. A familiar favorite to enjoy any time of the day.'
}

const getImageUrl = (imagePath) => {
    if (!imagePath || typeof imagePath !== 'string') {
        return ''
    }

    if (
        imagePath.startsWith('http://') ||
        imagePath.startsWith('https://') ||
        imagePath.startsWith('data:')
    ) {
        return imagePath
    }

    const baseUrl = API_BASE_URL.replace(/\/+$/, '')

    return `${baseUrl}${imagePath.startsWith('/') ? '' : '/'}${imagePath}`
}

const normalizeMenuItem = (item, categoryMap) => {
    const categoryId = String(
        item.categoryId ??
        item.category_id ??
        item.category?.id ??
        ''
    )

    const category =
        item.categoryName ??
        item.category_name ??
        item.category?.name ??
        (typeof item.category === 'string'
            ? item.category
            : null) ??
        categoryMap.get(categoryId) ??
        'Uncategorized'

    const name = String(item.name ?? '').trim()

    const imagePath =
        item.imagePath ??
        item.image_path ??
        item.image ??
        ''

    const image =
        getImageUrl(imagePath) ||
        FALLBACK_IMAGES[name] ||
        null

    const savedDescription =
        typeof item.description === 'string'
            ? item.description.trim()
            : ''

    const description =
        savedDescription &&
        !/^lorem ipsum/i.test(savedDescription)
            ? savedDescription
            : getGenericDescription(category)

    return {
        id: String(item.id),
        sku: item.sku ?? null,
        name,
        priceValue: parsePrice(item.price),
        price: formatPrice(parsePrice(item.price)),
        description,
        category: String(category),
        categoryId,
        image,
        isAvailable: toBoolean(
            item.isAvailable ??
            item.is_available ??
            item.available,
            true
        ),
        servingSize:
            item.servingSize ??
            item.serving_size ??
            item.size ??
            item.variant ??
            item.portion ??
            null
    }
}

const getServingVariant = (item) => {
    if (!isBeverageCategory(item.category)) {
        return null
    }

    const nameMatch = item.name.match(
        /^(.*?)\s*(?:[-–—]\s*|\(\s*|\s+)(glass|pitcher|tower)\s*\)?$/i
    )

    if (nameMatch && nameMatch[1].trim()) {
        const label = nameMatch[2].toLowerCase()

        return {
            baseName: nameMatch[1].trim(),
            label: label.charAt(0).toUpperCase() + label.slice(1)
        }
    }

    if (typeof item.servingSize === 'string' && item.servingSize.trim()) {
        return {
            baseName: item.name,
            label: item.servingSize.trim()
        }
    }

    return {
        baseName: item.name,
        label: 'Regular'
    }
}

const buildMenuItems = (products) => {
    const result = []
    const drinkGroups = new Map()

    products.forEach((item) => {
        if (!isBeverageCategory(item.category)) {
            result.push(item)
            return
        }

        const servingVariant = getServingVariant(item)

        if (!servingVariant) {
            result.push(item)
            return
        }

        const groupKey = [
            item.categoryId || item.category,
            servingVariant.baseName.toLowerCase()
        ].join(':')

        let group = drinkGroups.get(groupKey)

        if (!group) {
            group = {
                id: `drink-${groupKey}`,
                name: servingVariant.baseName,
                price: '',
                description: item.description,
                category: item.category,
                categoryId: item.categoryId,
                image: item.image,
                servings: []
            }

            drinkGroups.set(groupKey, group)
            result.push(group)
        }

        group.servings.push({
            id: item.id,
            label: servingVariant.label,
            price: item.priceValue,
            isAvailable: item.isAvailable
        })

        if (!group.image && item.image) {
            group.image = item.image
        }
    })

    drinkGroups.forEach((group) => {
        group.servings.sort((first, second) => {
            const firstOrder =
                SERVING_ORDER[first.label] ?? 99

            const secondOrder =
                SERVING_ORDER[second.label] ?? 99

            return firstOrder - secondOrder ||
                first.label.localeCompare(second.label)
        })

        const lowestPrice = Math.min(
            ...group.servings.map((serving) => serving.price)
        )

        group.price = `From ${formatPrice(lowestPrice)}`
    })

    return result
}

const getAvailability = (item) => {
    if (Array.isArray(item.servings) && item.servings.length > 0) {
        const availableCount = item.servings.filter(
            (serving) => serving.isAvailable
        ).length

        if (availableCount === item.servings.length) {
            return {
                label: 'Available',
                className: 'available',
                color: 'rgb(71, 164, 71)'
            }
        }

        if (availableCount === 0) {
            return {
                label: 'Currently unavailable',
                className: 'unavailable',
                color: '#c04b4b'
            }
        }

        return {
            label: 'Some sizes unavailable',
            className: 'partial',
            color: '#b58a00'
        }
    }

    if (item.isAvailable) {
        return {
            label: 'Available',
            className: 'available',
            color: 'rgb(71, 164, 71)'
        }
    }

    return {
        label: 'Currently unavailable',
        className: 'unavailable',
        color: '#c04b4b'
    }
}

const AvailabilityIndicator = ({ item }) => {
    const availability = getAvailability(item)

    return (
        <span
            className={`menu-item-availability ${availability.className}`}
            style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '7px',
                marginTop: '10px',
                color: availability.color,
                fontSize: '11px',
                fontWeight: 600,
                lineHeight: 1.4
            }}
            aria-label={`Menu availability: ${availability.label}`}
        >
            <span
                style={{
                    width: '7px',
                    height: '7px',
                    flex: '0 0 7px',
                    borderRadius: '50%',
                    backgroundColor: availability.color
                }}
            />
            {availability.label}
        </span>
    )
}

const ServingAvailability = ({ serving }) => {
    const color = serving.isAvailable
        ? 'rgb(71, 164, 71)'
        : '#c04b4b'

    return (
        <span
            style={{
                color,
                fontSize: '9px',
                fontWeight: 600
            }}
        >
            {serving.isAvailable ? 'Available' : 'Unavailable'}
        </span>
    )
}

const Menu = () => {
    const [menuItems, setMenuItems] = useState([])
    const [menuCategories, setMenuCategories] = useState([])
    const [searchQuery, setSearchQuery] = useState('')
    const [activeCategory, setActiveCategory] = useState('All')
    const [selectedItem, setSelectedItem] = useState(null)
    const [loading, setLoading] = useState(true)
    const [loadError, setLoadError] = useState('')

    const categories = ['All', ...menuCategories]

    useEffect(() => {
        const controller = new AbortController()
        let isMounted = true

        const loadMenu = async () => {
            setLoading(true)
            setLoadError('')

            try {
                const [categoryResponse, menuResponse] =
                    await Promise.all([
                        fetch(`${API_BASE_URL}/api/categories?type=menu`, {
                            credentials: 'include',
                            signal: controller.signal
                        }),
                        fetch(`${API_BASE_URL}/api/menu-items`, {
                            credentials: 'include',
                            signal: controller.signal
                        })
                    ])

                const [categoryPayload, menuPayload] =
                    await Promise.all([
                        categoryResponse.json().catch(() => ({})),
                        menuResponse.json().catch(() => ({}))
                    ])

                if (
                    !menuResponse.ok ||
                    menuPayload.success === false
                ) {
                    throw new Error(
                        menuPayload.message ||
                        'Unable to load menu items.'
                    )
                }

                const rawItems = Array.isArray(menuPayload.items)
                    ? menuPayload.items
                    : []

                const rawCategories =
                    categoryResponse.ok &&
                    categoryPayload.success !== false &&
                    Array.isArray(categoryPayload.categories)
                        ? categoryPayload.categories
                        : []

                const categoryMap = new Map(
                    rawCategories.map((category) => [
                        String(category.id),
                        category.name
                    ])
                )

                const normalizedProducts = rawItems
                    .filter((item) => {
                        return toBoolean(
                            item.isActive ??
                            item.is_active,
                            true
                        )
                    })
                    .map((item) => normalizeMenuItem(
                        item,
                        categoryMap
                    ))
                    .filter((item) => item.name)

                const mappedItems = buildMenuItems(
                    normalizedProducts
                )

                const availableCategoryNames = [
                    ...new Set(
                        mappedItems.map((item) => item.category)
                    )
                ]

                const orderedCategories = [
                    ...CATEGORY_ORDER.filter((category) =>
                        availableCategoryNames.includes(category)
                    ),
                    ...availableCategoryNames
                        .filter((category) =>
                            !CATEGORY_ORDER.includes(category)
                        )
                        .sort((a, b) => a.localeCompare(b))
                ]

                if (!isMounted) return

                setMenuItems(mappedItems)
                setMenuCategories(orderedCategories)
            } catch (error) {
                if (!isMounted || controller.signal.aborted) {
                    return
                }

                setLoadError(
                    error instanceof Error
                        ? error.message
                        : 'Unable to load the menu.'
                )
            } finally {
                if (isMounted) {
                    setLoading(false)
                }
            }
        }

        loadMenu()

        return () => {
            isMounted = false
            controller.abort()
        }
    }, [])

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
            activeCategory === 'All' ||
            item.category === activeCategory

        const searchableText = [
            item.name,
            item.category,
            item.description,
            item.price,
            getAvailability(item).label,
            ...(item.servings || []).map(
                (serving) =>
                    `${serving.label} ₱${serving.price}`
            )
        ].join(' ').toLowerCase()

        const matchesSearch = searchableText.includes(
            searchQuery.trim().toLowerCase()
        )

        return matchesCategory && matchesSearch
    })

    const groupedItems = menuCategories
        .map((category) => ({
            category,
            items: filteredItems.filter(
                (item) => item.category === category
            )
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
                    key={item.id}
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

                        <AvailabilityIndicator item={item} />

                        {item.servings && (
                            <div className="menu-item-drink-sizes">
                                {item.servings.map((serving) => (
                                    <div
                                        className="menu-item-drink-size"
                                        key={serving.id}
                                    >
                                        <span>{serving.label}</span>
                                        <strong>
                                            {formatPrice(serving.price)}
                                        </strong>
                                        <ServingAvailability
                                            serving={serving}
                                        />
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
                    <span className="menu-eyebrow">
                        FRESHLY PREPARED, ALWAYS SATISFYING
                    </span>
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
                            onChange={(event) =>
                                setSearchQuery(event.target.value)
                            }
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

                    {loading ? (
                        <div className="menu-empty">
                            <h3>Loading menu...</h3>
                            <p>Getting the latest menu items from Chatabs.</p>
                        </div>
                    ) : loadError ? (
                        <div className="menu-empty">
                            <h3>Unable to load menu</h3>
                            <p>{loadError}</p>
                            <button
                                type="button"
                                onClick={() => window.location.reload()}
                            >
                                Try Again
                            </button>
                        </div>
                    ) : filteredItems.length > 0 ? (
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
                            <p>
                                Try another search or choose a different category.
                            </p>
                            <button
                                type="button"
                                onClick={clearFilters}
                            >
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
                                    <>
                                        <div className="menu-modal-price">
                                            <span>Price</span>
                                            <strong>{selectedItem.price}</strong>
                                        </div>

                                        <AvailabilityIndicator
                                            item={selectedItem}
                                        />
                                    </>
                                ) : (
                                    <div className="menu-modal-serving-section">
                                        <AvailabilityIndicator
                                            item={selectedItem}
                                        />

                                        <h3>Available Serving Sizes</h3>

                                        <div className="menu-modal-servings">
                                            {selectedItem.servings.map((serving) => (
                                                <div
                                                    className="menu-modal-serving"
                                                    key={serving.id}
                                                >
                                                    <span>{serving.label}</span>
                                                    <strong>
                                                        {formatPrice(serving.price)}
                                                    </strong>
                                                    <ServingAvailability
                                                        serving={serving}
                                                    />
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
