
import { useEffect, useRef, useState } from "react";
import {
    X,
    Minus,
    Plus,
    Image as ImageIcon,
    AlertTriangle
} from "lucide-react";
import "./ExtrasModal.css";

const API_BASE_URL =
    import.meta.env.VITE_API_URL ||
    `${window.location.protocol}//${window.location.hostname}:3000`;

const formatPrice = (price) =>
    `₱${Number(price || 0).toFixed(2)}`;

const defaultItem = {
    id: 1,
    name: "Sisig Rice Meal",
    category: "Silog",
    price: 99,
    image:
        "https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=900&q=85"
};

const toBoolean = (value) => {
    if (typeof value === "boolean") return value;
    if (typeof value === "number") return value === 1;

    if (typeof value === "string") {
        return !["false", "0", "no", ""].includes(
            value.trim().toLowerCase()
        );
    }

    return null;
};

const getIngredientValue = (ingredient, keys) => {
    for (const key of keys) {
        if (
            ingredient?.[key] !== undefined &&
            ingredient?.[key] !== null &&
            ingredient?.[key] !== ""
        ) {
            return ingredient[key];
        }
    }

    return null;
};

const getIngredientKey = (ingredient) => {
    const inventoryItemId = getIngredientValue(ingredient, [
        "inventoryItemId",
        "inventory_item_id"
    ]);

    if (inventoryItemId !== null) {
        return String(inventoryItemId);
    }

    const name = getIngredientValue(ingredient, [
        "ingredientName",
        "ingredient_name",
        "name"
    ]);

    return `missing-${String(name || "unknown").toLowerCase()}`;
};

const getCartReservedUsage = (
    cartItems,
    addOns,
    excludedLineId = null
) => {
    const addOnMap = new Map(
        addOns.map((addOn) => [
            String(addOn.id),
            addOn
        ])
    );

    const reservedUsage = new Map();

    (Array.isArray(cartItems) ? cartItems : []).forEach((cartItem) => {
        if (
            excludedLineId !== null &&
            String(cartItem.id) === String(excludedLineId)
        ) {
            return;
        }

        const addOnIds = Array.isArray(cartItem.extraIds)
            ? cartItem.extraIds.map(String)
            : (cartItem.extras || []).map((extra) =>
                String(extra.id)
            );

        const cartQuantity = Math.max(
            1,
            Number(cartItem.quantity) || 1
        );

        addOnIds.forEach((addOnId) => {
            const addOn = addOnMap.get(addOnId);

            if (!addOn) return;

            const ingredients = Array.isArray(addOn.ingredients)
                ? addOn.ingredients
                : [];

            ingredients.forEach((ingredient) => {
                const inventoryItemId = getIngredientValue(
                    ingredient,
                    [
                        "inventoryItemId",
                        "inventory_item_id"
                    ]
                );

                const quantityValue = getIngredientValue(
                    ingredient,
                    [
                        "quantity",
                        "quantityRequired",
                        "quantity_required",
                        "requiredQuantity",
                        "required_quantity"
                    ]
                );

                if (
                    inventoryItemId === null ||
                    quantityValue === null
                ) {
                    return;
                }

                const quantityPerAddOn = Number(quantityValue);

                if (
                    !Number.isFinite(quantityPerAddOn) ||
                    quantityPerAddOn <= 0
                ) {
                    return;
                }

                const ingredientId = String(inventoryItemId);

                const currentReserved =
                    reservedUsage.get(ingredientId) || 0;

                reservedUsage.set(
                    ingredientId,
                    currentReserved +
                        quantityPerAddOn * cartQuantity
                );
            });
        });
    });

    return reservedUsage;
};

const formatQuantity = (value, unit = "") => {
    if (value === null || value === undefined || value === "") {
        return "Unknown";
    }

    const number = Number(value);

    if (!Number.isFinite(number)) {
        return "Unknown";
    }

    const formatted = number.toLocaleString(undefined, {
        maximumFractionDigits: 3
    });

    return unit ? `${formatted} ${unit}` : formatted;
};

const calculateStockIssues = (
    extras,
    itemQuantity,
    reservedUsage = new Map()
) => {
    const ingredientUsage = new Map();
    const addOnIssues = [];

    extras.forEach((extra) => {
        const activeValue = toBoolean(
            extra.isActive ?? extra.is_active
        );

        if (activeValue === false) {
            addOnIssues.push({
                key: `addon-${extra.id}`,
                name: extra.name || "Selected add-on",
                currentStock: null,
                requiredQuantity: null,
                unit: "",
                reason: "This add-on is inactive."
            });

            return;
        }

        const ingredients = Array.isArray(extra.ingredients)
            ? extra.ingredients
            : [];

        ingredients.forEach((ingredient) => {
            const inventoryItemId = getIngredientValue(
                ingredient,
                [
                    "inventoryItemId",
                    "inventory_item_id"
                ]
            );

            const name =
                getIngredientValue(ingredient, [
                    "ingredientName",
                    "ingredient_name",
                    "name"
                ]) || "Unknown ingredient";

            const unit =
                getIngredientValue(ingredient, [
                    "unit",
                    "measurementUnit",
                    "measurement_unit"
                ]) || "";

            const quantityValue = getIngredientValue(
                ingredient,
                [
                    "quantity",
                    "quantityRequired",
                    "quantity_required",
                    "requiredQuantity",
                    "required_quantity"
                ]
            );

            const currentStockValue = getIngredientValue(
                ingredient,
                [
                    "currentStock",
                    "current_stock",
                    "availableStock",
                    "available_stock"
                ]
            );

            const activeValue = getIngredientValue(
                ingredient,
                [
                    "isActive",
                    "is_active"
                ]
            );

            const key = getIngredientKey(ingredient);

            let usage = ingredientUsage.get(key);

            if (!usage) {
                usage = {
                    key,
                    name,
                    unit,
                    requiredQuantity: 0,
                    currentStock: null,
                    hasStockValue: false,
                    isActive: true,
                    activeStatusUnknown: false,
                    invalidRecipe: false,
                    missingInventoryId: !inventoryItemId
                };

                ingredientUsage.set(key, usage);
            }

            const quantityPerAddOn = Number(quantityValue);

            if (
                quantityValue === null ||
                !Number.isFinite(quantityPerAddOn) ||
                quantityPerAddOn <= 0
            ) {
                usage.invalidRecipe = true;
            } else {
                usage.requiredQuantity +=
                    quantityPerAddOn * itemQuantity;
            }

            if (activeValue === null) {
                usage.activeStatusUnknown = true;
            } else if (toBoolean(activeValue) === false) {
                usage.isActive = false;
            }

            if (
                currentStockValue === null ||
                !Number.isFinite(Number(currentStockValue))
            ) {
                usage.hasStockValue = false;
            } else {
                const stock = Number(currentStockValue);

                if (!usage.hasStockValue) {
                    usage.currentStock = stock;
                    usage.hasStockValue = true;
                } else {
                    usage.currentStock = Math.min(
                        usage.currentStock,
                        stock
                    );
                }
            }
        });
    });

    const ingredientIssues = Array.from(
        ingredientUsage.values()
    )
        .map((usage) => {
            const reservedQuantity =
                reservedUsage.get(usage.key) || 0;

            const remainingStock = usage.hasStockValue
                ? Math.max(
                    0,
                    usage.currentStock - reservedQuantity
                )
                : null;

            return {
                ...usage,
                remainingStock
            };
        })
        .filter((usage) => {
            return (
                usage.invalidRecipe ||
                usage.missingInventoryId ||
                !usage.isActive ||
                usage.activeStatusUnknown ||
                !usage.hasStockValue ||
                usage.remainingStock + 0.0000001 <
                    usage.requiredQuantity
            );
        })
        .map((usage) => {
            let reason = "Insufficient stock.";

            if (usage.invalidRecipe) {
                reason = "The ingredient recipe has an invalid quantity.";
            } else if (usage.missingInventoryId) {
                reason = "The inventory ingredient could not be identified.";
            } else if (!usage.isActive) {
                reason = "This inventory ingredient is inactive.";
            } else if (usage.activeStatusUnknown) {
                reason = "Ingredient availability could not be verified.";
            } else if (!usage.hasStockValue) {
                reason = "Current ingredient stock could not be verified.";
            }

            return {
                ...usage,
                currentStock: usage.remainingStock,
                reason
            };
        });

    return [...addOnIssues, ...ingredientIssues];
};

const formatStockIssue = (issue) => {
    if (
        issue.currentStock === null ||
        issue.requiredQuantity === null
    ) {
        return `${issue.name}: ${issue.reason}`;
    }

    return `${issue.name}: ${formatQuantity(
        issue.currentStock,
        issue.unit
    )} available · ${formatQuantity(
        issue.requiredQuantity,
        issue.unit
    )} required`;
};

const ExtrasModal = ({
    isOpen,
    item = defaultItem,
    editItem = null,
    addOns = [],
    cartItems = [],
    onClose,
    onAddToOrder
}) => {
    const [internalOpen, setInternalOpen] = useState(true);
    const [quantity, setQuantity] = useState(1);
    const [selectedExtras, setSelectedExtras] = useState([]);
    const [imageError, setImageError] = useState(false);

    const [stockAddOns, setStockAddOns] = useState([]);
    const [stockStatus, setStockStatus] = useState("idle");
    const [stockError, setStockError] = useState("");

    const selectAllCheckboxRef = useRef(null);

    const visible = isOpen ?? internalOpen;
    const isEditing = Boolean(editItem);

    const existingExtraIds = new Set(
        (editItem?.extras || []).map((extra) => String(extra.id))
    );

    const sourceAddOns =
        stockStatus === "loaded"
            ? stockAddOns
            : Array.isArray(addOns)
                ? addOns
                : [];

    const extraMap = new Map();

    sourceAddOns.forEach((addOn) => {
        if (addOn?.id !== undefined && addOn?.id !== null) {
            extraMap.set(String(addOn.id), {
                ...addOn,
                id: String(addOn.id),
                price: Number(addOn.price || 0)
            });
        }
    });

    (editItem?.extras || []).forEach((extra) => {
        const extraId = String(extra.id);

        if (!extraMap.has(extraId)) {
            extraMap.set(extraId, {
                ...extra,
                id: extraId,
                price: Number(extra.price || 0),
                isActive:
                    stockStatus === "loaded"
                        ? false
                        : extra.isActive ?? true,
                ingredients: Array.isArray(extra.ingredients)
                    ? extra.ingredients
                    : []
            });
        }
    });

    const availableExtras = [...extraMap.values()].filter((extra) => {
        const extraId = String(extra.id);

        const isActive =
            extra.isActive !== false &&
            extra.isActive !== 0 &&
            extra.is_active !== false &&
            extra.is_active !== 0;

        return isActive || existingExtraIds.has(extraId);
    });

    const selectedExtraRecords = selectedExtras.map((selected) =>
        availableExtras.find(
            (extra) => String(extra.id) === String(selected.id)
        ) || selected
    );

    const reservedUsage = getCartReservedUsage(
        cartItems,
        sourceAddOns,
        editItem?.id ?? null
    );

    const selectedStockIssues = calculateStockIssues(
        selectedExtraRecords,
        quantity,
        reservedUsage
    );

    const unitPrice = Number(item?.price || 0);

    const extrasTotal = selectedExtras.reduce(
        (total, extra) => total + Number(extra.price || 0),
        0
    );

    const total = (unitPrice + extrasTotal) * quantity;

    const imageSource =
        item?.image ||
        item?.imageUrl ||
        item?.imagePath ||
        item?.thumbnail;

    const categoryName =
        typeof item?.category === "string"
            ? item.category
            : item?.category?.name ||
                item?.categoryName ||
                item?.category_name ||
                "Menu Item";

    useEffect(() => {
        if (!visible) return;

        let isCurrent = true;

        const loadAddOnStock = async () => {
            setStockStatus("loading");
            setStockError("");
            setStockAddOns([]);

            try {
                const response = await fetch(
                    `${API_BASE_URL}/api/add-ons/available`,
                    {
                        credentials: "include"
                    }
                );

                const payload = await response.json().catch(() => ({}));

                if (!response.ok || payload.success === false) {
                    throw new Error(
                        payload.message ||
                        "Unable to verify add-on ingredient stock."
                    );
                }

                const freshAddOns = Array.isArray(payload.addOns)
                    ? payload.addOns
                    : Array.isArray(payload.data?.addOns)
                        ? payload.data.addOns
                        : [];

                if (!isCurrent) return;

                setStockAddOns(
                    freshAddOns.map((addOn) => ({
                        ...addOn,
                        id: String(addOn.id),
                        price: Number(addOn.price || 0),
                        isActive: toBoolean(addOn.isActive),
                        ingredients: Array.isArray(addOn.ingredients)
                            ? addOn.ingredients
                            : []
                    }))
                );

                setStockStatus("loaded");
            } catch (error) {
                if (!isCurrent) return;

                setStockError(
                    error.message ||
                    "Unable to verify add-on ingredient stock."
                );

                setStockStatus("error");
            }
        };

        loadAddOnStock();

        return () => {
            isCurrent = false;
        };
    }, [visible]);

    useEffect(() => {
        if (!visible) return;

        setQuantity(
            isEditing
                ? Math.max(1, Number(editItem?.quantity) || 1)
                : 1
        );

        if (isEditing) {
            setSelectedExtras(
                (editItem?.extras || []).map((extra) => ({
                    id: String(extra.id),
                    name: extra.name,
                    price: Number(extra.price || 0)
                }))
            );
        } else {
            setSelectedExtras([]);
        }

        setImageError(false);
    }, [visible, item?.id, editItem?.id]);

    useEffect(() => {
        if (!visible) return;

        const handleKeyDown = (event) => {
            if (event.key === "Escape") {
                if (onClose) {
                    onClose();
                } else {
                    setInternalOpen(false);
                }
            }
        };

        window.addEventListener("keydown", handleKeyDown);

        return () => {
            window.removeEventListener("keydown", handleKeyDown);
        };
    }, [visible, onClose]);

    const getExtraAvailability = (extra) => {
        const extraId = String(extra.id);

        const isSelected = selectedExtras.some(
            (selected) => String(selected.id) === extraId
        );

        const ownIssues = calculateStockIssues(
            [extra],
            quantity,
            reservedUsage
        );

        const extrasToCheck = isSelected
            ? selectedExtraRecords
            : [
                ...selectedExtraRecords.filter(
                    (selected) =>
                        String(selected.id) !== extraId
                ),
                extra
            ];

        const combinedIssues = calculateStockIssues(
            extrasToCheck,
            quantity,
            reservedUsage
        );

        const relevantKeys = new Set([
            `addon-${extraId}`,
            ...(Array.isArray(extra.ingredients)
                ? extra.ingredients.map(getIngredientKey)
                : [])
        ]);

        const relevantIssues = combinedIssues.filter((issue) =>
            relevantKeys.has(issue.key)
        );

        const displayedIssues =
            ownIssues.length > 0
                ? ownIssues
                : relevantIssues;

        let statusLabel = "Available";

        if (stockStatus === "loading" || stockStatus === "idle") {
            statusLabel = "Checking";
        } else if (stockStatus === "error") {
            statusLabel = "Unverified";
        } else if (displayedIssues.length > 0) {
            statusLabel = isSelected
                ? "Insufficient stock"
                : "Unavailable";
        } else if (isSelected) {
            statusLabel = "Selected";
        }

        return {
            isSelected,
            displayedIssues,
            statusLabel,
            unavailable:
                stockStatus === "loaded" &&
                displayedIssues.length > 0
        };
    };

    const selectableExtras =
        stockStatus === "loaded"
            ? availableExtras.filter(
                (extra) =>
                    calculateStockIssues(
                        [extra],
                        quantity,
                        reservedUsage
                    ).length === 0
            )
            : [];

    const selectedSelectableCount = selectableExtras.filter((extra) =>
        selectedExtras.some(
            (selected) => String(selected.id) === String(extra.id)
        )
    ).length;

    const allSelectableSelected =
        selectableExtras.length > 0 &&
        selectedSelectableCount === selectableExtras.length;

    const someSelectableSelected =
        selectedSelectableCount > 0 &&
        !allSelectableSelected;

    useEffect(() => {
        if (selectAllCheckboxRef.current) {
            selectAllCheckboxRef.current.indeterminate =
                someSelectableSelected;
        }
    }, [someSelectableSelected]);

    if (!visible || !item) return null;

    const handleClose = () => {
        if (onClose) {
            onClose();
        } else {
            setInternalOpen(false);
        }
    };

    const toggleExtra = (extra) => {
        const extraId = String(extra.id);

        const exists = selectedExtras.some(
            (selected) => String(selected.id) === extraId
        );

        if (exists) {
            setSelectedExtras((current) =>
                current.filter(
                    (selected) => String(selected.id) !== extraId
                )
            );

            return;
        }

        if (stockStatus !== "loaded") return;

        const availability = getExtraAvailability(extra);

        if (availability.unavailable) return;

        setSelectedExtras((current) => [
            ...current,
            {
                id: extraId,
                name: extra.name,
                price: Number(extra.price || 0)
            }
        ]);
    };

    const toggleAllExtras = () => {
        if (
            stockStatus !== "loaded" ||
            selectableExtras.length === 0
        ) {
            return;
        }

        const selectableIds = new Set(
            selectableExtras.map((extra) => String(extra.id))
        );

        if (allSelectableSelected) {
            setSelectedExtras((current) =>
                current.filter(
                    (extra) => !selectableIds.has(String(extra.id))
                )
            );

            return;
        }

        setSelectedExtras((current) => {
            const selectedMap = new Map(
                current.map((extra) => [
                    String(extra.id),
                    extra
                ])
            );

            selectableExtras.forEach((extra) => {
                selectedMap.set(String(extra.id), {
                    id: String(extra.id),
                    name: extra.name,
                    price: Number(extra.price || 0)
                });
            });

            return Array.from(selectedMap.values());
        });
    };

    const canAddToOrder =
        selectedStockIssues.length === 0 &&
        (
            stockStatus === "loaded" ||
            selectedExtras.length === 0
        );

    const handleAddToOrder = () => {
        if (!canAddToOrder) return;

        const customizedItem = {
            ...item,
            quantity,
            extras: selectedExtras.map((extra) => ({
                id: String(extra.id),
                name: extra.name,
                price: Number(extra.price || 0)
            })),
            extraIds: selectedExtras.map((extra) =>
                String(extra.id)
            ),
            notes: editItem?.notes || "",
            subtotal: total
        };

        onAddToOrder?.(customizedItem, editItem?.id || null);
        handleClose();
    };

    return (
        <div
            className="extras-modal-overlay"
            onClick={handleClose}
        >
            <section
                className="extras-modal"
                role="dialog"
                aria-modal="true"
                aria-labelledby="extras-modal-title"
                onClick={(event) => event.stopPropagation()}
            >
                <div className="extras-modal-visual">
                    {imageSource && !imageError ? (
                        <img
                            className="extras-modal-visual-image"
                            src={imageSource}
                            alt={item.name}
                            onError={() => setImageError(true)}
                        />
                    ) : (
                        <div className="extras-modal-visual-fallback">
                            <ImageIcon size={38} />
                            <span>No image available</span>
                        </div>
                    )}

                    <div className="extras-modal-visual-gradient" />

                    <div className="extras-modal-product-details">
                        <span className="extras-modal-product-category">
                            {categoryName}
                        </span>

                        <h2>{item.name}</h2>

                        <strong>
                            {formatPrice(unitPrice)}
                            <small> / item</small>
                        </strong>
                    </div>
                </div>

                <div className="extras-modal-panel">
                    <header className="extras-modal-header">
                        <div>
                            <span className="extras-modal-eyebrow">
                                {isEditing
                                    ? "EDIT ORDER ITEM"
                                    : "CUSTOMIZE YOUR ORDER"}
                            </span>

                            <h2 id="extras-modal-title">
                                {isEditing
                                    ? "Edit Item Add-ons"
                                    : "Choose Your Add-ons"}
                            </h2>

                            <p>
                                {isEditing
                                    ? "Update the selected add-ons or quantity."
                                    : "Select any additions you'd like."}
                            </p>
                        </div>

                        <button
                            type="button"
                            className="extras-modal-close"
                            onClick={handleClose}
                            aria-label="Close modal"
                        >
                            <X size={19} />
                        </button>
                    </header>

                    <div className="extras-modal-options">
                        {stockStatus === "loading" && (
                            <div className="extras-modal-stock-message checking">
                                Checking add-on ingredient stock...
                            </div>
                        )}

                        {stockStatus === "error" && (
                            <div
                                className="extras-modal-stock-message error"
                                role="alert"
                            >
                                <AlertTriangle size={15} />
                                <span>{stockError}</span>
                            </div>
                        )}

                        {stockStatus === "loaded" &&
                            availableExtras.length > 0 && (
                                <div
                                    style={{
                                        display: "flex",
                                        justifyContent: "flex-end",
                                        alignItems: "center",
                                        padding: "0 2px 10px"
                                    }}
                                >
                                    <label
                                        style={{
                                            display: "inline-flex",
                                            alignItems: "center",
                                            gap: "7px",
                                            color: "#777",
                                            fontSize: "11px",
                                            fontWeight: 550,
                                            cursor: selectableExtras.length
                                                ? "pointer"
                                                : "not-allowed"
                                        }}
                                    >
                                        <span>Select all</span>

                                        <input
                                            ref={selectAllCheckboxRef}
                                            type="checkbox"
                                            checked={allSelectableSelected}
                                            disabled={
                                                selectableExtras.length === 0
                                            }
                                            onChange={toggleAllExtras}
                                            aria-label="Select all available add-ons"
                                            style={{
                                                width: "14px",
                                                height: "14px",
                                                margin: 0,
                                                accentColor: "#d6a400",
                                                cursor: selectableExtras.length
                                                    ? "pointer"
                                                    : "not-allowed"
                                            }}
                                        />
                                    </label>
                                </div>
                            )}

                        {availableExtras.length > 0 ? (
                            availableExtras.map((extra) => {
                                const extraId = String(extra.id);

                                const availability =
                                    getExtraAvailability(extra);

                                const isDisabled =
                                    !availability.isSelected &&
                                    (
                                        stockStatus !== "loaded" ||
                                        availability.unavailable
                                    );

                                const tooltipId =
                                    `extras-modal-tooltip-${extraId}`;

                                return (
                                    <label
                                        className={`extras-modal-option ${
                                            availability.isSelected
                                                ? "selected"
                                                : ""
                                        } ${
                                            availability.unavailable
                                                ? "unavailable"
                                                : ""
                                        }`}
                                        key={extraId}
                                    >
                                        <div className="extras-modal-option-main">
                                            <div className="extras-modal-option-info">
                                                <input
                                                    type="checkbox"
                                                    checked={availability.isSelected}
                                                    disabled={isDisabled}
                                                    onChange={() =>
                                                        toggleExtra(extra)
                                                    }
                                                />

                                                <span className="extras-modal-option-name">
                                                    {extra.name}
                                                </span>
                                            </div>

                                            <div className="extras-modal-option-right">
                                                <span
                                                    className="extras-modal-option-status-wrap"
                                                    tabIndex={
                                                        availability.unavailable
                                                            ? 0
                                                            : undefined
                                                    }
                                                    aria-describedby={
                                                        availability.unavailable
                                                            ? tooltipId
                                                            : undefined
                                                    }
                                                >
                                                    <span
                                                        className={`extras-modal-option-status ${
                                                            availability.unavailable
                                                                ? "unavailable"
                                                                : availability.isSelected
                                                                    ? "selected"
                                                                    : stockStatus === "error"
                                                                        ? "unverified"
                                                                        : "available"
                                                        }`}
                                                    >
                                                        {availability.statusLabel}
                                                    </span>

                                                    {availability.unavailable && (
                                                        <span
                                                            className="extras-modal-option-tooltip"
                                                            id={tooltipId}
                                                            role="tooltip"
                                                        >
                                                            <strong>
                                                                Why unavailable?
                                                            </strong>

                                                            {availability.displayedIssues.map(
                                                                (issue) => (
                                                                    <span
                                                                        className="extras-modal-tooltip-detail"
                                                                        key={issue.key}
                                                                    >
                                                                        <span>
                                                                            {issue.name}
                                                                        </span>

                                                                        <span>
                                                                            {formatStockIssue(issue)}
                                                                        </span>
                                                                    </span>
                                                                )
                                                            )}
                                                        </span>
                                                    )}
                                                </span>

                                                <span className="extras-modal-option-price">
                                                    {Number(extra.price) > 0
                                                        ? `+ ${formatPrice(extra.price)}`
                                                        : "Free"}
                                                </span>
                                            </div>
                                        </div>
                                    </label>
                                );
                            })
                        ) : stockStatus === "loaded" ? (
                            <div className="extras-modal-empty">
                                No add-ons available.
                            </div>
                        ) : null}
                    </div>

                    <footer className="extras-modal-footer">
                        <div className="extras-modal-summary">
                            <div className="extras-modal-quantity">
                                <span>Quantity</span>

                                <div className="extras-modal-quantity-control">
                                    <button
                                        type="button"
                                        onClick={() =>
                                            setQuantity((current) =>
                                                Math.max(1, current - 1)
                                            )
                                        }
                                        disabled={quantity <= 1}
                                        aria-label="Decrease quantity"
                                    >
                                        <Minus size={14} />
                                    </button>

                                    <strong>{quantity}</strong>

                                    <button
                                        type="button"
                                        onClick={() =>
                                            setQuantity((current) =>
                                                current + 1
                                            )
                                        }
                                        aria-label="Increase quantity"
                                    >
                                        <Plus size={14} />
                                    </button>
                                </div>
                            </div>

                            <div className="extras-modal-total">
                                <span>Total</span>
                                <strong>{formatPrice(total)}</strong>
                            </div>
                        </div>

                        <div className="extras-modal-actions">
                            <button
                                type="button"
                                className="extras-modal-cancel"
                                onClick={handleClose}
                            >
                                Cancel
                            </button>

                            <button
                                type="button"
                                className="extras-modal-add"
                                onClick={handleAddToOrder}
                                disabled={!canAddToOrder}
                            >
                                {isEditing ? "Save Changes" : "Add to Order"}
                                <Plus size={16} />
                            </button>
                        </div>
                    </footer>
                </div>
            </section>
        </div>
    );
};

export default ExtrasModal;
