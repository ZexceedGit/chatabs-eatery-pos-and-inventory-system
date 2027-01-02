
import { useCallback, useEffect, useMemo, useState } from "react";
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
    RefreshCw,
    ChevronLeft,
    ChevronRight,
    Trash2
} from "lucide-react";

const API_BASE_URL =
    import.meta.env.VITE_API_URL ||
    `${window.location.protocol}//${window.location.hostname}:3000`;

const ITEMS_PER_PAGE = 8;

const emptyForm = {
    sku: "",
    name: "",
    categoryId: "",
    quantity: "0",
    unit: "kg",
    lowStockAt: "2",
    costPerUnit: "0"
};

const formatDisplayName = (value) =>
    String(value ?? "")
        .toLocaleLowerCase("en-PH")
        .replace(
            /(^|[\s\-\/'&(.])([\p{L}\p{N}])/gu,
            (_, prefix, character) =>
                `${prefix}${character.toLocaleUpperCase("en-PH")}`
        );

const getImageUrl = (imagePath) => {
    if (!imagePath) return "";

    return `${API_BASE_URL.replace(/\/+$/, "")}${imagePath}`;
};

const normalizeItem = (item) => ({
    id: String(item.id),
    sku: item.sku || "",
    name: item.name || "",
    categoryId: item.categoryId || "",
    category: item.categoryName || "Uncategorized",
    quantity: Number(item.currentStock ?? 0),
    unit: item.unit || "pcs",
    lowStockAt: Number(item.reorderLevel ?? 0),
    costPerUnit: Number(item.costPerUnit || 0),
    imagePath: item.imagePath || null,
    createdAt: item.createdAt || null,
    updatedAt: item.updatedAt || null
});

const getItemStatus = (item) => {
    if (Number(item.quantity) <= 0) return "Out of Stock";

    if (Number(item.quantity) <= Number(item.lowStockAt)) {
        return "Low Stock";
    }

    return "In Stock";
};

const getStatusClass = (status) => {
    if (status === "In Stock") return "in-stock";
    if (status === "Low Stock") return "low-stock";
    return "out-stock";
};

const getPaginationItems = (currentPage, totalPages) => {
    const items = [];
    const start = Math.max(1, currentPage - 1);
    const end = Math.min(totalPages, currentPage + 1);

    if (start > 1) {
        items.push(1);

        if (start > 2) {
            items.push("left-ellipsis");
        }
    }

    for (let page = start; page <= end; page++) {
        items.push(page);
    }

    if (end < totalPages) {
        if (end < totalPages - 1) {
            items.push("right-ellipsis");
        }

        items.push(totalPages);
    }

    return items;
};

const formatCurrency = (value) =>
    Number(value || 0).toLocaleString("en-PH", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });

const Stocks = () => {
    const [items, setItems] = useState([]);
    const [categories, setCategories] = useState([]);

    const [search, setSearch] = useState("");
    const [categoryFilter, setCategoryFilter] = useState("All Categories");
    const [statusFilter, setStatusFilter] = useState("All Status");
    const [currentPage, setCurrentPage] = useState(1);

    const [modal, setModal] = useState("");
    const [selectedItem, setSelectedItem] = useState(null);

    const [form, setForm] = useState(emptyForm);
    const [formError, setFormError] = useState("");
    const [pageError, setPageError] = useState("");
    const [pageNotice, setPageNotice] = useState("");
    const [pageNoticeType, setPageNoticeType] = useState("success");
    const [actionError, setActionError] = useState("");

    const [imageFile, setImageFile] = useState(null);
    const [imagePreview, setImagePreview] = useState("");

    const [isLoading, setIsLoading] = useState(true);
    const [isRefreshing, setIsRefreshing] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const [isProcessingAction, setIsProcessingAction] = useState(false);
    const [isCategoryCreatorOpen, setIsCategoryCreatorOpen] = useState(false);
    const [newCategoryName, setNewCategoryName] = useState("");
    const [isSavingCategory, setIsSavingCategory] = useState(false);

    const [adjustmentType, setAdjustmentType] = useState("Stock In");
    const [adjustmentQuantity, setAdjustmentQuantity] = useState("");
    const [adjustmentReason, setAdjustmentReason] = useState("");

    const showOperationFeedback = (type, message) => {
        setPageNoticeType(type);
        setPageNotice(message);
    };

    const loadInventory = useCallback(async (manual = false) => {
        if (manual) {
            setIsRefreshing(true);
        } else {
            setIsLoading(true);
        }

        setPageError("");

        try {
            const [categoryResponse, itemResponse] = await Promise.all([
                fetch(`${API_BASE_URL}/api/inventory-items/categories`, {
                    credentials: "include"
                }),
                fetch(`${API_BASE_URL}/api/inventory-items`, {
                    credentials: "include"
                })
            ]);

            const [categoryData, itemData] = await Promise.all([
                categoryResponse.json().catch(() => ({})),
                itemResponse.json().catch(() => ({}))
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

            setCategories(categoryData.categories || []);
            setItems((itemData.items || []).map(normalizeItem));
        } catch (error) {
            setPageError(
                error.message ||
                "Unable to connect to the inventory server."
            );
        } finally {
            setIsLoading(false);
            setIsRefreshing(false);
        }
    }, []);

    useEffect(() => {
        loadInventory();
    }, [loadInventory]);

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

    const categoryNames = useMemo(() => {
        return [
            ...new Set([
                ...categories.map((category) => category.name),
                ...items.map((item) => item.category)
            ])
        ].sort((a, b) => a.localeCompare(b));
    }, [categories, items]);

    const filteredItems = useMemo(() => {
        const searchTerm = search.trim().toLowerCase();

        return items.filter((item) => {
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
    }, [items, search, categoryFilter, statusFilter]);

    const totalPages = Math.max(
        1,
        Math.ceil(filteredItems.length / ITEMS_PER_PAGE)
    );

    const displayedPage = Math.min(currentPage, totalPages);

    const paginatedItems = filteredItems.slice(
        (displayedPage - 1) * ITEMS_PER_PAGE,
        displayedPage * ITEMS_PER_PAGE
    );

    const paginationItems = getPaginationItems(
        displayedPage,
        totalPages
    );

    const firstDisplayedItem = filteredItems.length > 0
        ? (displayedPage - 1) * ITEMS_PER_PAGE + 1
        : 0;

    const lastDisplayedItem = Math.min(
        displayedPage * ITEMS_PER_PAGE,
        filteredItems.length
    );

    useEffect(() => {
        if (currentPage > totalPages) {
            setCurrentPage(totalPages);
        }
    }, [currentPage, totalPages]);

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

    const getPercentage = (count) => {
        if (totalItems === 0) return "0.0%";

        return `${((count / totalItems) * 100).toFixed(1)}%`;
    };

    const overviewStats = [
        {
            label: "Total Items",
            value: totalItems,
            description: "items registered",
            badge: getPercentage(totalItems),
            badgeClass: "total",
            icon: Package,
            highlight: true
        },
        {
            label: "In Stock",
            value: inStockCount,
            description: "above reorder level",
            badge: getPercentage(inStockCount),
            badgeClass: "positive",
            icon: CheckCircle2
        },
        {
            label: "Low Stock",
            value: lowStockCount,
            description: "approaching reorder level",
            badge: getPercentage(lowStockCount),
            badgeClass: "warning",
            icon: AlertTriangle
        },
        {
            label: "Out of Stock",
            value: outOfStockCount,
            description: "require restocking",
            badge: getPercentage(outOfStockCount),
            badgeClass: "danger",
            icon: CircleX
        }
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
            costPerUnit: String(item.costPerUnit)
        });

        setImageFile(null);
        setFormError("");
        setIsCategoryCreatorOpen(false);
        setNewCategoryName("");
        setModal("edit");
    };

    const openAdd = () => {
        setSelectedItem(null);

        setForm({
            ...emptyForm,
            categoryId: getDefaultCategoryId()
        });

        setImageFile(null);
        setFormError("");
        setIsCategoryCreatorOpen(false);
        setNewCategoryName("");
        setModal("add");
    };


    const openDeleteModal = (item) => {
        setSelectedItem(item);
        setActionError("");
        setModal("delete");
    };

    const closeModal = () => {
        if (isSaving || isProcessingAction || isSavingCategory) return;

        setModal("");
        setSelectedItem(null);
        setFormError("");
        setActionError("");
        setImageFile(null);
        setIsCategoryCreatorOpen(false);
        setNewCategoryName("");
    };


    const handleDeleteItem = async () => {
        if (!selectedItem || isProcessingAction) return;

        setIsProcessingAction(true);
        setActionError("");
        setPageError("");

        try {
            const response = await fetch(
                `${API_BASE_URL}/api/inventory-items/${selectedItem.id}`,
                { method: "DELETE", credentials: "include" }
            );

            const data = await response.json().catch(() => ({}));

            if (!response.ok || data.success === false) {
                throw new Error(data.message || "Unable to permanently delete this item.");
            }

            const deletedName = selectedItem.name;
            setItems((current) => current.filter((item) => item.id !== selectedItem.id));
            showOperationFeedback("success", `${formatDisplayName(deletedName)} was permanently deleted.`);
            setModal("");
            setSelectedItem(null);
        } catch (error) {
            const message = error.message || "Unable to permanently delete this item.";
            setActionError(message);
            showOperationFeedback("error", message);
        } finally {
            setIsProcessingAction(false);
        }
    };

    const handleFormChange = (field, value) => {
        setForm((current) => ({
            ...current,
            [field]: value
        }));

        setFormError("");
    };

    const handleCreateCategory = async () => {
        const name = newCategoryName.trim();

        if (!name) {
            setFormError("Enter a category name first.");
            return;
        }

        const existingCategory = categories.find(
            (category) => category.name.trim().toLowerCase() === name.toLowerCase()
        );

        if (existingCategory) {
            setForm((current) => ({
                ...current,
                categoryId: String(existingCategory.id)
            }));
            setNewCategoryName("");
            setIsCategoryCreatorOpen(false);
            setFormError(`The category already exists. ${formatDisplayName(existingCategory.name)} has been selected.`);
            return;
        }

        setIsSavingCategory(true);
        setFormError("");

        try {
            const response = await fetch(
                `${API_BASE_URL}/api/inventory-items/categories`,
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    credentials: "include",
                    body: JSON.stringify({ name })
                }
            );

            const data = await response.json().catch(() => ({}));

            if (!response.ok || data.success === false) {
                throw new Error(data.message || "Unable to create inventory category.");
            }

            if (!data.category?.id || !data.category?.name) {
                throw new Error("The server returned an invalid category.");
            }

            const savedCategory = {
                id: String(data.category.id),
                name: String(data.category.name)
            };

            setCategories((current) => {
                const alreadyAdded = current.some(
                    (category) => String(category.id) === savedCategory.id
                );

                if (alreadyAdded) return current;

                return [...current, savedCategory].sort((a, b) =>
                    a.name.localeCompare(b.name)
                );
            });

            setForm((current) => ({
                ...current,
                categoryId: savedCategory.id
            }));

            setNewCategoryName("");
            setIsCategoryCreatorOpen(false);
        } catch (error) {
            setFormError(
                error.message || "Unable to create inventory category."
            );
        } finally {
            setIsSavingCategory(false);
        }
    };

    const handleImageChange = (event) => {
        const file = event.target.files?.[0];

        if (!file) return;

        const allowedTypes = [
            "image/jpeg",
            "image/png",
            "image/webp"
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
                    body: formData
                }
            );

            const data = await response.json().catch(() => ({}));

            if (!response.ok || data.success === false) {
                throw new Error(
                    data.message || "Unable to save inventory item."
                );
            }

            const savedItem = normalizeItem(data.item);

            if (isAdding) {
                setItems((current) => [...current, savedItem]);
                setCurrentPage(Math.ceil((items.length + 1) / ITEMS_PER_PAGE));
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
            showOperationFeedback(
                "success",
                isAdding
                    ? `${formatDisplayName(savedItem.name)} was added to inventory.`
                    : `${formatDisplayName(savedItem.name)} was updated successfully.`
            );
        } catch (error) {
            const message = error.message || "Unable to save inventory item.";
            setFormError(message);
            showOperationFeedback("error", message);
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
                        "Content-Type": "application/json"
                    },
                    credentials: "include",
                    body: JSON.stringify({
                        type:
                            adjustmentType === "Stock In"
                                ? "stock_in"
                                : "stock_out",
                        quantity: amount,
                        reason: adjustmentReason.trim()
                    })
                }
            );

            const data = await response.json().catch(() => ({}));

            if (!response.ok || data.success === false) {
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

            const adjustedItemName = selectedItem.name;
            setModal("");
            setSelectedItem(null);
            setFormError("");
            showOperationFeedback(
                "success",
                `Stock for ${formatDisplayName(adjustedItemName)} was adjusted successfully.`
            );
        } catch (error) {
            const message = error.message || "Unable to adjust stock.";
            setFormError(message);
            showOperationFeedback("error", message);
        } finally {
            setIsSaving(false);
        }
    };

    const clearFilters = () => {
        setSearch("");
        setCategoryFilter("All Categories");
        setStatusFilter("All Status");
        setCurrentPage(1);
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
                <div className="stocks-container">
                    <header className="stocks-header">
                        <div className="stocks-header-copy">
                            <span className="stocks-eyebrow">
                                INVENTORY MANAGEMENT
                            </span>

                            <h1>Items</h1>

                            <p>
                                Manage your inventory and keep track of stock levels.
                            </p>
                        </div>

                        <div className="stocks-header-actions">
                            <button
                                type="button"
                                className="stocks-refresh-button"
                                onClick={() => loadInventory(true)}
                                disabled={isRefreshing || isLoading}
                            >
                                <RefreshCw
                                    size={15}
                                    className={isRefreshing ? "refreshing" : ""}
                                />
                                Refresh
                            </button>

                            <button
                                type="button"
                                className="stocks-add-button"
                                onClick={openAdd}
                            >
                                <Plus size={17} />
                                Add Item
                            </button>
                        </div>
                    </header>

                    {pageNotice && (
                        <div
                            className={`stocks-page-notice ${pageNoticeType === "error" ? "is-error" : "is-success"}`}
                            role={pageNoticeType === "error" ? "alert" : "status"}
                            aria-live={pageNoticeType === "error" ? "assertive" : "polite"}
                        >
                            {pageNoticeType === "error" ? (
                                <AlertTriangle size={17} />
                            ) : (
                                <CheckCircle2 size={17} />
                            )}
                            <span>{pageNotice}</span>
                            <button
                                type="button"
                                onClick={() => setPageNotice("")}
                                aria-label="Dismiss message"
                            >
                                <X size={15} />
                            </button>
                        </div>
                    )}

                    {pageError && (
                        <div className="stocks-page-error" role="alert">
                            <AlertTriangle size={17} />
                            <span>{pageError}</span>

                            <button
                                type="button"
                                onClick={() => loadInventory(true)}
                                disabled={isRefreshing}
                            >
                                Retry
                            </button>
                        </div>
                    )}

                    <section className="stocks-overview">
                        {overviewStats.map((stat) => {
                            const Icon = stat.icon;

                            return (
                                <article
                                    className={`stocks-overview-card ${
                                        stat.highlight ? "stocks-overview-highlight" : ""
                                    }`}
                                    key={stat.label}
                                >
                                    <div className="stocks-overview-top">
                                        <div className="stocks-overview-icon">
                                            <Icon size={19} strokeWidth={1.9} />
                                        </div>

                                        <span
                                            className={`stocks-overview-badge ${stat.badgeClass}`}
                                        >
                                            {isLoading ? "—" : stat.badge}
                                        </span>
                                    </div>

                                    <div className="stocks-overview-content">
                                        <span className="stocks-overview-label">
                                            {stat.label}
                                        </span>

                                        <div className="stocks-overview-value-row">
                                            <h2>
                                                {isLoading
                                                    ? "—"
                                                    : stat.value.toLocaleString("en-PH")}
                                            </h2>

                                            <span>{stat.description}</span>
                                        </div>
                                    </div>
                                </article>
                            );
                        })}
                    </section>

                    <section className="stocks-section">
                        <div className="stocks-toolbar">
                            <label className="stocks-search">
                                <Search size={17} />

                                <input
                                    type="text"
                                    placeholder="Search item name or SKU..."
                                    value={search}
                                    onChange={(event) => {
                                        setSearch(event.target.value);
                                        setCurrentPage(1);
                                    }}
                                />

                                {search && (
                                    <button
                                        type="button"
                                        aria-label="Clear search"
                                        onClick={() => {
                                            setSearch("");
                                            setCurrentPage(1);
                                        }}
                                    >
                                        <X size={15} />
                                    </button>
                                )}
                            </label>

                            <label className="stocks-filter-select">
                                <SlidersHorizontal size={15} />

                                <select
                                    value={categoryFilter}
                                    onChange={(event) => {
                                        setCategoryFilter(event.target.value);
                                        setCurrentPage(1);
                                    }}
                                    aria-label="Filter by category"
                                >
                                    <option>All Categories</option>

                                    {categoryNames.map((category) => (
                                        <option key={category} value={category}>
                                            {formatDisplayName(category)}
                                        </option>
                                    ))}
                                </select>
                            </label>

                            <label className="stocks-filter-select stocks-status-filter">
                                <select
                                    value={statusFilter}
                                    onChange={(event) => {
                                        setStatusFilter(event.target.value);
                                        setCurrentPage(1);
                                    }}
                                    aria-label="Filter by stock status"
                                >
                                    <option>All Status</option>
                                    <option>In Stock</option>
                                    <option>Low Stock</option>
                                    <option>Out of Stock</option>
                                </select>
                            </label>


                            {(search ||
                                categoryFilter !== "All Categories" ||
                                statusFilter !== "All Status") && (
                                <button
                                    type="button"
                                    className="stocks-clear-filter"
                                    onClick={clearFilters}
                                >
                                    Clear filters
                                    <X size={13} />
                                </button>
                            )}

                            <span
                                className="stocks-result-count"
                                style={{ marginLeft: "auto" }}
                            >
                                {filteredItems.length.toLocaleString("en-PH")}{" "}
                                {filteredItems.length === 1 ? "item" : "items"}
                            </span>
                        </div>

                        <div className="stocks-table-wrap">
                            <table className="stocks-table">
                                <thead>
                                    <tr>
                                        <th>ITEM</th>
                                        <th>CATEGORY</th>
                                        <th>AVAILABLE STOCK</th>
                                        <th>STATUS</th>
                                        <th className="stocks-actions-heading">
                                            ACTIONS
                                        </th>
                                    </tr>
                                </thead>

                                <tbody>
                                    {isLoading ? (
                                        <tr className="stocks-empty-row">
                                            <td colSpan="5">
                                                <div className="stocks-empty">
                                                    <div className="stocks-empty-icon">
                                                        <RefreshCw size={21} />
                                                    </div>

                                                    <strong>Loading inventory</strong>

                                                    <span>
                                                        Retrieving your inventory records.
                                                    </span>
                                                </div>
                                            </td>
                                        </tr>
                                    ) : paginatedItems.length > 0 ? (
                                        paginatedItems.map((item) => {
                                            const status = getItemStatus(item);

                                            return (
                                                <tr
                                                    key={item.id}
                                                    className="stocks-table-row"
                                                >
                                                    <td data-label="Item">
                                                        <div className="stocks-table-item">
                                                            {item.imagePath ? (
                                                                <img
                                                                    src={getImageUrl(item.imagePath)}
                                                                    alt={formatDisplayName(item.name)}
                                                                    className="stocks-table-item-icon"
                                                                />
                                                            ) : (
                                                                <div className="stocks-table-item-icon stocks-table-placeholder">
                                                                    <Package size={19} />
                                                                </div>
                                                            )}

                                                            <div className="stocks-item-info">
                                                                <strong>{formatDisplayName(item.name)}</strong>

                                                                <span>
                                                                    {item.sku
                                                                        ? `SKU: ${item.sku}`
                                                                        : "No SKU assigned"}
                                                                </span>
                                                            </div>
                                                        </div>
                                                    </td>

                                                    <td data-label="Category">
                                                        <span className="stocks-table-category">
                                                            {item.category}
                                                        </span>
                                                    </td>

                                                    <td data-label="Available Stock">
                                                        <div className="stocks-stock-info">
                                                            <strong>
                                                                {item.quantity.toLocaleString("en-PH", {
                                                                    maximumFractionDigits: 3
                                                                })}{" "}
                                                                <span>{item.unit}</span>
                                                            </strong>

                                                            <small>
                                                                Low at{" "}
                                                                {item.lowStockAt.toLocaleString("en-PH", {
                                                                    maximumFractionDigits: 3
                                                                })}{" "}
                                                                {item.unit}
                                                            </small>
                                                        </div>
                                                    </td>

                                                    <td data-label="Status">
                                                        <span
                                                            className={`stocks-status ${getStatusClass(status)}`}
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
                                                                aria-label={`View ${formatDisplayName(item.name)} details`}
                                                                title="View details"
                                                            >
                                                                <Eye size={16} />
                                                            </button>

                                                            <button
                                                                type="button"
                                                                className="stocks-item-action"
                                                                onClick={() => openAdjust(item)}
                                                                aria-label={`Adjust ${formatDisplayName(item.name)} stock`}
                                                                title="Adjust stock"
                                                            >
                                                                <SlidersHorizontal size={15} />
                                                            </button>

                                                            <button
                                                                type="button"
                                                                className="stocks-item-action"
                                                                onClick={() => openEdit(item)}
                                                                aria-label={`Edit ${formatDisplayName(item.name)}`}
                                                                title="Edit item"
                                                            >
                                                                <Pencil size={15} />
                                                            </button>


                                                            <button
                                                                type="button"
                                                                className="stocks-item-action stocks-delete-action"
                                                                onClick={() => openDeleteModal(item)}
                                                                aria-label={`Permanently delete ${formatDisplayName(item.name)}`}
                                                                title="Permanently delete item"
                                                            >
                                                                <Trash2 size={15} />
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
                                                    <div className="stocks-empty-icon">
                                                        <Package size={22} />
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

                                                    {items.length > 0 && (
                                                        <button
                                                            type="button"
                                                            onClick={clearFilters}
                                                        >
                                                            Clear filters
                                                        </button>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>

                        {!isLoading && (
                            <div className="stocks-pagination-footer">
                                <span className="stocks-pagination-count">
                                    Showing {firstDisplayedItem}–{lastDisplayedItem} of{" "}
                                    {filteredItems.length} items
                                </span>

                                {filteredItems.length > ITEMS_PER_PAGE && (
                                    <nav
                                        className="stocks-pagination"
                                        aria-label="Inventory pages"
                                    >
                                        <button
                                            type="button"
                                            className="stocks-page-button navigation"
                                            onClick={() =>
                                                setCurrentPage(displayedPage - 1)
                                            }
                                            disabled={displayedPage === 1}
                                        >
                                            <ChevronLeft size={15} />
                                            <span>Previous</span>
                                        </button>

                                        <div className="stocks-page-numbers">
                                            {paginationItems.map((page) => {
                                                if (typeof page !== "number") {
                                                    return (
                                                        <span
                                                            className="stocks-page-ellipsis"
                                                            key={page}
                                                        >
                                                            ...
                                                        </span>
                                                    );
                                                }

                                                return (
                                                    <button
                                                        type="button"
                                                        key={page}
                                                        className={`stocks-page-button number ${
                                                            displayedPage === page
                                                                ? "active"
                                                                : ""
                                                        }`}
                                                        onClick={() => setCurrentPage(page)}
                                                        aria-label={`Go to page ${page}`}
                                                        aria-current={
                                                            displayedPage === page
                                                                ? "page"
                                                                : undefined
                                                        }
                                                    >
                                                        {page}
                                                    </button>
                                                );
                                            })}
                                        </div>

                                        <button
                                            type="button"
                                            className="stocks-page-button navigation"
                                            onClick={() =>
                                                setCurrentPage(displayedPage + 1)
                                            }
                                            disabled={displayedPage === totalPages}
                                        >
                                            <span>Next</span>
                                            <ChevronRight size={15} />
                                        </button>
                                    </nav>
                                )}
                            </div>
                        )}
                    </section>
                </div>
            </main>

            {modal && (
                <div
                    className="stocks-modal-overlay"
                    onClick={(event) => {
                        if (event.target === event.currentTarget) {
                            closeModal();
                        }
                    }}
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
                                <span>INVENTORY MANAGEMENT</span>

                                <h2 id="stocks-modal-title">
                                    {modal === "details"
                                        ? "Item Details"
                                        : modal === "adjust"
                                            ? "Adjust Stock"
                                            : modal === "edit"
                                                ? "Edit Item"
                                                : modal === "delete"
                                                    ? "Delete Item"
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
                            <div className="stocks-modal-body stocks-details">
                                <div className="stocks-details-top">
                                    {selectedItem.imagePath ? (
                                        <img
                                            src={getImageUrl(selectedItem.imagePath)}
                                            alt={formatDisplayName(selectedItem.name)}
                                            className="stocks-details-icon"
                                        />
                                    ) : (
                                        <div className="stocks-details-icon">
                                            <Package size={25} />
                                        </div>
                                    )}

                                    <div className="stocks-details-name">
                                        <h3>{formatDisplayName(selectedItem.name)}</h3>
                                        <span>{selectedItem.category}</span>

                                        <span className="stocks-details-sku">
                                            {selectedItem.sku
                                                ? `SKU: ${selectedItem.sku}`
                                                : "No SKU assigned"}
                                        </span>
                                    </div>

                                    <span
                                        className={`stocks-status ${getStatusClass(
                                            getItemStatus(selectedItem)
                                        )}`}
                                    >
                                        <span />
                                        {getItemStatus(selectedItem)}
                                    </span>
                                </div>


                                <div className="stocks-details-grid">
                                    <div className="stocks-detail-stock">
                                        <span>Current Stock</span>
                                        <strong>
                                            {selectedItem.quantity.toLocaleString("en-PH", {
                                                maximumFractionDigits: 3
                                            })}{" "}
                                            {selectedItem.unit}
                                        </strong>
                                    </div>

                                    <div>
                                        <span>Low Stock Threshold</span>
                                        <strong>
                                            {selectedItem.lowStockAt.toLocaleString("en-PH", {
                                                maximumFractionDigits: 3
                                            })}{" "}
                                            {selectedItem.unit}
                                        </strong>
                                    </div>

                                    <div>
                                        <span>Category</span>
                                        <strong>{selectedItem.category}</strong>
                                    </div>

                                    <div>
                                        <span>Measurement Unit</span>
                                        <strong>{selectedItem.unit}</strong>
                                    </div>

                                    <div className="stocks-detail-cost">
                                        <span>Cost per Unit</span>
                                        <strong>
                                            ₱{formatCurrency(selectedItem.costPerUnit)}
                                        </strong>
                                    </div>
                                </div>

                                <div className="stocks-details-actions">
                                    <button
                                        type="button"
                                        className="stocks-details-adjust"
                                        onClick={() => openAdjust(selectedItem)}
                                    >
                                        <SlidersHorizontal size={15} />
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
                                className="stocks-form stocks-modal-body"
                                onSubmit={handleAdjustment}
                            >
                                <div className="stocks-adjust-item">
                                    {selectedItem.imagePath ? (
                                        <img
                                            src={getImageUrl(selectedItem.imagePath)}
                                            alt={formatDisplayName(selectedItem.name)}
                                            className="stocks-table-item-icon"
                                        />
                                    ) : (
                                        <div className="stocks-table-item-icon stocks-table-placeholder">
                                            <Package size={19} />
                                        </div>
                                    )}

                                    <div>
                                        <strong>{formatDisplayName(selectedItem.name)}</strong>
                                        <span>
                                            Current stock:{" "}
                                            {selectedItem.quantity} {selectedItem.unit}
                                        </span>
                                    </div>
                                </div>

                                <div className="stocks-form-field">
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
                                </div>

                                <div className="stocks-form-field">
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
                                </div>

                                <div className="stocks-form-field">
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
                                            : "Confirm Adjustment"}
                                    </button>
                                </div>
                            </form>
                        )}

                        {(modal === "add" || modal === "edit") && (
                            <form
                                className="stocks-form stocks-modal-body"
                                onSubmit={handleSaveItem}
                            >
                                <div className="stocks-form-field">
                                    <label className="stocks-field-label">
                                        Item Image
                                        <span>Optional · Maximum 5 MB</span>
                                    </label>

                                    <div className="stocks-image-upload">
                                        {activeImage ? (
                                            <img
                                                src={activeImage}
                                                alt="Inventory item preview"
                                                className="stocks-upload-preview"
                                            />
                                        ) : (
                                            <div className="stocks-upload-placeholder">
                                                <ImagePlus size={22} />
                                            </div>
                                        )}

                                        <div className="stocks-upload-info">
                                            <strong>
                                                {imageFile
                                                    ? imageFile.name
                                                    : selectedItem?.imagePath
                                                        ? "Current item image"
                                                        : "No image selected"}
                                            </strong>

                                            <span>JPG, PNG, or WEBP</span>

                                            <label
                                                htmlFor="stocks-image-input"
                                                className="stocks-file-button"
                                            >
                                                Choose image
                                            </label>
                                        </div>
                                    </div>

                                    <input
                                        id="stocks-image-input"
                                        className="stocks-hidden-file"
                                        type="file"
                                        accept="image/jpeg,image/png,image/webp"
                                        onChange={handleImageChange}
                                    />
                                </div>

                                <div className="stocks-form-field">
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
                                </div>

                                <div className="stocks-form-field">
                                    <label className="stocks-field-label">
                                        SKU <span>Optional</span>
                                    </label>

                                    <input
                                        className="stocks-input"
                                        type="text"
                                        placeholder="Enter item SKU"
                                        value={form.sku}
                                        maxLength={100}
                                        onChange={(event) =>
                                            handleFormChange("sku", event.target.value)
                                        }
                                    />
                                </div>

                                <div className="stocks-form-field">
                                    <div className="stocks-category-heading">
                                        <label className="stocks-field-label" htmlFor="stocks-category-select">
                                            Category
                                        </label>

                                        <button
                                            type="button"
                                            className="stocks-category-add-toggle"
                                            onClick={() => {
                                                setIsCategoryCreatorOpen((current) => !current);
                                                setNewCategoryName("");
                                                setFormError("");
                                            }}
                                            disabled={isSaving || isSavingCategory}
                                        >
                                            <Plus size={13} />
                                            Add category
                                        </button>
                                    </div>

                                    <select
                                        id="stocks-category-select"
                                        className="stocks-input"
                                        value={form.categoryId}
                                        onChange={(event) =>
                                            handleFormChange(
                                                "categoryId",
                                                event.target.value
                                            )
                                        }
                                    >
                                        <option value="">Uncategorized</option>

                                        {categories.map((category) => (
                                            <option
                                                key={category.id}
                                                value={category.id}
                                            >
                                                {formatDisplayName(category.name)}
                                            </option>
                                        ))}
                                    </select>

                                    {isCategoryCreatorOpen && (
                                        <div className="stocks-category-create">
                                            <input
                                                className="stocks-input"
                                                type="text"
                                                value={newCategoryName}
                                                onChange={(event) => {
                                                    setNewCategoryName(event.target.value);
                                                    setFormError("");
                                                }}
                                                placeholder="Enter new category name"
                                                maxLength={100}
                                                autoFocus
                                                onKeyDown={(event) => {
                                                    if (event.key === "Enter") {
                                                        event.preventDefault();
                                                        handleCreateCategory();
                                                    }
                                                }}
                                            />

                                            <div className="stocks-category-create-actions">
                                                <button
                                                    type="button"
                                                    className="stocks-category-create-cancel"
                                                    onClick={() => {
                                                        setIsCategoryCreatorOpen(false);
                                                        setNewCategoryName("");
                                                        setFormError("");
                                                    }}
                                                    disabled={isSavingCategory}
                                                >
                                                    Cancel
                                                </button>

                                                <button
                                                    type="button"
                                                    className="stocks-category-create-save"
                                                    onClick={handleCreateCategory}
                                                    disabled={isSavingCategory || !newCategoryName.trim()}
                                                >
                                                    {isSavingCategory ? "Saving..." : "Save category"}
                                                </button>
                                            </div>
                                        </div>
                                    )}
                                </div>

                                <div className="stocks-form-grid">
                                    <div className="stocks-form-field">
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
                                            readOnly={modal === "edit"}
                                        />

                                        {modal === "edit" && (
                                            <span className="stocks-field-hint">
                                                Use Adjust Stock to change this quantity.
                                            </span>
                                        )}
                                    </div>

                                    <div className="stocks-form-field">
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

                                    <div className="stocks-form-field">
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

                                    <div className="stocks-form-field">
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

                        {modal === "delete" && selectedItem && (
                            <div className="stocks-action-confirmation">
                                <div className="stocks-action-confirmation-icon is-danger">
                                    <Trash2 size={23} />
                                </div>

                                <div className="stocks-action-confirmation-copy">
                                    <h3>Permanently delete item?</h3>
                                    <p>
                                        You are about to permanently delete <strong>{formatDisplayName(selectedItem.name)}</strong>. This is only allowed when the item has no recipe or stock history references.
                                    </p>
                                </div>

                                {actionError && (
                                    <div className="stocks-action-error" role="alert">
                                        <AlertTriangle size={16} />
                                        <span>{actionError}</span>
                                    </div>
                                )}

                                <div className="stocks-modal-actions">
                                    <button
                                        type="button"
                                        className="stocks-modal-cancel"
                                        onClick={closeModal}
                                        disabled={isProcessingAction}
                                    >
                                        Cancel
                                    </button>
                                    <button
                                        type="button"
                                        className="stocks-modal-danger"
                                        onClick={handleDeleteItem}
                                        disabled={isProcessingAction}
                                    >
                                        {isProcessingAction ? "Deleting..." : "Delete Permanently"}
                                    </button>
                                </div>
                            </div>
                        )}

                    </section>
                </div>
            )}
        </div>
    );
};

export default Stocks;
