import { useEffect, useState } from "react";
import {
    X,
    Minus,
    Plus,
    Image as ImageIcon
} from "lucide-react";
import "./ExtrasModal.css";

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

const ExtrasModal = ({
    isOpen,
    item = defaultItem,
    editItem = null,
    addOns = [],
    onClose,
    onAddToOrder
}) => {
    const [internalOpen, setInternalOpen] = useState(true);
    const [quantity, setQuantity] = useState(1);
    const [selectedExtras, setSelectedExtras] = useState([]);
    const [imageError, setImageError] = useState(false);

    const visible = isOpen ?? internalOpen;
    const isEditing = Boolean(editItem);

    const existingExtraIds = new Set(
        (editItem?.extras || []).map((extra) => String(extra.id))
    );

    const extraMap = new Map();

    (Array.isArray(addOns) ? addOns : []).forEach((addOn) => {
        if (addOn?.id !== undefined && addOn?.id !== null) {
            extraMap.set(String(addOn.id), {
                ...addOn,
                id: String(addOn.id),
                price: Number(addOn.price || 0)
            });
        }
    });

    (editItem?.extras || []).forEach((extra) => {
        if (
            extra?.id !== undefined &&
            extra?.id !== null &&
            !extraMap.has(String(extra.id))
        ) {
            extraMap.set(String(extra.id), {
                ...extra,
                id: String(extra.id),
                price: Number(extra.price || 0)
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

        setQuantity(
            isEditing
                ? Math.max(1, Number(editItem?.quantity) || 1)
                : 1
        );

        if (isEditing) {
            const initialExtras = (editItem?.extras || []).map((extra) => {
                const currentExtra = availableExtras.find(
                    (availableExtra) =>
                        String(availableExtra.id) === String(extra.id)
                );

                return {
                    id: String(extra.id),
                    name: currentExtra?.name || extra.name,
                    price: Number(
                        currentExtra?.price ?? extra.price ?? 0
                    )
                };
            });

            setSelectedExtras(initialExtras);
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

    if (!visible || !item) return null;

    const handleClose = () => {
        if (onClose) {
            onClose();
        } else {
            setInternalOpen(false);
        }
    };

    const toggleExtra = (extra) => {
        setSelectedExtras((current) => {
            const extraId = String(extra.id);

            const exists = current.some(
                (selected) => String(selected.id) === extraId
            );

            if (exists) {
                return current.filter(
                    (selected) => String(selected.id) !== extraId
                );
            }

            return [
                ...current,
                {
                    id: extraId,
                    name: extra.name,
                    price: Number(extra.price || 0)
                }
            ];
        });
    };

    const handleAddToOrder = () => {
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
                        {availableExtras.length > 0 ? (
                            availableExtras.map((extra) => {
                                const extraId = String(extra.id);

                                const isSelected = selectedExtras.some(
                                    (selected) =>
                                        String(selected.id) === extraId
                                );

                                return (
                                    <label
                                        className={`extras-modal-option ${
                                            isSelected ? "selected" : ""
                                        }`}
                                        key={extraId}
                                    >
                                        <div className="extras-modal-option-info">
                                            <input
                                                type="checkbox"
                                                checked={isSelected}
                                                onChange={() =>
                                                    toggleExtra(extra)
                                                }
                                            />

                                            <span>{extra.name}</span>
                                        </div>

                                        <span className="extras-modal-option-price">
                                            {Number(extra.price) > 0
                                                ? `+ ${formatPrice(extra.price)}`
                                                : "Free"}
                                        </span>
                                    </label>
                                );
                            })
                        ) : (
                            <div className="extras-modal-empty">
                                No add-ons available.
                            </div>
                        )}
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