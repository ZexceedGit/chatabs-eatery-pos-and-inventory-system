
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

const toBoolean = (value) => {
    return value !== false && value !== 0 && value !== "0";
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

const normalizeExtra = (extra) => ({
    id: String(extra.id),
    name: extra.name,
    price: Number(extra.price) || 0,
    isActive: toBoolean(extra.isActive ?? extra.is_active ?? true),
    sortOrder: Number(extra.sortOrder ?? extra.sort_order ?? 0)
});

const getFirstValue = (object, keys) => {
    for (const key of keys) {
        const value = object?.[key];

        if (value !== undefined && value !== null && value !== "") {
            return value;
        }
    }

    return null;
};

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

    const ingredientLists = [
        source.recipe,
        source.ingredients,
        source.recipeIngredients,
        source.recipe_ingredients,
        source.details?.ingredients,
        source.data?.ingredients
    ];

    const ingredientList = ingredientLists.find(Array.isArray);

    if (!ingredientList) {
        return [];
    }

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

    return ids.map(String).sort();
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

const Order = () => {
    const cartLineCounter = useRef(1);

    const [products, setProducts] = useState([]);
    const [categories, setCategories] = useState([]);
    const [tables, setTables] = useState([]);
    const [cart, setCart] = useState([]);

    const [searchTerm, setSearchTerm] = useState("");
    const [selectedCategory, setSelectedCategory] = useState("all");
    const [hideUnavailable, setHideUnavailable] = useState(false);
    const [orderType, setOrderType] = useState("dine_in");
    const [selectedTableId, setSelectedTableId] = useState("");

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

    const [successfulOrder, setSuccessfulOrder] = useState(null);
    const [successfulPayment, setSuccessfulPayment] = useState(null);
    const [showSuccessfulPayment, setShowSuccessfulPayment] = useState(false);

    const loadMenu = useCallback(async () => {
        setLoading(true);
        setError("");

        try {
            const [categoryResponse, menuResponse, tableResponse] =
                await Promise.all([
                    fetch(`${API_BASE_URL}/api/categories?type=menu`, {
                        credentials: "include"
                    }),
                    fetch(`${API_BASE_URL}/api/menu-items`, {
                        credentials: "include"
                    }),
                    fetch(`${API_BASE_URL}/api/tables`, {
                        credentials: "include"
                    })
                ]);

            const [categoryPayload, menuPayload, tablePayload] =
                await Promise.all([
                    categoryResponse.json().catch(() => ({})),
                    menuResponse.json().catch(() => ({})),
                    tableResponse.json().catch(() => ({}))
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

                const extras = Array.isArray(item.extras)
                    ? item.extras.map(normalizeExtra)
                    : [];

                const unavailableIngredients =
                    getUnavailableIngredients(item);

                const isAvailable =
                    toBoolean(availableValue) &&
                    unavailableIngredients.length === 0;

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
                    isAvailable,
                    unavailableIngredients,
                    unavailableReason: getUnavailableReason(item),
                    extras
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

    const filteredProducts = useMemo(() => {
        return products.filter((product) => {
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
        products,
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

    const formatDate = new Intl.DateTimeFormat("en-PH", {
        weekday: "long",
        month: "long",
        day: "numeric",
        year: "numeric"
    }).format(new Date());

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
                ? "This item cannot be prepared because one or more required ingredients are unavailable."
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

        const newLine = {
            id: editingLineId ||
                `cart-${Date.now()}-${cartLineCounter.current++}`,
            menuItemId: String(customizedItem.id ?? customizedItem.menuItemId),
            name: customizedItem.name,
            price: Number(customizedItem.price) || 0,
            imagePath: customizedItem.imagePath || customizedItem.image || null,
            quantity: Math.max(1, Number(customizedItem.quantity) || 1),
            extras: selectedExtras,
            extraIds,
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

        setCart((currentCart) =>
            currentCart
                .map((item) => {
                    if (item.id !== lineId) return item;

                    return {
                        ...item,
                        quantity: item.quantity + amount
                    };
                })
                .filter((item) => item.quantity > 0)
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
                customer: "Walk-in Customer",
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
                    extras: item.extras,
                    notes: item.notes
                }))
            };

            setCart([]);
            setSelectedTableId("");

            setSuccessMessage(
                openPaymentAfterSave
                    ? `Order ${orderForPayment.orderNumber} was saved successfully and sent to the kitchen queue. Payment is still pending.`
                    : `Order ${orderForPayment.orderNumber} was saved successfully and sent to the kitchen queue.`
            );

            if (openPaymentAfterSave) {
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

        setShowPaymentModal(false);
        setPaymentOrder(null);
        setShowSuccessfulPayment(true);

        await refreshTables();
    };

    const closePaymentModal = () => {
        setShowPaymentModal(false);
        setPaymentOrder(null);
        refreshTables();
    };

    const handleNewOrder = () => {
        setCart([]);
        setSelectedTableId("");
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
                <header className="pos-order-header">
                    <div className="pos-order-heading">
                        <h1>Orders</h1>
                        <p>{formatDate} · POS order entry</p>
                    </div>
                </header>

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
                        <div className="pos-cart-header">
                            <div>
                                <h2>Current Order</h2>
                                <p>New customer order</p>
                            </div>

                            <div className="pos-cart-icon">
                                <ShoppingBag size={20} />
                            </div>
                        </div>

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
                                    <div
                                        className="pos-cart-item"
                                        key={item.id}
                                        role="button"
                                        tabIndex={isSubmitting ? -1 : 0}
                                        aria-label={`Edit ${item.name}`}
                                        aria-disabled={isSubmitting}
                                        onClick={() => openEditCartItem(item)}
                                        onKeyDown={(event) => {
                                            if (event.target !== event.currentTarget) {
                                                return;
                                            }

                                            if (
                                                event.key === "Enter" ||
                                                event.key === " "
                                            ) {
                                                event.preventDefault();
                                                openEditCartItem(item);
                                            }
                                        }}
                                        style={{
                                            cursor: isSubmitting ? "default" : "pointer"
                                        }}
                                    >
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

                                            <div
                                                className="pos-cart-item-controls"
                                                onClick={(event) => event.stopPropagation()}
                                            >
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

                                                <div
                                                    className="pos-cart-item-actions"
                                                    style={{
                                                        display: "flex",
                                                        alignItems: "center",
                                                        gap: "7px",
                                                        marginLeft: "auto",
                                                        flexShrink: 0
                                                    }}
                                                >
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
                                                            display: "inline-flex",
                                                            alignItems: "center",
                                                            justifyContent: "center",
                                                            border: "1px solid #e5e5e5",
                                                            borderRadius: "6px",
                                                            background: "#ffffff",
                                                            color: "#666666",
                                                            cursor: "pointer",
                                                            flexShrink: 0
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
                                                        title="Delete item"
                                                    >
                                                        <Trash2 size={15} />
                                                    </button>
                                                </div>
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
                table={
                    orderType === "dine_in"
                        ? selectedTable?.name || "No table selected"
                        : "Takeout"
                }
                customer="Walk-in Customer"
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
