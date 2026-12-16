
import { useEffect, useState } from "react";
import InventoryBar from "../../components/InventoryBar/InventoryBar";
import "../../pages-css/Stocks.css";
import {
    Search,
    Plus,
    Package,
    Eye,
    SlidersHorizontal,
    Pencil,
    X,
    ArrowDownToLine,
    ArrowUpFromLine,
    CheckCircle2,
    AlertTriangle,
    CircleX,
    ImagePlus,
} from "lucide-react";

const API_BASE_URL =
    import.meta.env.VITE_API_URL ||
    `${window.location.protocol}//${window.location.hostname}:3000`;

const emptyForm = {
    sku: "",
    name: "",
    categoryId: "",
    quantity: "0",
    unit: "kg",
    lowStockAt: "2",
    costPerUnit: "0",
};

const getImageUrl = (imagePath) => {
    if (!imagePath) return "";

    return `${API_BASE_URL.replace(/\/+$/, "")}${imagePath}`;
};

const normalizeItem = (item) => ({
    id: String(item.id),
    sku: item.sku || "",
    name: item.name,
    categoryId: item.categoryId || "",
    category: item.categoryName || "Uncategorized",
    quantity: Number(item.currentStock),
    unit: item.unit,
    lowStockAt: Number(item.reorderLevel),
    costPerUnit: Number(item.costPerUnit || 0),
    imagePath: item.imagePath || null,
    isActive: Boolean(item.isActive),
    createdAt: item.createdAt || null,
    updatedAt: item.updatedAt || null,
});

const getItemStatus = (item) => {
    if (Number(item.quantity) <= 0) return "Out of Stock";
    if (Number(item.quantity) <= Number(item.lowStockAt)) {
        return "Low Stock";
    }

    return "In Stock";
};

const Stocks = () => {
    const [items, setItems] = useState([]);
    const [categories, setCategories] = useState([]);

    const [search, setSearch] = useState("");
    const [categoryFilter, setCategoryFilter] = useState("All Categories");
    const [statusFilter, setStatusFilter] = useState("All Status");

    const [modal, setModal] = useState("");
    const [selectedItem, setSelectedItem] = useState(null);

    const [form, setForm] = useState(emptyForm);
    const [formError, setFormError] = useState("");
    const [pageError, setPageError] = useState("");

    const [imageFile, setImageFile] = useState(null);
    const [imagePreview, setImagePreview] = useState("");

    const [isLoading, setIsLoading] = useState(true);
    const [isSaving, setIsSaving] = useState(false);

    const [adjustmentType, setAdjustmentType] = useState("Stock In");
    const [adjustmentQuantity, setAdjustmentQuantity] = useState("");
    const [adjustmentReason, setAdjustmentReason] = useState("");

    useEffect(() => {
        let isMounted = true;

        const fetchInventory = async () => {
            setIsLoading(true);
            setPageError("");

            try {
                const [categoryResponse, itemResponse] = await Promise.all([
                    fetch(`${API_BASE_URL}/api/inventory-items/categories`, {
                        credentials: "include",
                    }),
                    fetch(`${API_BASE_URL}/api/inventory-items`, {
                        credentials: "include",
                    }),
                ]);

                const [categoryData, itemData] = await Promise.all([
                    categoryResponse.json(),
                    itemResponse.json(),
                ]);

                if (!categoryResponse.ok) {
                    throw new Error(
                        categoryData.message ||
                            "Unable to load inventory categories."
                    );
                }

                if (!itemResponse.ok) {
                    throw new Error(
                        itemData.message || "Unable to load inventory items."
                    );
                }

                if (!isMounted) return;

                setCategories(categoryData.categories || []);
                setItems((itemData.items || []).map(normalizeItem));
            } catch (error) {
                if (isMounted) {
                    setPageError(
                        error.message ||
                            "Unable to connect to the inventory server."
                    );
                }
            } finally {
                if (isMounted) {
                    setIsLoading(false);
                }
            }
        };

        fetchInventory();

        return () => {
            isMounted = false;
        };
    }, []);

    useEffect(() => {
        if (!imageFile) {
            setImagePreview("");
            return undefined;
        }

        const previewUrl = URL.createObjectURL(imageFile);
        setImagePreview(previewUrl);

        return () => {
            URL.revokeObjectURL(previewUrl);
        };
    }, [imageFile]);

    const categoryNames = [
        ...new Set([
            ...categories.map((category) => category.name),
            ...items.map((item) => item.category),
        ]),
    ].sort();

    const filteredItems = items.filter((item) => {
        const searchTerm = search.toLowerCase();

        const matchesSearch =
            item.name.toLowerCase().includes(searchTerm) ||
            item.sku.toLowerCase().includes(searchTerm);

        const matchesCategory =
            categoryFilter === "All Categories" ||
            item.category === categoryFilter;

        const matchesStatus =
            statusFilter === "All Status" ||
            getItemStatus(item) === statusFilter;

        return matchesSearch && matchesCategory && matchesStatus;
    });

    const totalItems = items.length;

    const inStockCount = items.filter(
        (item) => getItemStatus(item) === "In Stock"
    ).length;

    const lowStockCount = items.filter(
        (item) => getItemStatus(item) === "Low Stock"
    ).length;

    const outOfStockCount = items.filter(
        (item) => getItemStatus(item) === "Out of Stock"
    ).length;

    const overviewStats = [
        {
            label: "Total Items",
            value: totalItems,
            icon: Package,
        },
        {
            label: "In Stock",
            value: inStockCount,
            icon: CheckCircle2,
        },
        {
            label: "Low Stock",
            value: lowStockCount,
            icon: AlertTriangle,
        },
        {
            label: "Out of Stock",
            value: outOfStockCount,
            icon: CircleX,
        },
    ];

    const getDefaultCategoryId = () => {
        const preferredCategory = categories.find(
            (category) => category.name === "Meat"
        );

        return preferredCategory?.id || categories[0]?.id || "";
    };

    const openDetails = (item) => {
        setSelectedItem(item);
        setModal("details");
    };

    const openAdjust = (item) => {
        setSelectedItem(item);
        setAdjustmentType("Stock In");
        setAdjustmentQuantity("");
        setAdjustmentReason("");
        setFormError("");
        setModal("adjust");
    };

    const openEdit = (item) => {
        setSelectedItem(item);

        setForm({
            sku: item.sku,
            name: item.name,
            categoryId: item.categoryId,
            quantity: String(item.quantity),
            unit: item.unit,
            lowStockAt: String(item.lowStockAt),
            costPerUnit: String(item.costPerUnit),
        });

        setImageFile(null);
        setFormError("");
        setModal("edit");
    };

    const openAdd = () => {
        setSelectedItem(null);

        setForm({
            ...emptyForm,
            categoryId: getDefaultCategoryId(),
        });

        setImageFile(null);
        setFormError("");
        setModal("add");
    };

    const closeModal = () => {
        if (isSaving) return;

        setModal("");
        setSelectedItem(null);
        setFormError("");
        setImageFile(null);
    };

    const handleFormChange = (field, value) => {
        setForm((current) => ({
            ...current,
            [field]: value,
        }));

        setFormError("");
    };

    const handleImageChange = (event) => {
        const file = event.target.files?.[0];

        if (!file) return;

        const allowedTypes = [
            "image/jpeg",
            "image/png",
            "image/webp",
        ];

        if (!allowedTypes.includes(file.type)) {
            setFormError("Only JPG, PNG, and WEBP images are allowed.");
            event.target.value = "";
            return;
        }

        if (file.size > 5 * 1024 * 1024) {
            setFormError("Image must not exceed 5 MB.");
            event.target.value = "";
            return;
        }

        setImageFile(file);
        setFormError("");
    };

    const handleSaveItem = async (event) => {
        event.preventDefault();
        setFormError("");

        const quantity = Number(form.quantity);
        const lowStockAt = Number(form.lowStockAt);
        const costPerUnit = Number(form.costPerUnit);

        if (!form.name.trim()) {
            setFormError("Please enter an item name.");
            return;
        }

        if (!form.unit.trim()) {
            setFormError("Please enter a measurement unit.");
            return;
        }

        if (
            !Number.isFinite(quantity) ||
            quantity < 0 ||
            !Number.isFinite(lowStockAt) ||
            lowStockAt < 0 ||
            !Number.isFinite(costPerUnit) ||
            costPerUnit < 0
        ) {
            setFormError("Please enter valid inventory values.");
            return;
        }

        if (modal === "edit" && (!selectedItem || !selectedItem.id)) {
            setFormError("No inventory item selected.");
            return;
        }

        const formData = new FormData();

        formData.append("sku", form.sku.trim());
        formData.append("name", form.name.trim());
        formData.append("categoryId", form.categoryId || "");
        formData.append("unit", form.unit.trim());

        formData.append(
            "openingStock",
            modal === "add" ? String(quantity) : "0"
        );

        formData.append("reorderLevel", String(lowStockAt));
        formData.append("costPerUnit", String(costPerUnit));

        if (imageFile) {
            formData.append("image", imageFile);
        }

        setIsSaving(true);

        try {
            const isAdding = modal === "add";

            const response = await fetch(
                isAdding
                    ? `${API_BASE_URL}/api/inventory-items`
                    : `${API_BASE_URL}/api/inventory-items/${selectedItem.id}`,
                {
                    method: isAdding ? "POST" : "PUT",
                    credentials: "include",
                    body: formData,
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data.message || "Unable to save inventory item."
                );
            }

            const savedItem = normalizeItem(data.item);

            if (isAdding) {
                setItems((current) => [...current, savedItem]);
            } else {
                setItems((current) =>
                    current.map((item) =>
                        item.id === savedItem.id ? savedItem : item
                    )
                );
            }

            setModal("");
            setSelectedItem(null);
            setFormError("");
            setImageFile(null);
        } catch (error) {
            setFormError(
                error.message || "Unable to save inventory item."
            );
        } finally {
            setIsSaving(false);
        }
    };

    const handleAdjustment = async (event) => {
        event.preventDefault();
        setFormError("");

        const amount = Number(adjustmentQuantity);

        if (!Number.isFinite(amount) || amount <= 0) {
            setFormError("Enter a quantity greater than zero.");
            return;
        }

        if (!selectedItem) {
            setFormError("No inventory item selected.");
            return;
        }

        setIsSaving(true);

        try {
            const response = await fetch(
                `${API_BASE_URL}/api/inventory-items/${selectedItem.id}/adjustments`,
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                    },
                    credentials: "include",
                    body: JSON.stringify({
                        type:
                            adjustmentType === "Stock In"
                                ? "stock_in"
                                : "stock_out",
                        quantity: amount,
                        reason: adjustmentReason.trim(),
                    }),
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data.message || "Unable to adjust inventory stock."
                );
            }

            if (data.item) {
                const updatedItem = normalizeItem(data.item);

                setItems((current) =>
                    current.map((item) =>
                        item.id === updatedItem.id ? updatedItem : item
                    )
                );
            }

            setModal("");
            setSelectedItem(null);
            setFormError("");
        } catch (error) {
            setFormError(
                error.message || "Unable to adjust stock."
            );
        } finally {
            setIsSaving(false);
        }
    };

    const activeImage =
        imagePreview ||
        (selectedItem?.imagePath
            ? getImageUrl(selectedItem.imagePath)
            : "");

    return (
        <div className="inventory-layout stocks-layout">
            <InventoryBar activePage="Items" />

            <main className="inventory-page stocks-page">
                <header className="stocks-header">
                    <div>
                        <span className="stocks-eyebrow">
                            INVENTORY MANAGEMENT
                        </span>

                        <h1>Items</h1>

                        <p>
                            Manage your inventory items and monitor stock levels.
                        </p>
                    </div>

                    <button
                        type="button"
                        className="stocks-add-button"
                        onClick={openAdd}
                    >
                        <Plus size={17} />
                        Add Item
                    </button>
                </header>

                {pageError && (
                    <div className="stocks-page-error" role="alert">
                        {pageError}
                    </div>
                )}

                <section className="stocks-overview">
                    {overviewStats.map((stat) => {
                        const Icon = stat.icon;

                        return (
                            <article
                                className="stocks-overview-card"
                                key={stat.label}
                            >
                                <div className="stocks-overview-icon">
                                    <Icon size={19} strokeWidth={1.8} />
                                </div>

                                <div className="stocks-overview-content">
                                    <span>{stat.label}</span>
                                    <h2>{isLoading ? "—" : stat.value}</h2>
                                </div>
                            </article>
                        );
                    })}
                </section>

                <section className="stocks-section">
                    <div className="stocks-section-header">
                        <div>
                            <h2>Inventory Items</h2>
                            <p>
                                View, update, and monitor your recorded inventory.
                            </p>
                        </div>

                        <span className="stocks-result-count">
                            {filteredItems.length} of {totalItems} items
                        </span>
                    </div>

                    <div className="stocks-filters">
                        <div className="stocks-search">
                            <Search size={17} />

                            <input
                                type="text"
                                placeholder="Search items..."
                                value={search}
                                onChange={(event) => setSearch(event.target.value)}
                            />

                            {search && (
                                <button
                                    type="button"
                                    aria-label="Clear search"
                                    onClick={() => setSearch("")}
                                >
                                    <X size={15} />
                                </button>
                            )}
                        </div>

                        <div className="stocks-filter-select">
                            <SlidersHorizontal size={15} />

                            <select
                                value={categoryFilter}
                                onChange={(event) =>
                                    setCategoryFilter(event.target.value)
                                }
                                aria-label="Filter by category"
                            >
                                <option>All Categories</option>

                                {categoryNames.map((category) => (
                                    <option key={category} value={category}>
                                        {category}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div className="stocks-filter-select">
                            <select
                                value={statusFilter}
                                onChange={(event) =>
                                    setStatusFilter(event.target.value)
                                }
                                aria-label="Filter by stock status"
                            >
                                <option>All Status</option>
                                <option>In Stock</option>
                                <option>Low Stock</option>
                                <option>Out of Stock</option>
                            </select>
                        </div>

                        {(search ||
                            categoryFilter !== "All Categories" ||
                            statusFilter !== "All Status") && (
                            <button
                                type="button"
                                className="stocks-clear-filter"
                                onClick={() => {
                                    setSearch("");
                                    setCategoryFilter("All Categories");
                                    setStatusFilter("All Status");
                                }}
                            >
                                Clear filters
                            </button>
                        )}
                    </div>

                    <div className="stocks-table-wrap">
                        <table className="stocks-table">
                            <thead>
                                <tr>
                                    <th>Item</th>
                                    <th>Category</th>
                                    <th>In Stock</th>
                                    <th>Status</th>
                                    <th>Actions</th>
                                </tr>
                            </thead>

                            <tbody>
                                {isLoading ? (
                                    <tr className="stocks-empty-row">
                                        <td colSpan="5">
                                            <div className="stocks-empty">
                                                <div>
                                                    <Package size={23} />
                                                </div>
                                                <strong>Loading inventory...</strong>
                                                <span>
                                                    Retrieving your saved inventory records.
                                                </span>
                                            </div>
                                        </td>
                                    </tr>
                                ) : filteredItems.length > 0 ? (
                                    filteredItems.map((item) => {
                                        const status = getItemStatus(item);

                                        return (
                                            <tr key={item.id}>
                                                <td data-label="Item">
                                                    <div className="stocks-table-item">
                                                        {item.imagePath ? (
                                                            <img
                                                                src={getImageUrl(item.imagePath)}
                                                                alt={item.name}
                                                                className="stocks-table-item-icon"
                                                            />
                                                        ) : (
                                                            <div className="stocks-table-item-icon">
                                                                <Package size={18} />
                                                            </div>
                                                        )}

                                                        <strong>{item.name}</strong>
                                                    </div>
                                                </td>

                                                <td data-label="Category">
                                                    <span className="stocks-table-category">
                                                        {item.category}
                                                    </span>
                                                </td>

                                                <td data-label="In Stock">
                                                    <strong className="stocks-table-quantity">
                                                        {item.quantity} {item.unit}
                                                    </strong>
                                                </td>

                                                <td data-label="Status">
                                                    <span
                                                        className={`stocks-status ${
                                                            status === "In Stock"
                                                                ? "stocks-status-in-stock"
                                                                : status === "Low Stock"
                                                                ? "stocks-status-low-stock"
                                                                : "stocks-status-out-stock"
                                                        }`}
                                                    >
                                                        <span />
                                                        {status}
                                                    </span>
                                                </td>

                                                <td data-label="Actions">
                                                    <div className="stocks-item-actions">
                                                        <button
                                                            type="button"
                                                            className="stocks-item-action"
                                                            onClick={() => openDetails(item)}
                                                            aria-label={`View ${item.name} details`}
                                                            title="Details"
                                                        >
                                                            <Eye size={16} />
                                                            <span>Details</span>
                                                        </button>

                                                        <button
                                                            type="button"
                                                            className="stocks-item-action"
                                                            onClick={() => openAdjust(item)}
                                                            aria-label={`Adjust ${item.name} stock`}
                                                            title="Adjust stock"
                                                        >
                                                            <SlidersHorizontal size={15} />
                                                            <span>Adjust</span>
                                                        </button>

                                                        <button
                                                            type="button"
                                                            className="stocks-item-action"
                                                            onClick={() => openEdit(item)}
                                                            aria-label={`Edit ${item.name}`}
                                                            title="Edit item"
                                                        >
                                                            <Pencil size={15} />
                                                            <span>Edit</span>
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })
                                ) : (
                                    <tr className="stocks-empty-row">
                                        <td colSpan="5">
                                            <div className="stocks-empty">
                                                <div>
                                                    <Package size={23} />
                                                </div>

                                                <strong>
                                                    {items.length === 0
                                                        ? "No inventory items yet"
                                                        : "No items found"}
                                                </strong>

                                                <span>
                                                    {items.length === 0
                                                        ? "Add your first inventory item to get started."
                                                        : "Try changing your search or filter selection."}
                                                </span>
                                            </div>
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </section>
            </main>

            {modal && (
                <div
                    className="stocks-modal-overlay"
                    onClick={closeModal}
                >
                    <section
                        className="stocks-modal"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="stocks-modal-title"
                        onClick={(event) => event.stopPropagation()}
                    >
                        <div className="stocks-modal-header">
                            <div>
                                <span>INVENTORY ITEM</span>

                                <h2 id="stocks-modal-title">
                                    {modal === "details"
                                        ? "Item Details"
                                        : modal === "adjust"
                                        ? "Adjust Stock"
                                        : modal === "edit"
                                        ? "Edit Item"
                                        : "Add New Item"}
                                </h2>
                            </div>

                            <button
                                type="button"
                                className="stocks-modal-close"
                                onClick={closeModal}
                                aria-label="Close modal"
                                disabled={isSaving}
                            >
                                <X size={19} />
                            </button>
                        </div>

                        {modal === "details" && selectedItem && (
                            <div className="stocks-details">
                                <div className="stocks-details-top">
                                    {selectedItem.imagePath ? (
                                        <img
                                            src={getImageUrl(selectedItem.imagePath)}
                                            alt={selectedItem.name}
                                            className="stocks-details-icon"
                                        />
                                    ) : (
                                        <div className="stocks-details-icon">
                                            <Package size={25} />
                                        </div>
                                    )}

                                    <div>
                                        <h3>{selectedItem.name}</h3>
                                        <span>{selectedItem.category}</span>
                                    </div>
                                </div>

                                <div className="stocks-details-grid">
                                    <div className="stocks-detail-stock">
                                        <span>Current Stock</span>
                                        <strong>
                                            {selectedItem.quantity} {selectedItem.unit}
                                        </strong>
                                    </div>

                                    <div className="stocks-detail-status">
                                        <span>Stock Status</span>
                                        <strong>{getItemStatus(selectedItem)}</strong>
                                    </div>

                                    <div>
                                        <span>Category</span>
                                        <strong>{selectedItem.category}</strong>
                                    </div>

                                    <div>
                                        <span>Low Stock Threshold</span>
                                        <strong>
                                            {selectedItem.lowStockAt} {selectedItem.unit}
                                        </strong>
                                    </div>

                                    <div>
                                        <span>Cost per Unit</span>
                                        <strong>
                                            ₱{selectedItem.costPerUnit.toFixed(2)}
                                        </strong>
                                    </div>
                                </div>

                                <div className="stocks-details-actions">
                                    <button
                                        type="button"
                                        className="stocks-details-adjust"
                                        onClick={() => openAdjust(selectedItem)}
                                    >
                                        <SlidersHorizontal size={16} />
                                        Adjust Stock
                                    </button>

                                    <button
                                        type="button"
                                        className="stocks-modal-primary"
                                        onClick={closeModal}
                                    >
                                        Done
                                    </button>
                                </div>
                            </div>
                        )}

                        {modal === "adjust" && selectedItem && (
                            <form
                                className="stocks-form"
                                onSubmit={handleAdjustment}
                            >
                                <div className="stocks-adjust-item">
                                    {selectedItem.imagePath ? (
                                        <img
                                            src={getImageUrl(selectedItem.imagePath)}
                                            alt={selectedItem.name}
                                            className="stocks-table-item-icon"
                                        />
                                    ) : (
                                        <div className="stocks-table-item-icon">
                                            <Package size={18} />
                                        </div>
                                    )}

                                    <div>
                                        <strong>{selectedItem.name}</strong>
                                        <span>
                                            Current stock: {selectedItem.quantity}{" "}
                                            {selectedItem.unit}
                                        </span>
                                    </div>
                                </div>

                                <label className="stocks-field-label">
                                    Adjustment Type
                                </label>

                                <div className="stocks-adjust-type">
                                    <button
                                        type="button"
                                        className={
                                            adjustmentType === "Stock In"
                                                ? "selected"
                                                : ""
                                        }
                                        onClick={() => {
                                            setAdjustmentType("Stock In");
                                            setFormError("");
                                        }}
                                    >
                                        <ArrowDownToLine size={16} />
                                        Stock In
                                    </button>

                                    <button
                                        type="button"
                                        className={
                                            adjustmentType === "Stock Out"
                                                ? "selected"
                                                : ""
                                        }
                                        onClick={() => {
                                            setAdjustmentType("Stock Out");
                                            setFormError("");
                                        }}
                                    >
                                        <ArrowUpFromLine size={16} />
                                        Stock Out
                                    </button>
                                </div>

                                <label className="stocks-field-label">
                                    Quantity ({selectedItem.unit})
                                </label>

                                <input
                                    className="stocks-input"
                                    type="number"
                                    min="0.001"
                                    step="0.001"
                                    placeholder="Enter quantity"
                                    value={adjustmentQuantity}
                                    onChange={(event) => {
                                        setAdjustmentQuantity(event.target.value);
                                        setFormError("");
                                    }}
                                    required
                                />

                                <label className="stocks-field-label">
                                    Reason <span>Optional</span>
                                </label>

                                <input
                                    className="stocks-input"
                                    type="text"
                                    placeholder="Enter adjustment reason"
                                    value={adjustmentReason}
                                    onChange={(event) =>
                                        setAdjustmentReason(event.target.value)
                                    }
                                />

                                {formError && (
                                    <p className="stocks-form-error" role="alert">
                                        {formError}
                                    </p>
                                )}

                                <div className="stocks-modal-actions">
                                    <button
                                        type="button"
                                        className="stocks-modal-cancel"
                                        onClick={closeModal}
                                        disabled={isSaving}
                                    >
                                        Cancel
                                    </button>

                                    <button
                                        type="submit"
                                        className="stocks-modal-primary"
                                        disabled={isSaving}
                                    >
                                        {isSaving
                                            ? "Saving..."
                                            : "Confirm Adjustment"}
                                    </button>
                                </div>
                            </form>
                        )}

                        {(modal === "add" || modal === "edit") && (
                            <form
                                className="stocks-form"
                                onSubmit={handleSaveItem}
                            >
                                <label className="stocks-field-label">
                                    Item Image <span>Optional · Maximum 5 MB</span>
                                </label>

                                <div className="stocks-image-upload">
                                    <div className="stocks-details-top">
                                        {activeImage ? (
                                            <img
                                                src={activeImage}
                                                alt="Inventory item preview"
                                                className="stocks-details-icon"
                                            />
                                        ) : (
                                            <div className="stocks-details-icon">
                                                <ImagePlus size={23} />
                                            </div>
                                        )}

                                        <div>
                                            <h3>
                                                {imageFile
                                                    ? imageFile.name
                                                    : selectedItem?.imagePath
                                                    ? "Current item image"
                                                    : "No image selected"}
                                            </h3>

                                            <span>JPG, PNG, or WEBP</span>
                                        </div>
                                    </div>
                                </div>

                                <input
                                    className="stocks-input stocks-file-input"
                                    type="file"
                                    accept="image/jpeg,image/png,image/webp"
                                    onChange={handleImageChange}
                                />

                                <label className="stocks-field-label">
                                    Item Name
                                </label>

                                <input
                                    className="stocks-input"
                                    type="text"
                                    placeholder="Enter item name"
                                    value={form.name}
                                    maxLength={150}
                                    onChange={(event) =>
                                        handleFormChange("name", event.target.value)
                                    }
                                    required
                                />

                                <label className="stocks-field-label">
                                    Category
                                </label>

                                <select
                                    className="stocks-input"
                                    value={form.categoryId}
                                    onChange={(event) =>
                                        handleFormChange("categoryId", event.target.value)
                                    }
                                >
                                    <option value="">Uncategorized</option>

                                    {categories.map((category) => (
                                        <option key={category.id} value={category.id}>
                                            {category.name}
                                        </option>
                                    ))}
                                </select>

                                <div className="stocks-form-row">
                                    <div>
                                        <label className="stocks-field-label">
                                            {modal === "add"
                                                ? "Opening Stock"
                                                : "Current Stock"}
                                        </label>

                                        <input
                                            className="stocks-input"
                                            type="number"
                                            min="0"
                                            step="0.001"
                                            value={form.quantity}
                                            onChange={(event) =>
                                                handleFormChange(
                                                    "quantity",
                                                    event.target.value
                                                )
                                            }
                                            disabled={modal === "edit"}
                                            readOnly={modal === "edit"}
                                        />

                                        {modal === "edit" && (
                                            <span className="stocks-field-hint">
                                                Use Adjust Stock to change this quantity.
                                            </span>
                                        )}
                                    </div>

                                    <div>
                                        <label className="stocks-field-label">
                                            Unit
                                        </label>

                                        <input
                                            className="stocks-input"
                                            type="text"
                                            placeholder="kg, pcs, L"
                                            maxLength={30}
                                            value={form.unit}
                                            onChange={(event) =>
                                                handleFormChange(
                                                    "unit",
                                                    event.target.value
                                                )
                                            }
                                            required
                                        />
                                    </div>
                                </div>

                                <div className="stocks-form-row">
                                    <div>
                                        <label className="stocks-field-label">
                                            Cost per Unit (₱)
                                        </label>

                                        <input
                                            className="stocks-input"
                                            type="number"
                                            min="0"
                                            step="0.01"
                                            value={form.costPerUnit}
                                            onChange={(event) =>
                                                handleFormChange(
                                                    "costPerUnit",
                                                    event.target.value
                                                )
                                            }
                                        />
                                    </div>

                                    <div>
                                        <label className="stocks-field-label">
                                            Low Stock Threshold
                                        </label>

                                        <input
                                            className="stocks-input"
                                            type="number"
                                            min="0"
                                            step="0.001"
                                            value={form.lowStockAt}
                                            onChange={(event) =>
                                                handleFormChange(
                                                    "lowStockAt",
                                                    event.target.value
                                                )
                                            }
                                        />
                                    </div>
                                </div>

                                {formError && (
                                    <p className="stocks-form-error" role="alert">
                                        {formError}
                                    </p>
                                )}

                                <div className="stocks-modal-actions">
                                    <button
                                        type="button"
                                        className="stocks-modal-cancel"
                                        onClick={closeModal}
                                        disabled={isSaving}
                                    >
                                        Cancel
                                    </button>

                                    <button
                                        type="submit"
                                        className="stocks-modal-primary"
                                        disabled={isSaving}
                                    >
                                        {isSaving
                                            ? "Saving..."
                                            : modal === "add"
                                            ? "Add Item"
                                            : "Save Changes"}
                                    </button>
                                </div>
                            </form>
                        )}
                    </section>
                </div>
            )}
        </div>
    );
};

export default Stocks;
