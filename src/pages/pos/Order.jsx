
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import "../../pages-css/Order.css";
import POSBar from "../../components/POSBar/POSBar";
import ExtrasModal from "../../components/ExtrasModal/ExtrasModal";
import PaymentModal from "../../components/PaymentModal/PaymentModal";
import SuccessfulPaymentModal from "../../components/SuccessfulPaymentModal/SuccessfulPaymentModal";
import TableModal from "../../components/TableModal/TableModal";
import UnavailableModal from "../../components/UnavailableModal/UnavailableModal";

import {
    Search,
    Plus,
    Minus,
    Trash2,
    ShoppingBag,
    UtensilsCrossed,
    Flame,
    ArrowRight,
    ChevronDown,
    CheckCircle2,
    X,
    Pencil
} from "lucide-react";

const API_BASE_URL =
    import.meta.env.VITE_API_URL ||
    `${window.location.protocol}//${window.location.hostname}:3000`;

const formatPrice = (price) => {
    return new Intl.NumberFormat("en-PH", {
        style: "currency",
        currency: "PHP"
    }).format(Number(price) || 0);
};

const getResponseList = (payload, key) => {
    const candidates = [
        payload,
        payload?.data,
        payload?.[key],
        payload?.data?.[key],
        payload?.result,
        payload?.result?.[key]
    ];

    return candidates.find(Array.isArray) || [];
};

const getInventoryResponseList = (payload) => {
    const keys = [
        "inventoryItems",
        "inventory_items",
        "items",
        "inventory"
    ];

    for (const key of keys) {
        const list = getResponseList(payload, key);

        if (list.length > 0) {
            return list;
        }
    }

    return [];
};

const toBoolean = (value) => {
    return value !== false && value !== 0 && value !== "0";
};

const parseBoolean = (value) => {
    if (typeof value === "boolean") return value;
    if (typeof value === "number") return value === 1;

    if (typeof value === "string") {
        const normalized = value.trim().toLowerCase();

        if (["true", "1", "yes"].includes(normalized)) return true;
        if (["false", "0", "no"].includes(normalized)) return false;
    }

    return null;
};

const getImageUrl = (imagePath) => {
    if (!imagePath) return null;

    if (
        imagePath.startsWith("http://") ||
        imagePath.startsWith("https://")
    ) {
        return imagePath;
    }

    return `${API_BASE_URL}${imagePath.startsWith("/") ? "" : "/"}${imagePath}`;
};

const getFirstValue = (object, keys) => {
    for (const key of keys) {
        const value = object?.[key];

        if (value !== undefined && value !== null && value !== "") {
            return value;
        }
    }

    return null;
};

const normalizeTable = (table) => ({
    ...table,
    id: String(table.id ?? table.tableId ?? table.table_id),
    name:
        table.name ??
        table.tableNumber ??
        table.table_number ??
        table.number ??
        `Table ${table.id}`,
    status:
        table.status ??
        table.tableStatus ??
        table.table_status ??
        "available",
    seats: table.seats ?? table.capacity ?? null
});

const isTableSelectable = (table) => {
    if (!table) return false;

    if (
        parseBoolean(table.isReserved ?? table.is_reserved) === true ||
        parseBoolean(table.isActive ?? table.is_active) === false
    ) {
        return false;
    }

    const status = String(
        table.status ??
        table.tableStatus ??
        table.table_status ??
        ""
    ).trim().toLowerCase();

    return ![
        "reserved",
        "inactive",
        "unavailable",
        "disabled",
        "maintenance",
        "out_of_service",
        "out of service"
    ].includes(status);
};

const getRecipeEntries = (source) => {
    if (!source || typeof source !== "object") {
        return [];
    }

    const candidates = [
        source.recipe,
        source.ingredients,
        source.recipeIngredients,
        source.recipe_ingredients,
        source.menuItemIngredients,
        source.menu_item_ingredients,
        source.recipeItems,
        source.recipe_items,
        source.data?.recipe,
        source.data?.ingredients,
        source.data?.recipeIngredients,
        source.data?.recipe_ingredients
    ];

    for (const candidate of candidates) {
        if (Array.isArray(candidate)) {
            return candidate;
        }

        if (Array.isArray(candidate?.ingredients)) {
            return candidate.ingredients;
        }

        if (Array.isArray(candidate?.items)) {
            return candidate.items;
        }
    }

    return [];
};

const normalizeInventoryItem = (item) => {
    const id = getFirstValue(item, [
        "id",
        "inventoryItemId",
        "inventory_item_id",
        "itemId",
        "item_id"
    ]);

    const stock = getFirstValue(item, [
        "currentStock",
        "current_stock",
        "stock",
        "stockQuantity",
        "stock_quantity",
        "availableStock",
        "available_stock",
        "availableQuantity",
        "available_quantity",
        "quantity"
    ]);

    return {
        id: String(id ?? ""),
        name:
            getFirstValue(item, [
                "name",
                "itemName",
                "item_name",
                "inventoryItemName",
                "inventory_item_name"
            ]) || "Unknown ingredient",
        unit:
            getFirstValue(item, [
                "unit",
                "measurementUnit",
                "measurement_unit"
            ]) || "",
        currentStock:
            stock === null || !Number.isFinite(Number(stock))
                ? null
                : Number(stock),
        isActive: toBoolean(
            item.isActive ??
            item.is_active ??
            true
        )
    };
};

const normalizeRecipeIngredients = (source, inventoryMap = new Map()) => {
    return getRecipeEntries(source).map((ingredient, index) => {
        const nestedIngredient =
            ingredient.ingredient ||
            ingredient.inventoryItem ||
            ingredient.inventory_item ||
            {};

        const inventoryItemId =
            getFirstValue(ingredient, [
                "inventoryItemId",
                "inventory_item_id",
                "ingredientId",
                "ingredient_id",
                "itemId",
                "item_id"
            ]) ??
            getFirstValue(nestedIngredient, [
                "id",
                "inventoryItemId",
                "inventory_item_id"
            ]);

        const inventoryItem = inventoryMap.get(
            String(inventoryItemId ?? "")
        );

        const quantityValue = getFirstValue(ingredient, [
            "quantity",
            "requiredQuantity",
            "required_quantity",
            "quantityRequired",
            "quantity_required",
            "amount"
        ]);

        const stockValue =
            getFirstValue(ingredient, [
                "currentStock",
                "current_stock",
                "availableStock",
                "available_stock",
                "stock"
            ]) ??
            getFirstValue(nestedIngredient, [
                "currentStock",
                "current_stock",
                "stock"
            ]) ??
            inventoryItem?.currentStock;

        const activeValue =
            getFirstValue(ingredient, [
                "isActive",
                "is_active"
            ]) ??
            getFirstValue(nestedIngredient, [
                "isActive",
                "is_active"
            ]) ??
            inventoryItem?.isActive;

        return {
            inventoryItemId: String(
                inventoryItemId ?? ""
            ),
            name:
                getFirstValue(ingredient, [
                    "ingredientName",
                    "ingredient_name",
                    "inventoryItemName",
                    "inventory_item_name",
                    "itemName",
                    "item_name",
                    "name"
                ]) ??
                getFirstValue(nestedIngredient, ["name"]) ??
                inventoryItem?.name ??
                `Ingredient ${index + 1}`,
            unit:
                getFirstValue(ingredient, [
                    "unit",
                    "measurementUnit",
                    "measurement_unit"
                ]) ??
                getFirstValue(nestedIngredient, ["unit"]) ??
                inventoryItem?.unit ??
                "",
            quantity:
                quantityValue === null ||
                !Number.isFinite(Number(quantityValue))
                    ? 0
                    : Number(quantityValue),
            currentStock:
                stockValue === null ||
                !Number.isFinite(Number(stockValue))
                    ? null
                    : Number(stockValue),
            isActive:
                activeValue === null
                    ? true
                    : toBoolean(activeValue)
        };
    }).filter((ingredient) => ingredient.quantity > 0);
};

const normalizeExtra = (extra, inventoryMap = new Map()) => ({
    id: String(extra.id),
    name: extra.name,
    price: Number(extra.price) || 0,
    isActive: toBoolean(extra.isActive ?? extra.is_active ?? true),
    sortOrder: Number(extra.sortOrder ?? extra.sort_order ?? 0),
    ingredients: normalizeRecipeIngredients(extra, inventoryMap)
});

const normalizeUnavailableIngredient = (ingredient, index) => {
    const nestedIngredient =
        ingredient.ingredient ||
        ingredient.inventoryItem ||
        ingredient.inventory_item ||
        {};

    return {
        id: String(
            getFirstValue(ingredient, [
                "id",
                "inventoryItemId",
                "inventory_item_id",
                "ingredientId",
                "ingredient_id"
            ]) ?? index
        ),
        name:
            getFirstValue(ingredient, [
                "name",
                "ingredientName",
                "ingredient_name",
                "inventoryItemName",
                "inventory_item_name",
                "itemName",
                "item_name"
            ]) ??
            getFirstValue(nestedIngredient, ["name"]) ??
            "Unknown ingredient",
        currentStock: getFirstValue(ingredient, [
            "currentStock",
            "current_stock",
            "availableStock",
            "available_stock",
            "availableQuantity",
            "available_quantity",
            "quantityAvailable",
            "quantity_available"
        ]),
        requiredQuantity: getFirstValue(ingredient, [
            "requiredQuantity",
            "required_quantity",
            "quantityRequired",
            "quantity_required",
            "amountRequired",
            "amount_required",
            "needed"
        ]),
        unit:
            getFirstValue(ingredient, [
                "unit",
                "measurementUnit",
                "measurement_unit"
            ]) ??
            getFirstValue(nestedIngredient, ["unit"]) ??
            "",
        reason: getFirstValue(ingredient, [
            "reason",
            "message",
            "description"
        ])
    };
};

const getUnavailableIngredients = (source) => {
    if (!source || typeof source !== "object") {
        return [];
    }

    const explicitLists = [
        source.unavailableIngredients,
        source.unavailable_ingredients,
        source.insufficientIngredients,
        source.insufficient_ingredients,
        source.missingIngredients,
        source.missing_ingredients,
        source.availability?.unavailableIngredients,
        source.availability?.unavailable_ingredients,
        source.availability?.insufficientIngredients,
        source.availability?.insufficient_ingredients,
        source.details?.unavailableIngredients,
        source.details?.unavailable_ingredients,
        source.details?.insufficientIngredients,
        source.details?.insufficient_ingredients,
        source.data?.unavailableIngredients,
        source.data?.unavailable_ingredients,
        source.data?.insufficientIngredients,
        source.data?.insufficient_ingredients
    ];

    const explicitList = explicitLists.find(Array.isArray);

    if (explicitList) {
        return explicitList.map(normalizeUnavailableIngredient);
    }

    const ingredientList = getRecipeEntries(source);

    return ingredientList
        .map(normalizeUnavailableIngredient)
        .filter((ingredient) => {
            const currentStock = Number(ingredient.currentStock);
            const requiredQuantity = Number(ingredient.requiredQuantity);

            return (
                ingredient.currentStock !== null &&
                ingredient.requiredQuantity !== null &&
                Number.isFinite(currentStock) &&
                Number.isFinite(requiredQuantity) &&
                currentStock < requiredQuantity
            );
        });
};

const getUnavailableReason = (source) => {
    return getFirstValue(source, [
        "unavailableReason",
        "unavailable_reason",
        "availabilityReason",
        "availability_reason",
        "reason"
    ]);
};

const isInventoryUnavailableError = (payload, message) => {
    const code = String(
        payload?.code ??
        payload?.errorCode ??
        payload?.error_code ??
        payload?.type ??
        ""
    ).toLowerCase();

    const combinedMessage = [
        message,
        payload?.reason,
        typeof payload?.error === "string" ? payload.error : ""
    ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

    return (
        code.includes("stock") ||
        code.includes("ingredient") ||
        code.includes("inventory") ||
        /insufficient|not enough|out of stock|stock unavailable|ingredient unavailable|ingredient.*stock|inventory.*stock/.test(
            combinedMessage
        )
    );
};

const parseDateParts = (value) => {
    const date = value ? new Date(String(value).replace(" ", "T")) : new Date();

    if (Number.isNaN(date.getTime())) {
        return {
            date: "—",
            time: "—"
        };
    }

    return {
        date: date.toLocaleDateString("en-PH", {
            month: "short",
            day: "numeric",
            year: "numeric"
        }),
        time: date.toLocaleTimeString("en-PH", {
            hour: "numeric",
            minute: "2-digit"
        })
    };
};

const getCartExtraIds = (item) => {
    const ids = Array.isArray(item.extraIds)
        ? item.extraIds
        : (item.extras || []).map((extra) => extra.id);

    return [...new Set(ids.map(String))].sort();
};

const hasSameCartConfiguration = (first, second) => {
    const firstExtraIds = getCartExtraIds(first);
    const secondExtraIds = getCartExtraIds(second);

    return (
        String(first.menuItemId) === String(second.menuItemId) &&
        JSON.stringify(firstExtraIds) === JSON.stringify(secondExtraIds) &&
        String(first.notes || "").trim() === String(second.notes || "").trim()
    );
};

const getCartReservedUsage = (
    cartItems,
    products,
    addOns,
    excludedLineId = null
) => {
    const reservedUsage = new Map();

    const productMap = new Map(
        products.map((product) => [String(product.id), product])
    );

    const addOnMap = new Map(
        addOns.map((extra) => [String(extra.id), extra])
    );

    const reserveIngredients = (ingredients, multiplier) => {
        (ingredients || []).forEach((ingredient) => {
            const inventoryItemId = String(
                ingredient.inventoryItemId ?? ""
            );

            const quantity = Number(ingredient.quantity) * multiplier;

            if (
                !inventoryItemId ||
                !Number.isFinite(quantity) ||
                quantity <= 0
            ) {
                return;
            }

            reservedUsage.set(
                inventoryItemId,
                (reservedUsage.get(inventoryItemId) || 0) + quantity
            );
        });
    };

    cartItems.forEach((cartItem) => {
        if (
            excludedLineId &&
            cartItem.id === excludedLineId
        ) {
            return;
        }

        const quantity = Math.max(0, Number(cartItem.quantity) || 0);

        if (quantity === 0) {
            return;
        }

        const product = productMap.get(
            String(cartItem.menuItemId)
        );

        reserveIngredients(
            product?.ingredients || cartItem.ingredients || [],
            quantity
        );

        getCartExtraIds(cartItem).forEach((extraId) => {
            const extra = addOnMap.get(extraId);

            reserveIngredients(
                extra?.ingredients || [],
                quantity
            );
        });
    });

    return reservedUsage;
};

const getProductStockIssues = ({
    product,
    cartItems,
    products,
    addOns,
    inventoryMap,
    excludedLineId = null,
    requestedQuantity = 1,
    extraIds = []
}) => {
    if (!product) {
        return [];
    }

    const reservedUsage = getCartReservedUsage(
        cartItems,
        products,
        addOns,
        excludedLineId
    );

    const requirements = new Map();

    const addRequirements = (ingredients, multiplier) => {
        (ingredients || []).forEach((ingredient, index) => {
            const inventoryItemId = String(
                ingredient.inventoryItemId ?? ""
            );

            const quantity =
                Number(ingredient.quantity) * multiplier;

            if (!Number.isFinite(quantity) || quantity <= 0) {
                return;
            }

            const key = inventoryItemId ||
                `unmatched:${ingredient.name || index}`;

            const existing = requirements.get(key);

            if (existing) {
                existing.requiredQuantity += quantity;
            } else {
                requirements.set(key, {
                    ingredient,
                    requiredQuantity: quantity,
                    inventoryItemId
                });
            }
        });
    };

    const quantity = Math.max(1, Number(requestedQuantity) || 1);

    addRequirements(
        product.ingredients || [],
        quantity
    );

    const addOnMap = new Map(
        addOns.map((extra) => [String(extra.id), extra])
    );

    [...new Set(extraIds.map(String))].forEach((extraId) => {
        const extra = addOnMap.get(extraId);

        addRequirements(
            extra?.ingredients || [],
            quantity
        );
    });

    const issues = [];

    requirements.forEach((requirement) => {
        const ingredient = requirement.ingredient;
        const inventoryItemId = requirement.inventoryItemId;

        const inventoryItem = inventoryItemId
            ? inventoryMap.get(inventoryItemId)
            : null;

        const stockValue =
            ingredient.currentStock ??
            inventoryItem?.currentStock;

        const currentStock =
            stockValue === null || stockValue === undefined
                ? null
                : Number(stockValue);

        const reservedQuantity = inventoryItemId
            ? reservedUsage.get(inventoryItemId) || 0
            : 0;

        const remainingStock =
            currentStock === null || !Number.isFinite(currentStock)
                ? null
                : Math.max(0, currentStock - reservedQuantity);

        const isActive =
            ingredient.isActive ??
            inventoryItem?.isActive ??
            true;

        const stockCannotBeVerified =
            !inventoryItemId ||
            remainingStock === null;

        const insufficientStock =
            remainingStock !== null &&
            remainingStock < requirement.requiredQuantity;

        if (
            !isActive ||
            stockCannotBeVerified ||
            insufficientStock
        ) {
            let reason = "";

            if (!isActive) {
                reason = "This ingredient is inactive.";
            } else if (!inventoryItemId) {
                reason = "This recipe ingredient is not linked to an inventory item.";
            } else if (stockCannotBeVerified) {
                reason = "The current inventory stock for this ingredient could not be verified. This item is blocked until its stock can be checked.";
            } else {
                reason = "There is not enough remaining stock after accounting for items already in the current order.";
            }

            issues.push({
                id: inventoryItemId || ingredient.name,
                name:
                    ingredient.name ||
                    inventoryItem?.name ||
                    "Unknown ingredient",
                currentStock: remainingStock,
                requiredQuantity: requirement.requiredQuantity,
                unit:
                    ingredient.unit ||
                    inventoryItem?.unit ||
                    "",
                reason
            });
        }
    });

    return issues;
};

const Order = () => {
    const cartLineCounter = useRef(1);

    const [products, setProducts] = useState([]);
    const [categories, setCategories] = useState([]);
    const [tables, setTables] = useState([]);
    const [addOns, setAddOns] = useState([]);
    const [inventoryItems, setInventoryItems] = useState([]);
    const [cart, setCart] = useState([]);

    const [searchTerm, setSearchTerm] = useState("");
    const [selectedCategory, setSelectedCategory] = useState("all");
    const [hideUnavailable, setHideUnavailable] = useState(false);
    const [orderType, setOrderType] = useState("dine_in");
    const [selectedTableId, setSelectedTableId] = useState("");
    const [customerName, setCustomerName] = useState("");

    const [loading, setLoading] = useState(true);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [error, setError] = useState("");
    const [successMessage, setSuccessMessage] = useState("");

    const [selectedProduct, setSelectedProduct] = useState(null);
    const [editingCartItem, setEditingCartItem] = useState(null);
    const [showExtrasModal, setShowExtrasModal] = useState(false);
    const [showTableModal, setShowTableModal] = useState(false);
    const [unavailableModal, setUnavailableModal] = useState(null);

    const [paymentOrder, setPaymentOrder] = useState(null);
    const [showPaymentModal, setShowPaymentModal] = useState(false);
    const hasRecordedPaymentRef = useRef(false);
    const [isCancellingPayment, setIsCancellingPayment] = useState(false);
    const [paymentCancelError, setPaymentCancelError] = useState("");

    const [successfulOrder, setSuccessfulOrder] = useState(null);
    const [successfulPayment, setSuccessfulPayment] = useState(null);
    const [showSuccessfulPayment, setShowSuccessfulPayment] = useState(false);

    const inventoryMap = useMemo(() => {
        return new Map(
            inventoryItems.map((item) => [String(item.id), item])
        );
    }, [inventoryItems]);

    const loadMenu = useCallback(async () => {
        setLoading(true);
        setError("");

        try {
            const [
                categoryResponse,
                menuResponse,
                tableResponse,
                addOnResponse,
                inventoryResponse
            ] = await Promise.all([
                fetch(`${API_BASE_URL}/api/categories?type=menu`, {
                    credentials: "include"
                }),
                fetch(`${API_BASE_URL}/api/menu-items`, {
                    credentials: "include"
                }),
                fetch(`${API_BASE_URL}/api/tables`, {
                    credentials: "include"
                }),
                fetch(`${API_BASE_URL}/api/add-ons/available`, {
                    credentials: "include"
                }),
                fetch(`${API_BASE_URL}/api/inventory-items`, {
                    credentials: "include"
                }).catch(() => null)
            ]);

            const [
                categoryPayload,
                menuPayload,
                tablePayload,
                addOnPayload,
                inventoryPayload
            ] = await Promise.all([
                categoryResponse.json().catch(() => ({})),
                menuResponse.json().catch(() => ({})),
                tableResponse.json().catch(() => ({})),
                addOnResponse.json().catch(() => ({})),
                inventoryResponse
                    ? inventoryResponse.json().catch(() => ({}))
                    : Promise.resolve({})
            ]);

            if (!categoryResponse.ok || categoryPayload.success === false) {
                throw new Error(
                    categoryPayload.message || "Unable to load menu categories."
                );
            }

            if (!menuResponse.ok || menuPayload.success === false) {
                throw new Error(
                    menuPayload.message || "Unable to load menu items."
                );
            }

            if (!tableResponse.ok || tablePayload.success === false) {
                throw new Error(
                    tablePayload.message || "Unable to load restaurant tables."
                );
            }

            const rawCategories = getResponseList(
                categoryPayload,
                "categories"
            );

            const rawProducts = getResponseList(menuPayload, "items");
            const rawTables = getResponseList(tablePayload, "tables");

            const rawAddOns =
                addOnResponse.ok && addOnPayload.success !== false
                    ? getResponseList(addOnPayload, "addOns")
                    : [];

            const rawInventory =
                inventoryResponse?.ok &&
                inventoryPayload.success !== false
                    ? getInventoryResponseList(inventoryPayload)
                    : [];

            if (!addOnResponse.ok || addOnPayload.success === false) {
                console.error(
                    addOnPayload.message || "Unable to load available add-ons."
                );
            }

            if (!inventoryResponse?.ok || inventoryPayload.success === false) {
                console.error(
                    inventoryPayload.message ||
                    "Unable to load inventory stock for menu availability."
                );
            }

            const normalizedInventory = rawInventory.map(
                normalizeInventoryItem
            );

            const loadedInventoryMap = new Map(
                normalizedInventory.map((item) => [
                    String(item.id),
                    item
                ])
            );

            const menuCategories = rawCategories
                .filter((category) => {
                    const type = String(
                        category.categoryType ??
                        category.category_type ??
                        ""
                    ).toLowerCase();

                    return !type || type === "menu";
                })
                .map((category) => ({
                    id: String(category.id),
                    name: category.name,
                    key: `id:${String(category.id)}`
                }));

            const categoryMap = new Map(
                menuCategories.map((category) => [
                    category.id,
                    category.name
                ])
            );

            const normalizedProducts = rawProducts.map((item) => {
                const categoryId = String(
                    item.categoryId ??
                    item.category_id ??
                    item.category?.id ??
                    ""
                );

                const categoryName =
                    item.categoryName ??
                    item.category_name ??
                    item.category?.name ??
                    (typeof item.category === "string"
                        ? item.category
                        : null) ??
                    categoryMap.get(categoryId) ??
                    "Uncategorized";

                const availableValue =
                    item.isAvailable ??
                    item.is_available ??
                    true;

                const ingredients = normalizeRecipeIngredients(
                    item,
                    loadedInventoryMap
                );

                return {
                    id: String(item.id),
                    name: item.name,
                    categoryId,
                    categoryName,
                    categoryKey: categoryId
                        ? `id:${categoryId}`
                        : `name:${categoryName.toLowerCase()}`,
                    price: Number(item.price) || 0,
                    imagePath: item.imagePath ?? item.image_path ?? null,
                    tag: item.tag ?? null,
                    isMenuAvailable: toBoolean(availableValue),
                    serverUnavailableIngredients:
                        getUnavailableIngredients(item),
                    unavailableReason: getUnavailableReason(item),
                    ingredients
                };
            });

            const categoryOptions = [...menuCategories];
            const existingCategoryKeys = new Set(
                categoryOptions.map((category) => category.key)
            );

            normalizedProducts.forEach((product) => {
                if (!existingCategoryKeys.has(product.categoryKey)) {
                    categoryOptions.push({
                        id: product.categoryId || product.categoryName,
                        name: product.categoryName,
                        key: product.categoryKey
                    });

                    existingCategoryKeys.add(product.categoryKey);
                }
            });

            setProducts(normalizedProducts);
            setCategories(categoryOptions);
            setTables(rawTables.map(normalizeTable));
            setInventoryItems(normalizedInventory);
            setAddOns(
                rawAddOns.map((extra) =>
                    normalizeExtra(extra, loadedInventoryMap)
                )
            );
        } catch (err) {
            setError(
                err.message || "Unable to connect to the POS services."
            );
        } finally {
            setLoading(false);
        }
    }, []);

    const refreshTables = useCallback(async () => {
        try {
            const response = await fetch(`${API_BASE_URL}/api/tables`, {
                credentials: "include"
            });

            const payload = await response.json().catch(() => ({}));

            if (response.ok && payload.success !== false) {
                setTables(
                    getResponseList(payload, "tables").map(normalizeTable)
                );
            }
        } catch {
            return;
        }
    }, []);

    useEffect(() => {
        loadMenu();
    }, [loadMenu]);

    const productsWithAvailability = useMemo(() => {
        return products.map((product) => {
            const stockIssues = getProductStockIssues({
                product,
                cartItems: cart,
                products,
                addOns,
                inventoryMap,
                requestedQuantity: 1
            });

            const unavailableIngredients =
                stockIssues.length > 0
                    ? stockIssues
                    : product.serverUnavailableIngredients;

            return {
                ...product,
                isAvailable:
                    product.isMenuAvailable &&
                    unavailableIngredients.length === 0,
                unavailableIngredients
            };
        });
    }, [
        products,
        cart,
        addOns,
        inventoryMap
    ]);

    const filteredProducts = useMemo(() => {
        return productsWithAvailability.filter((product) => {
            const matchesCategory =
                selectedCategory === "all" ||
                product.categoryKey === selectedCategory;

            const matchesSearch = product.name
                .toLowerCase()
                .includes(searchTerm.trim().toLowerCase());

            const matchesAvailability =
                !hideUnavailable || product.isAvailable;

            return (
                matchesCategory &&
                matchesSearch &&
                matchesAvailability
            );
        });
    }, [
        productsWithAvailability,
        selectedCategory,
        searchTerm,
        hideUnavailable
    ]);

    const selectedTable = useMemo(
        () => tables.find((table) => table.id === selectedTableId) || null,
        [tables, selectedTableId]
    );

    const cartCount = cart.reduce(
        (total, item) => total + item.quantity,
        0
    );

    const subtotal = cart.reduce((total, item) => {
        const extrasTotal = (item.extras || []).reduce(
            (sum, extra) => sum + Number(extra.price || 0),
            0
        );

        return total + (Number(item.price || 0) + extrasTotal) * item.quantity;
    }, 0);


    const openUnavailableModal = (product) => {
        const ingredients = product.unavailableIngredients || [];
        const reason = product.unavailableReason || "";

        const ingredientIssue =
            ingredients.length > 0 ||
            /ingredient|inventory|stock|insufficient/i.test(reason);

        setUnavailableModal({
            variant: ingredientIssue ? "ingredient" : "item",
            resourceName: product.name,
            message: ingredientIssue
                ? "This item cannot be prepared because one or more required ingredients are unavailable or their stock cannot be verified."
                : "This menu item is currently unavailable and cannot be added to the order.",
            reason,
            unavailableIngredients: ingredients
        });
    };

    const closeUnavailableModal = () => {
        setUnavailableModal(null);
    };

    const openExtrasModal = (product) => {
        if (isSubmitting) return;

        if (!product.isAvailable) {
            openUnavailableModal(product);
            return;
        }

        setEditingCartItem(null);
        setSelectedProduct({
            ...product,
            image: getImageUrl(product.imagePath)
        });

        setShowExtrasModal(true);
        setError("");
        setSuccessMessage("");
    };

    const openEditCartItem = (cartItem) => {
        if (isSubmitting) return;

        const product = products.find(
            (currentProduct) =>
                currentProduct.id === String(cartItem.menuItemId)
        );

        const itemToEdit = product || {
            id: String(cartItem.menuItemId),
            name: cartItem.name,
            categoryName: "Menu Item",
            price: Number(cartItem.price) || 0,
            imagePath: cartItem.imagePath || null,
            ingredients: cartItem.ingredients || [],
            extras: cartItem.extras || []
        };

        setEditingCartItem(cartItem);
        setSelectedProduct({
            ...itemToEdit,
            image: getImageUrl(itemToEdit.imagePath || cartItem.imagePath)
        });

        setShowExtrasModal(true);
        setError("");
    };

    const closeExtrasModal = () => {
        setShowExtrasModal(false);
        setSelectedProduct(null);
        setEditingCartItem(null);
    };

    const openTableModal = () => {
        if (isSubmitting) return;

        setShowTableModal(true);
        setError("");
    };

    const handleTableConfirm = (table) => {
        if (!table || !isTableSelectable(table)) {
            setUnavailableModal({
                variant: "table",
                resourceName: table?.name || "Selected table",
                message: "This table cannot currently be selected. Please choose another table.",
                reason: "The table may be reserved or inactive.",
                unavailableIngredients: []
            });

            refreshTables();
            return;
        }

        setSelectedTableId(String(table.id));
        setError("");
        setSuccessMessage("");
    };

    const changeOrderType = (type) => {
        if (isSubmitting) return;

        setOrderType(type);
        setShowTableModal(false);
        setError("");
    };

    const showIngredientStockModal = (
        productName,
        unavailableIngredients,
        requestedQuantity = 1
    ) => {
        setUnavailableModal({
            variant: "ingredient",
            title: "Insufficient ingredient stock",
            resourceName: productName || "Menu item",
            message:
                requestedQuantity > 1
                    ? `This quantity cannot be added because the remaining ingredient stock is not enough for ${requestedQuantity} servings.`
                    : "This item cannot be added because one or more required ingredients are unavailable.",
            reason:
                "The system checks current inventory and stock already reserved by other items in the current order. An ingredient with unverified stock is also blocked.",
            unavailableIngredients
        });
    };

    const addCustomizedItem = (customizedItem, editingLineId = null) => {
        const selectedExtras = (customizedItem.extras || []).map((extra) => ({
            id: String(extra.id),
            name: extra.name,
            price: Number(extra.price) || 0
        }));

        const suppliedExtraIds = Array.isArray(customizedItem.extraIds)
            ? customizedItem.extraIds
            : selectedExtras.map((extra) => extra.id);

        const extraIds = [...new Set(suppliedExtraIds.map(String))];

        const menuItemId = String(
            customizedItem.id ?? customizedItem.menuItemId
        );

        const product = products.find(
            (currentProduct) => currentProduct.id === menuItemId
        );

        const productForCheck = product || {
            id: menuItemId,
            name: customizedItem.name,
            ingredients: customizedItem.ingredients || []
        };

        const requestedQuantity = Math.max(
            1,
            Number(customizedItem.quantity) || 1
        );

        if (product && !product.isMenuAvailable) {
            setUnavailableModal({
                variant: "item",
                resourceName: product.name,
                message: "This menu item is currently unavailable and cannot be added to the order.",
                reason: product.unavailableReason || "",
                unavailableIngredients: []
            });

            return;
        }

        const stockIssues = getProductStockIssues({
            product: productForCheck,
            cartItems: cart,
            products,
            addOns,
            inventoryMap,
            excludedLineId: editingLineId,
            requestedQuantity,
            extraIds
        });

        if (stockIssues.length > 0) {
            showIngredientStockModal(
                customizedItem.name || product?.name,
                stockIssues,
                requestedQuantity
            );

            return;
        }

        const newLine = {
            id: editingLineId ||
                `cart-${Date.now()}-${cartLineCounter.current++}`,
            menuItemId,
            name: customizedItem.name,
            price: Number(customizedItem.price) || 0,
            imagePath: customizedItem.imagePath || customizedItem.image || null,
            quantity: requestedQuantity,
            extras: selectedExtras,
            extraIds,
            ingredients: productForCheck.ingredients || [],
            notes: String(customizedItem.notes || "").trim()
        };

        setCart((currentCart) => {
            if (editingLineId) {
                const hasOriginalLine = currentCart.some(
                    (item) => item.id === editingLineId
                );

                const otherLines = currentCart.filter(
                    (item) => item.id !== editingLineId
                );

                const matchingLine = otherLines.find((item) =>
                    hasSameCartConfiguration(item, newLine)
                );

                if (matchingLine) {
                    return otherLines.map((item) =>
                        item.id === matchingLine.id
                            ? {
                                ...item,
                                quantity: item.quantity + newLine.quantity
                            }
                            : item
                    );
                }

                if (hasOriginalLine) {
                    return currentCart.map((item) =>
                        item.id === editingLineId ? newLine : item
                    );
                }

                return [...currentCart, newLine];
            }

            const matchingLine = currentCart.find((item) =>
                hasSameCartConfiguration(item, newLine)
            );

            if (matchingLine) {
                return currentCart.map((item) =>
                    item.id === matchingLine.id
                        ? {
                            ...item,
                            quantity: item.quantity + newLine.quantity
                        }
                        : item
                );
            }

            return [...currentCart, newLine];
        });

        setSuccessMessage("");
        setError("");
    };

    const updateQuantity = (lineId, amount) => {
        if (isSubmitting) return;

        const currentItem = cart.find((item) => item.id === lineId);

        if (!currentItem) return;

        const newQuantity = currentItem.quantity + amount;

        if (newQuantity <= 0) {
            setCart((currentCart) =>
                currentCart.filter((item) => item.id !== lineId)
            );

            return;
        }

        if (amount > 0) {
            const product = products.find(
                (currentProduct) =>
                    currentProduct.id === String(currentItem.menuItemId)
            );

            const productForCheck = product || {
                id: String(currentItem.menuItemId),
                name: currentItem.name,
                ingredients: currentItem.ingredients || []
            };

            const stockIssues = getProductStockIssues({
                product: productForCheck,
                cartItems: cart,
                products,
                addOns,
                inventoryMap,
                excludedLineId: lineId,
                requestedQuantity: newQuantity,
                extraIds: getCartExtraIds(currentItem)
            });

            if (stockIssues.length > 0) {
                showIngredientStockModal(
                    currentItem.name,
                    stockIssues,
                    newQuantity
                );

                return;
            }
        }

        setCart((currentCart) =>
            currentCart.map((item) => {
                if (item.id !== lineId) return item;

                return {
                    ...item,
                    quantity: item.quantity + amount
                };
            })
        );
    };

    const removeFromCart = (lineId) => {
        if (isSubmitting) return;

        setCart((currentCart) =>
            currentCart.filter((item) => item.id !== lineId)
        );
    };

    const clearCart = () => {
        if (isSubmitting) return;

        setCart([]);
        setSuccessMessage("");
        setError("");
    };

    const getSelectedQuantity = (productId) => {
        return cart
            .filter((item) => item.menuItemId === productId)
            .reduce((total, item) => total + item.quantity, 0);
    };

    const createOrder = async (openPaymentAfterSave = false) => {
        if (isSubmitting || cart.length === 0) return;

        if (orderType === "dine_in" && !selectedTableId) {
            setError("Please select a table for this dine-in order.");
            setSuccessMessage("");
            return;
        }

        if (
            orderType === "dine_in" &&
            (!selectedTable || !isTableSelectable(selectedTable))
        ) {
            setSelectedTableId("");
            setUnavailableModal({
                variant: "table",
                resourceName: selectedTable?.name || "Selected table",
                message: "This table can no longer be selected. Please choose another table.",
                reason: "The table may have been reserved or deactivated.",
                unavailableIngredients: []
            });
            refreshTables();
            return;
        }

        setIsSubmitting(true);
        setError("");
        setSuccessMessage("");
        setUnavailableModal(null);

        try {
            const response = await fetch(`${API_BASE_URL}/api/orders`, {
                method: "POST",
                credentials: "include",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    orderType,
                    customerName: customerName.trim() || null,
                    tableId:
                        orderType === "dine_in"
                            ? selectedTableId
                            : null,
                    items: cart.map((item) => ({
                        menuItemId: item.menuItemId,
                        quantity: item.quantity,
                        extraIds: item.extraIds,
                        notes: item.notes
                    }))
                })
            });

            const payload = await response.json().catch(() => ({}));

            if (!response.ok || payload.success === false) {
                const orderError = new Error(
                    payload.message || "Unable to save the order."
                );

                orderError.payload = payload;
                throw orderError;
            }

            const savedOrder = payload.order;

            if (!savedOrder?.id) {
                throw new Error(
                    "The order was saved, but the server did not return its order ID."
                );
            }

            const total = Number(savedOrder.total ?? subtotal) || 0;
            const dateParts = parseDateParts(new Date().toISOString());

            const orderForPayment = {
                id: String(savedOrder.id),
                orderNumber: savedOrder.orderNumber || `Order ${savedOrder.id}`,
                orderType,
                table:
                    orderType === "dine_in"
                        ? selectedTable?.name || "Dine-in"
                        : "Takeout",
                tableId: orderType === "dine_in" ? selectedTableId : null,
                customer: customerName.trim() || "Walk-in Customer",
                customerName: customerName.trim(),
                status: savedOrder.status || "new",
                paymentStatus: savedOrder.paymentStatus || "unpaid",
                subtotal: Number(savedOrder.subtotal ?? total),
                discount: Number(savedOrder.discount) || 0,
                total,
                paidAmount: 0,
                balanceDue: total,
                date: dateParts.date,
                time: dateParts.time,
                createdAt: new Date().toISOString(),
                items: cart.map((item) => ({
                    id: item.id,
                    menuItemId: item.menuItemId,
                    name: item.name,
                    price: item.price,
                    quantity: item.quantity,
                    imagePath: item.imagePath || null,
                    extras: item.extras || [],
                    extraIds: item.extraIds || (item.extras || []).map((extra) => String(extra.id)),
                    ingredients: item.ingredients || [],
                    notes: item.notes || ""
                }))
            };

            setCart([]);
            setSelectedTableId("");
            setCustomerName("");

            setSuccessMessage(
                openPaymentAfterSave
                    ? `Order ${orderForPayment.orderNumber} was saved successfully and sent to the kitchen queue. Payment is still pending.`
                    : `Order ${orderForPayment.orderNumber} was saved successfully and sent to the kitchen queue.`
            );

            if (openPaymentAfterSave) {
                hasRecordedPaymentRef.current = false;
                setIsCancellingPayment(false);
                setPaymentCancelError("");
                setPaymentOrder(orderForPayment);
                setShowPaymentModal(true);
            }

            await refreshTables();
        } catch (err) {
            const payload = err.payload || {};
            const message = err.message || "Unable to save the order.";

            const unavailableIngredients =
                getUnavailableIngredients(payload);

            if (
                unavailableIngredients.length > 0 ||
                isInventoryUnavailableError(payload, message)
            ) {
                const resourceName =
                    getFirstValue(payload, [
                        "menuItemName",
                        "menu_item_name",
                        "itemName",
                        "item_name",
                        "productName",
                        "product_name"
                    ]) || "Order ingredients";

                setUnavailableModal({
                    variant: "ingredient",
                    resourceName,
                    message: unavailableIngredients.length > 0
                        ? "The order cannot be completed because there is not enough ingredient stock."
                        : message,
                    reason: getUnavailableReason(payload),
                    unavailableIngredients
                });

                setError("");
            } else if (/selected table is reserved|table.*reserved|reserved.*table/i.test(message)) {
                setSelectedTableId("");

                setUnavailableModal({
                    variant: "table",
                    resourceName: selectedTable?.name || "Selected table",
                    message: "This table is reserved and cannot be assigned to this order.",
                    reason: "Please select another table.",
                    unavailableIngredients: []
                });

                await refreshTables();
            } else if (/products are unavailable|menu item.*unavailable/i.test(message)) {
                setUnavailableModal({
                    variant: "item",
                    resourceName: "Menu item",
                    message,
                    unavailableIngredients: []
                });

                setError("");
                await loadMenu();
            } else {
                setError(message);
            }
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleSendToKitchen = () => {
        createOrder(false);
    };

    const handleProceedToPayment = () => {
        createOrder(true);
    };

    const handleGuestPayment = async ({
        order,
        amountDue,
        paymentMethod,
        amountTendered,
        referenceNumber
    }) => {
        const response = await fetch(
            `${API_BASE_URL}/api/orders/${order.id}/payments`,
            {
                method: "POST",
                credentials: "include",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    paymentMethod,
                    amount: amountDue,
                    amountTendered,
                    referenceNumber
                })
            }
        );

        const payload = await response.json().catch(() => ({}));

        if (!response.ok || payload.success === false) {
            throw new Error(
                payload.message || "Unable to record this payment."
            );
        }

        hasRecordedPaymentRef.current = true;
        setSuccessMessage(payload.message || "Payment recorded successfully.");
        await refreshTables();

        return payload;
    };

    const handleAllGuestsPaid = async ({
        order,
        guests
    }) => {
        const previousPaid = Number(order.paidAmount || 0);
        const total = Number(order.total || 0);
        const change = guests.reduce(
            (sum, guest) =>
                sum + Number(guest.paymentRecord?.changeAmount || 0),
            0
        );

        const dateParts = {
            date: order.date || parseDateParts(order.createdAt).date,
            time: order.time || parseDateParts(order.createdAt).time
        };

        const receiptGuests = guests.map((guest) => ({
            ...guest,
            method: guest.method,
            amountDue: Number(guest.amountDue || 0),
            reference: guest.reference || "",
            changeAmount: Number(
                guest.paymentRecord?.changeAmount || 0
            )
        }));

        setSuccessfulOrder({
            ...order,
            date: dateParts.date,
            time: dateParts.time
        });

        setSuccessfulPayment({
            status: "Paid",
            total,
            amountPaid: total,
            previouslyPaid: previousPaid,
            change,
            guests: receiptGuests
        });

        hasRecordedPaymentRef.current = false;
        setShowPaymentModal(false);
        setPaymentOrder(null);
        setPaymentCancelError("");
        setShowSuccessfulPayment(true);

        await refreshTables();
    };

    const closePaymentModal = () => {
        setShowPaymentModal(false);
        setPaymentOrder(null);
        setPaymentCancelError("");
        setIsCancellingPayment(false);
        refreshTables();
    };

    const cancelPaymentModal = async () => {
        if (!paymentOrder?.id) {
            closePaymentModal();
            return;
        }

        if (hasRecordedPaymentRef.current) {
            setSuccessMessage(
                "The payment window was closed. A payment has already been recorded, so the order remains active in the kitchen queue."
            );
            closePaymentModal();
            return;
        }

        setIsCancellingPayment(true);
        setPaymentCancelError("");

        try {
            const response = await fetch(
                `${API_BASE_URL}/api/orders/${paymentOrder.id}/cancel`,
                {
                    method: "PATCH",
                    credentials: "include"
                }
            );

            const payload = await response.json().catch(() => ({}));

            if (!response.ok || payload.success === false) {
                throw new Error(
                    payload.message || "Unable to cancel this order."
                );
            }

            const restoredItems = (paymentOrder.items || []).map((item) => ({
                id: item.id || `cart-${Date.now()}-${cartLineCounter.current++}`,
                menuItemId: String(item.menuItemId),
                name: item.name,
                price: Number(item.price) || 0,
                imagePath: item.imagePath || null,
                quantity: Math.max(1, Number(item.quantity) || 1),
                extras: Array.isArray(item.extras) ? item.extras : [],
                extraIds: Array.isArray(item.extraIds)
                    ? item.extraIds.map(String)
                    : (item.extras || []).map((extra) => String(extra.id)),
                ingredients: Array.isArray(item.ingredients)
                    ? item.ingredients
                    : products.find(
                        (product) => product.id === String(item.menuItemId)
                    )?.ingredients || [],
                notes: item.notes || ""
            }));

            setCart(restoredItems);
            setOrderType(paymentOrder.orderType || "dine_in");
            setSelectedTableId(paymentOrder.tableId ? String(paymentOrder.tableId) : "");
            setCustomerName(paymentOrder.customerName || "");
            setShowPaymentModal(false);
            setPaymentOrder(null);
            hasRecordedPaymentRef.current = false;
            setPaymentCancelError("");
            setError("");
            setSuccessMessage(
                `Order ${paymentOrder.orderNumber} was cancelled. Its items have been restored to your cart.`
            );

            await Promise.all([loadMenu(), refreshTables()]);
        } catch (err) {
            setPaymentCancelError(
                err.message || "Unable to cancel this order. Refresh and try again."
            );
        } finally {
            setIsCancellingPayment(false);
        }
    };

    const handleNewOrder = () => {
        setCart([]);
        setSelectedTableId("");
        setCustomerName("");
        setSearchTerm("");
        setSelectedCategory("all");
        setSuccessMessage("");
        setError("");
    };

    const cashCartSubtotal = subtotal;

    return (
        <div className="pos-order-layout">
            <POSBar />

            <main className="pos-order-page">

                {successMessage && (
                    <div
                        className="pos-order-success-banner"
                        role="status"
                    >
                        <div className="pos-order-success-content">
                            <CheckCircle2 size={20} />
                            <span>{successMessage}</span>
                        </div>

                        <button
                            type="button"
                            onClick={() => setSuccessMessage("")}
                            aria-label="Dismiss success message"
                        >
                            <X size={17} />
                        </button>
                    </div>
                )}

                <section className="pos-order-content">
                    <div className="pos-menu-panel">
                        <div className="pos-menu-toolbar">
                            <div className="pos-menu-search">
                                <Search size={18} />

                                <input
                                    type="text"
                                    placeholder="Search menu items..."
                                    value={searchTerm}
                                    onChange={(event) =>
                                        setSearchTerm(event.target.value)
                                    }
                                />

                                {searchTerm && (
                                    <button
                                        type="button"
                                        className="pos-search-clear"
                                        onClick={() => setSearchTerm("")}
                                        aria-label="Clear search"
                                    >
                                        <Plus size={15} />
                                    </button>
                                )}
                            </div>
                        </div>

                        <div className="pos-menu-categories">
                            <button
                                type="button"
                                className={`pos-category-button ${
                                    selectedCategory === "all" ? "active" : ""
                                }`}
                                onClick={() => setSelectedCategory("all")}
                            >
                                All Items
                            </button>

                            {categories.map((category) => (
                                <button
                                    type="button"
                                    key={category.key}
                                    className={`pos-category-button ${
                                        selectedCategory === category.key
                                            ? "active"
                                            : ""
                                    }`}
                                    onClick={() =>
                                        setSelectedCategory(category.key)
                                    }
                                >
                                    {category.name}
                                </button>
                            ))}
                        </div>

                        <div className="pos-menu-meta">
                            <label className="pos-hide-sold-out">
                                <input
                                    type="checkbox"
                                    checked={hideUnavailable}
                                    onChange={(event) =>
                                        setHideUnavailable(event.target.checked)
                                    }
                                />
                                <span>Hide unavailable</span>
                            </label>

                            <span className="pos-menu-count">
                                {filteredProducts.length}{" "}
                                {filteredProducts.length === 1 ? "Item" : "Items"}
                            </span>
                        </div>

                        {error && (
                            <div className="pos-menu-message error">
                                <span>{error}</span>

                                <button
                                    type="button"
                                    onClick={() => setError("")}
                                >
                                    Dismiss
                                </button>
                            </div>
                        )}

                        {loading ? (
                            <div className="pos-menu-message">
                                Loading menu items...
                            </div>
                        ) : (
                            <div className="pos-products-grid">
                                {filteredProducts.map((product) => {
                                    const isSoldOut = !product.isAvailable;
                                    const selectedQuantity =
                                        getSelectedQuantity(product.id);

                                    return (
                                        <article
                                            className={`pos-product-card ${
                                                isSoldOut ? "sold-out" : ""
                                            } ${
                                                selectedQuantity ? "selected" : ""
                                            }`}
                                            key={product.id}
                                            role="button"
                                            tabIndex={0}
                                            aria-disabled={isSoldOut}
                                            onClick={() => openExtrasModal(product)}
                                            onKeyDown={(event) => {
                                                if (
                                                    event.key === "Enter" ||
                                                    event.key === " "
                                                ) {
                                                    event.preventDefault();
                                                    openExtrasModal(product);
                                                }
                                            }}
                                        >
                                            {selectedQuantity > 0 && (
                                                <span className="pos-product-selected-count">
                                                    {selectedQuantity}
                                                </span>
                                            )}

                                            <div className="pos-product-image">
                                                {product.imagePath ? (
                                                    <img
                                                        src={getImageUrl(product.imagePath)}
                                                        alt={product.name}
                                                    />
                                                ) : (
                                                    <span className="pos-product-image-placeholder">
                                                        Product Image
                                                    </span>
                                                )}

                                                {product.tag && !isSoldOut && (
                                                    <span className="pos-product-tag">
                                                        <Flame size={12} />
                                                        {product.tag}
                                                    </span>
                                                )}

                                                {isSoldOut && (
                                                    <span className="pos-product-sold-label">
                                                        UNAVAILABLE
                                                    </span>
                                                )}
                                            </div>

                                            <div className="pos-product-details">
                                                <h3>{product.name}</h3>

                                                <div className="pos-product-info">
                                                    <span
                                                        className={`pos-product-stock ${
                                                            isSoldOut
                                                                ? "unavailable"
                                                                : ""
                                                        }`}
                                                    >
                                                        {isSoldOut
                                                            ? "Unavailable"
                                                            : "Available"}
                                                    </span>

                                                    <span className="pos-product-price">
                                                        {formatPrice(product.price)}
                                                    </span>
                                                </div>
                                            </div>
                                        </article>
                                    );
                                })}

                                {!error && filteredProducts.length === 0 && (
                                    <div className="pos-menu-message empty">
                                        No menu items found.
                                    </div>
                                )}
                            </div>
                        )}
                    </div>

                    <aside className="pos-order-panel">

                        <div className="pos-order-type">
                            <button
                                type="button"
                                className={orderType === "dine_in" ? "active" : ""}
                                onClick={() => changeOrderType("dine_in")}
                                disabled={isSubmitting}
                            >
                                <UtensilsCrossed size={16} />
                                Dine In
                            </button>

                            <button
                                type="button"
                                className={orderType === "takeout" ? "active" : ""}
                                onClick={() => changeOrderType("takeout")}
                                disabled={isSubmitting}
                            >
                                <ShoppingBag size={16} />
                                Takeout
                            </button>
                        </div>

                        <div
                            className="pos-customer-name-field"
                            style={{
                                marginTop: "16px",
                                display: "flex",
                                flexDirection: "column",
                                gap: "7px"
                            }}
                        >
                            <label
                                htmlFor="pos-customer-name"
                                style={{
                                    fontSize: "13px",
                                    fontWeight: 500,
                                    color: "#444444"
                                }}
                            >
                                Customer Name
                                <span
                                    style={{
                                        marginLeft: "5px",
                                        color: "#999999",
                                        fontWeight: 400
                                    }}
                                >
                                    (Optional)
                                </span>
                            </label>

                            <input
                                id="pos-customer-name"
                                type="text"
                                placeholder="Enter customer name"
                                value={customerName}
                                onChange={(event) =>
                                    setCustomerName(event.target.value)
                                }
                                maxLength={100}
                                disabled={isSubmitting}
                                autoComplete="off"
                                style={{
                                    width: "100%",
                                    height: "40px",
                                    padding: "0 12px",
                                    border: "1px solid #dddddd",
                                    borderRadius: "6px",
                                    outline: "none",
                                    backgroundColor: "#ffffff",
                                    color: "#333333",
                                    fontSize: "13px",
                                    boxSizing: "border-box"
                                }}
                            />
                        </div>

                        {orderType === "dine_in" && (
                            <div className="pos-table-selection">
                                <label>Table Number</label>

                                <button
                                    type="button"
                                    className="pos-table-select"
                                    onClick={openTableModal}
                                    disabled={isSubmitting || tables.length === 0}
                                    aria-label="Choose a restaurant table"
                                >
                                    <span>
                                        {selectedTable?.name ||
                                            (tables.length === 0
                                                ? "No tables found"
                                                : "Select a table")}
                                    </span>

                                    <ChevronDown size={16} />
                                </button>
                            </div>
                        )}

                        <div className="pos-cart-divider" />

                        <div className="pos-cart-list-header">
                            <div>
                                <h3>Order Items</h3>
                                <span>
                                    {cartCount} {cartCount === 1 ? "item" : "items"}
                                </span>
                            </div>

                            <button
                                type="button"
                                className="pos-cart-clear"
                                onClick={clearCart}
                                disabled={cart.length === 0 || isSubmitting}
                            >
                                <Trash2 size={14} />
                                Clear
                            </button>
                        </div>

                        <div className="pos-cart-items">
                            {cart.map((item) => {
                                const extrasTotal = (item.extras || []).reduce(
                                    (sum, extra) =>
                                        sum + Number(extra.price || 0),
                                    0
                                );

                                const lineTotal =
                                    (Number(item.price || 0) + extrasTotal) *
                                    item.quantity;

                                return (
                                    <div className="pos-cart-item" key={item.id}>
                                        <div className="pos-cart-item-image">
                                            {item.imagePath ? (
                                                <img
                                                    src={getImageUrl(item.imagePath)}
                                                    alt={item.name}
                                                />
                                            ) : (
                                                <span>Image</span>
                                            )}
                                        </div>

                                        <div className="pos-cart-item-details">
                                            <div className="pos-cart-item-heading">
                                                <h4>{item.name}</h4>

                                                <strong>
                                                    {formatPrice(lineTotal)}
                                                </strong>
                                            </div>

                                            {(item.extras || []).length > 0 && (
                                                <div className="pos-cart-item-extras">
                                                    {item.extras.map((extra) => (
                                                        <span key={extra.id}>
                                                            {extra.name}
                                                            {Number(extra.price) > 0
                                                                ? ` · +${formatPrice(extra.price)}`
                                                                : " · Free"}
                                                        </span>
                                                    ))}
                                                </div>
                                            )}

                                            {item.notes && (
                                                <span className="pos-cart-item-note">
                                                    Note: {item.notes}
                                                </span>
                                            )}

                                            <div className="pos-cart-item-controls">
                                                <div className="pos-cart-quantity">
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            updateQuantity(item.id, -1)
                                                        }
                                                        disabled={isSubmitting}
                                                        aria-label={`Decrease ${item.name} quantity`}
                                                    >
                                                        <Minus size={13} />
                                                    </button>

                                                    <span>{item.quantity}</span>

                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            updateQuantity(item.id, 1)
                                                        }
                                                        disabled={isSubmitting}
                                                        aria-label={`Increase ${item.name} quantity`}
                                                    >
                                                        <Plus size={13} />
                                                    </button>
                                                </div>

                                                <button
                                                    type="button"
                                                    className="pos-cart-edit"
                                                    onClick={() =>
                                                        openEditCartItem(item)
                                                    }
                                                    disabled={isSubmitting}
                                                    aria-label={`Edit ${item.name}`}
                                                    title="Edit item"
                                                    style={{
                                                        width: "30px",
                                                        height: "30px",
                                                        padding: 0,
                                                        marginLeft: "auto",
                                                        flexShrink: 0,
                                                        display: "inline-flex",
                                                        alignItems: "center",
                                                        justifyContent: "center",
                                                        border: "1px solid #e5e5e5",
                                                        borderRadius: "6px",
                                                        background: "#ffffff",
                                                        color: "#666666",
                                                        cursor: "pointer"
                                                    }}
                                                >
                                                    <Pencil size={14} />
                                                </button>

                                                <button
                                                    type="button"
                                                    className="pos-cart-remove"
                                                    onClick={() =>
                                                        removeFromCart(item.id)
                                                    }
                                                    disabled={isSubmitting}
                                                    aria-label={`Remove ${item.name}`}
                                                >
                                                    <Trash2 size={15} />
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}

                            {cart.length === 0 && (
                                <div className="pos-cart-empty">
                                    <ShoppingBag size={25} />
                                    <strong>No items added</strong>
                                    <span>
                                        Select a product to start an order.
                                    </span>
                                </div>
                            )}
                        </div>

                        <div className="pos-cart-summary">
                            <div className="pos-cart-grand-total">
                                <span>Total</span>
                                <strong>{formatPrice(cashCartSubtotal)}</strong>
                            </div>

                            <button
                                type="button"
                                className="pos-checkout-button"
                                onClick={handleProceedToPayment}
                                disabled={
                                    isSubmitting ||
                                    cart.length === 0 ||
                                    (orderType === "dine_in" &&
                                        !selectedTableId)
                                }
                            >
                                <span>
                                    {isSubmitting
                                        ? "Saving Order..."
                                        : "Proceed to Payment"}
                                </span>
                                <ArrowRight size={18} />
                            </button>

                            <div className="pos-cart-actions">
                                <button
                                    type="button"
                                    className="pos-send-kitchen"
                                    onClick={handleSendToKitchen}
                                    disabled={
                                        isSubmitting ||
                                        cart.length === 0 ||
                                        (orderType === "dine_in" &&
                                            !selectedTableId)
                                    }
                                >
                                    <UtensilsCrossed size={15} />
                                    {isSubmitting
                                        ? "Saving Order..."
                                        : "Send to Kitchen"}
                                </button>

                                <button
                                    type="button"
                                    className="pos-clear-order"
                                    onClick={clearCart}
                                    disabled={
                                        cart.length === 0 || isSubmitting
                                    }
                                >
                                    <Trash2 size={15} />
                                    Clear Order
                                </button>
                            </div>

                            <p className="pos-order-integration-note">
                                Proceed to Payment saves the order and opens checkout.
                                Send to Kitchen saves it without collecting payment.
                            </p>
                        </div>
                    </aside>
                </section>
            </main>

            <TableModal
                isOpen={showTableModal}
                tables={tables}
                selectedTableId={selectedTableId}
                onClose={() => setShowTableModal(false)}
                onConfirm={handleTableConfirm}
            />

            <ExtrasModal
                isOpen={showExtrasModal}
                item={selectedProduct}
                editItem={editingCartItem}
                addOns={addOns}
                cartItems={cart}
                table={
                    orderType === "dine_in"
                        ? selectedTable?.name || "No table selected"
                        : "Takeout"
                }
                customer={customerName.trim() || "Walk-in Customer"}
                onClose={closeExtrasModal}
                onAddToOrder={addCustomizedItem}
            />

            <UnavailableModal
                isOpen={Boolean(unavailableModal)}
                onClose={closeUnavailableModal}
                variant={unavailableModal?.variant || "general"}
                title={unavailableModal?.title}
                message={unavailableModal?.message}
                resourceName={unavailableModal?.resourceName}
                reason={unavailableModal?.reason}
                unavailableIngredients={
                    unavailableModal?.unavailableIngredients || []
                }
            />

            <PaymentModal
                isOpen={showPaymentModal}
                order={paymentOrder}
                table={paymentOrder?.table}
                customer={paymentOrder?.customer}
                onClose={closePaymentModal}
                onCancel={cancelPaymentModal}
                isCancelling={isCancellingPayment}
                cancelError={paymentCancelError}
                onMarkPaid={handleGuestPayment}
                onAllPaid={handleAllGuestsPaid}
            />

            <SuccessfulPaymentModal
                isOpen={showSuccessfulPayment}
                order={successfulOrder}
                payment={successfulPayment}
                onClose={() => setShowSuccessfulPayment(false)}
                onNewOrder={() => {
                    setShowSuccessfulPayment(false);
                    handleNewOrder();
                }}
                onEmailReceipt={() => {
                    setSuccessMessage(
                        "Email receipt delivery is not connected yet."
                    );
                }}
            />
        </div>
    );
};

export default Order;
