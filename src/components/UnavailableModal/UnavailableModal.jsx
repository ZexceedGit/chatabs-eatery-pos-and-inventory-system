import { useEffect } from "react";
import {
    AlertTriangle,
    Armchair,
    PackageX,
    X
} from "lucide-react";
import "./UnavailableModal.css";

const variantConfig = {
    item: {
        title: "Item Unavailable",
        message: "This menu item cannot be added to the order right now.",
        icon: PackageX,
        label: "Menu item"
    },
    ingredient: {
        title: "Ingredient Unavailable",
        message: "This item cannot be prepared because one or more required ingredients are unavailable.",
        icon: PackageX,
        label: "Inventory"
    },
    table: {
        title: "Table Unavailable",
        message: "This table cannot be selected for the order right now.",
        icon: Armchair,
        label: "Table"
    },
    general: {
        title: "Currently Unavailable",
        message: "This selection cannot be completed right now.",
        icon: AlertTriangle,
        label: "Unavailable"
    }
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

const formatQuantity = (value, unit = "") => {
    if (value === null || value === undefined || value === "") {
        return "Not available";
    }

    const number = Number(value);

    const formatted = Number.isFinite(number)
        ? number.toLocaleString(undefined, {
            maximumFractionDigits: 3
        })
        : String(value);

    return unit ? `${formatted} ${unit}` : formatted;
};

const UnavailableModal = ({
    isOpen,
    onClose,
    variant = "general",
    title,
    message,
    resourceName,
    reason,
    unavailableIngredients = []
}) => {
    const config = variantConfig[variant] || variantConfig.general;
    const Icon = config.icon;

    const ingredients = Array.isArray(unavailableIngredients)
        ? unavailableIngredients
        : [];

    useEffect(() => {
        if (!isOpen) return;

        const previousOverflow = document.body.style.overflow;

        const handleKeyDown = (event) => {
            if (event.key === "Escape") {
                onClose?.();
            }
        };

        document.body.style.overflow = "hidden";
        document.addEventListener("keydown", handleKeyDown);

        return () => {
            document.body.style.overflow = previousOverflow;
            document.removeEventListener("keydown", handleKeyDown);
        };
    }, [isOpen, onClose]);

    if (!isOpen) return null;

    return (
        <div
            className="chatabs-unavailable-modal-overlay"
            onClick={onClose}
        >
            <section
                className="chatabs-unavailable-modal"
                role="alertdialog"
                aria-modal="true"
                aria-labelledby="chatabs-unavailable-modal-title"
                aria-describedby="chatabs-unavailable-modal-description"
                onClick={(event) => event.stopPropagation()}
            >
                <button
                    type="button"
                    className="chatabs-unavailable-modal-close"
                    onClick={onClose}
                    aria-label="Close unavailable message"
                >
                    <X size={19} />
                </button>

                <div className="chatabs-unavailable-modal-content">
                    <div className="chatabs-unavailable-modal-icon">
                        <Icon size={27} strokeWidth={1.8} />
                    </div>

                    <span className="chatabs-unavailable-modal-label">
                        {config.label}
                    </span>

                    <h2 id="chatabs-unavailable-modal-title">
                        {title || config.title}
                    </h2>

                    {resourceName && (
                        <strong className="chatabs-unavailable-resource-name">
                            {resourceName}
                        </strong>
                    )}

                    <p id="chatabs-unavailable-modal-description">
                        {message || config.message}
                    </p>

                    {reason && (
                        <div className="chatabs-unavailable-reason">
                            <AlertTriangle size={16} />
                            <span>{reason}</span>
                        </div>
                    )}

                    {ingredients.length > 0 && (
                        <div className="chatabs-unavailable-ingredients">
                            <div className="chatabs-unavailable-ingredients-heading">
                                <div>
                                    <h3>Insufficient Ingredients</h3>
                                    <p>
                                        The following ingredients need attention.
                                    </p>
                                </div>

                                <span>{ingredients.length}</span>
                            </div>

                            <div className="chatabs-unavailable-ingredients-list">
                                {ingredients.map((ingredient, index) => {
                                    const name =
                                        getIngredientValue(ingredient, [
                                            "name",
                                            "ingredientName",
                                            "ingredient_name"
                                        ]) || `Ingredient ${index + 1}`;

                                    const available = getIngredientValue(
                                        ingredient,
                                        [
                                            "currentStock",
                                            "current_stock",
                                            "availableStock",
                                            "available_stock",
                                            "available"
                                        ]
                                    );

                                    const required = getIngredientValue(
                                        ingredient,
                                        [
                                            "requiredQuantity",
                                            "required_quantity",
                                            "quantityRequired",
                                            "quantity_required",
                                            "needed"
                                        ]
                                    );

                                    const unit =
                                        getIngredientValue(ingredient, [
                                            "unit",
                                            "measurementUnit",
                                            "measurement_unit"
                                        ]) || "";

                                    return (
                                        <div
                                            className="chatabs-unavailable-ingredient"
                                            key={
                                                ingredient.id ??
                                                ingredient.inventoryItemId ??
                                                ingredient.inventory_item_id ??
                                                `${name}-${index}`
                                            }
                                        >
                                            <div className="chatabs-unavailable-ingredient-main">
                                                <div className="chatabs-unavailable-ingredient-icon">
                                                    <PackageX
                                                        size={17}
                                                        strokeWidth={1.8}
                                                    />
                                                </div>

                                                <div className="chatabs-unavailable-ingredient-name">
                                                    <strong>{name}</strong>
                                                    {ingredient.reason && (
                                                        <span>{ingredient.reason}</span>
                                                    )}
                                                </div>
                                            </div>

                                            <div className="chatabs-unavailable-ingredient-stock">
                                                <div>
                                                    <span>Available</span>
                                                    <strong className="insufficient">
                                                        {formatQuantity(available, unit)}
                                                    </strong>
                                                </div>

                                                <div>
                                                    <span>Required</span>
                                                    <strong>
                                                        {formatQuantity(required, unit)}
                                                    </strong>
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    )}
                </div>

                <div className="chatabs-unavailable-modal-footer">
                    <button
                        type="button"
                        className="chatabs-unavailable-modal-button"
                        onClick={onClose}
                    >
                        Got it
                    </button>
                </div>
            </section>
        </div>
    );
};

export default UnavailableModal;