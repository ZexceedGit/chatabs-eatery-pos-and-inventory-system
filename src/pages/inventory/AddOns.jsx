import { useCallback, useEffect, useMemo, useState } from "react";
import InventoryBar from "../../components/InventoryBar/InventoryBar";
import "../../pages-css/AddOns.css";
import {
    Plus,
    Search,
    Tag,
    Pencil,
    X,
    Check,
    AlertCircle,
    Package,
    ChevronDown,
    RefreshCw,
    Utensils,
    ListOrdered,
    Trash2,
} from "lucide-react";

const API_BASE_URL =
    import.meta.env.VITE_API_URL ||
    `${window.location.protocol}//${window.location.hostname}:3000`;

const ADD_ONS_API_URL = `${API_BASE_URL}/api/add-ons`;
const INVENTORY_ITEMS_API_URL = `${API_BASE_URL}/api/inventory-items`;

const emptyAddOnForm = {
    name: "",
    price: "0.00",
    sortOrder: "0",
};

const readApiResponse = async (response) => {
    const data = await response.json().catch(() => ({}));

    if (!response.ok || data.success === false) {
        throw new Error(data.message || "The request could not be completed.");
    }

    return data;
};

const toBoolean = (value) =>
    value !== false && value !== 0 && value !== "0";

const mapAddOn = (addOn) => ({
    id: String(addOn.id),
    name: addOn.name || "",
    price: Number(addOn.price || 0),
    isActive: toBoolean(addOn.isActive ?? addOn.is_active ?? true),
    sortOrder: Number(addOn.sortOrder ?? addOn.sort_order ?? 0),
    ingredients: Array.isArray(addOn.ingredients)
        ? addOn.ingredients.map((line) => ({
              id: String(line.id),
              inventoryItemId: String(line.inventoryItemId),
              ingredientName: line.ingredientName || "Unknown ingredient",
              unit: line.unit || "unit",
              quantity: Number(line.quantity || 0),
              isActive: toBoolean(line.isActive ?? true),
              currentStock: Number(line.currentStock || 0),
          }))
        : [],
});

const mapInventoryItem = (item) => ({
    id: String(item.id),
    name: item.name || "",
    unit: item.unit || "unit",
    currentStock: Number(item.currentStock || 0),
    isActive: toBoolean(item.isActive ?? item.is_active ?? true),
});

const AddOns = () => {
    const [addOns, setAddOns] = useState([]);
    const [inventoryItems, setInventoryItems] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isRefreshing, setIsRefreshing] = useState(false);
    const [pageError, setPageError] = useState("");
    const [notice, setNotice] = useState("");

    const [search, setSearch] = useState("");
    const [statusFilter, setStatusFilter] = useState("All");

    const [modal, setModal] = useState("");
    const [selectedAddOn, setSelectedAddOn] = useState(null);
    const [addOnForm, setAddOnForm] = useState(emptyAddOnForm);
    const [formError, setFormError] = useState("");
    const [isSaving, setIsSaving] = useState(false);

    const [recipeLines, setRecipeLines] = useState([]);
    const [recipeError, setRecipeError] = useState("");
    const [isSavingRecipe, setIsSavingRecipe] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);
    const [deleteError, setDeleteError] = useState("");

    const [togglingAddOnIds, setTogglingAddOnIds] = useState(() => new Set());

    const loadData = useCallback(async (manual = false, signal) => {
        if (manual) setIsRefreshing(true);
        else setIsLoading(true);

        setPageError("");

        try {
            const [addOnResponse, inventoryResponse] = await Promise.all([
                fetch(ADD_ONS_API_URL, {
                    credentials: "include",
                    signal,
                }),
                fetch(INVENTORY_ITEMS_API_URL, {
                    credentials: "include",
                    signal,
                }),
            ]);

            const [addOnData, inventoryData] = await Promise.all([
                readApiResponse(addOnResponse),
                readApiResponse(inventoryResponse),
            ]);

            setAddOns(
                Array.isArray(addOnData.addOns)
                    ? addOnData.addOns.map(mapAddOn)
                    : []
            );

            setInventoryItems(
                Array.isArray(inventoryData.items)
                    ? inventoryData.items.map(mapInventoryItem)
                    : []
            );
        } catch (error) {
            if (error.name !== "AbortError") {
                setPageError(
                    error.message || "Unable to connect to the add-ons service."
                );
            }
        } finally {
            if (!signal?.aborted) {
                setIsLoading(false);
                setIsRefreshing(false);
            }
        }
    }, []);

    useEffect(() => {
        const controller = new AbortController();
        loadData(false, controller.signal);

        return () => controller.abort();
    }, [loadData]);

    const filteredAddOns = useMemo(() => {
        const query = search.trim().toLowerCase();

        return addOns.filter((addOn) => {
            const matchesSearch =
                addOn.name.toLowerCase().includes(query) ||
                addOn.ingredients.some((ingredient) =>
                    ingredient.ingredientName.toLowerCase().includes(query)
                );

            const matchesStatus =
                statusFilter === "All" ||
                (statusFilter === "Active" && addOn.isActive) ||
                (statusFilter === "Inactive" && !addOn.isActive);

            return matchesSearch && matchesStatus;
        });
    }, [addOns, search, statusFilter]);

    const openAddModal = () => {
        setSelectedAddOn(null);
        setAddOnForm(emptyAddOnForm);
        setFormError("");
        setModal("form");
    };

    const openEditModal = (addOn) => {
        setSelectedAddOn(addOn);
        setAddOnForm({
            name: addOn.name,
            price: addOn.price.toFixed(2),
            sortOrder: String(addOn.sortOrder),
        });
        setFormError("");
        setModal("form");
    };

    const closeModal = () => {
        if (isSaving || isSavingRecipe || isDeleting) return;
        setModal("");
        setSelectedAddOn(null);
        setFormError("");
        setRecipeError("");
        setDeleteError("");
    };

    const handleAddOnFormChange = (field, value) => {
        setAddOnForm((current) => ({ ...current, [field]: value }));
        setFormError("");
    };

    const handleSaveAddOn = async (event) => {
        event.preventDefault();
        setFormError("");

        const name = addOnForm.name.trim();
        const price = Number(addOnForm.price);
        const sortOrder = addOnForm.sortOrder === "" ? 0 : Number(addOnForm.sortOrder);

        if (!name) {
            setFormError("Enter an add-on name.");
            return;
        }

        if (name.length > 100) {
            setFormError("Add-on name cannot exceed 100 characters.");
            return;
        }

        if (
            addOnForm.price === "" ||
            !Number.isFinite(price) ||
            price < 0 ||
            price > 99999999.99 ||
            Math.abs(price * 100 - Math.round(price * 100)) >= 0.000001
        ) {
            setFormError("Enter a valid price with up to two decimal places.");
            return;
        }

        if (
            !Number.isInteger(sortOrder) ||
            sortOrder < 0 ||
            sortOrder > 65535
        ) {
            setFormError("Display order must be a whole number from 0 to 65535.");
            return;
        }

        const isEditing = Boolean(selectedAddOn);
        const payload = { name, price, sortOrder };

        setIsSaving(true);

        try {
            const response = await fetch(
                isEditing
                    ? `${ADD_ONS_API_URL}/${selectedAddOn.id}`
                    : ADD_ONS_API_URL,
                {
                    method: isEditing ? "PUT" : "POST",
                    headers: { "Content-Type": "application/json" },
                    credentials: "include",
                    body: JSON.stringify(payload),
                }
            );

            const data = await readApiResponse(response);

            if (!data.addOn) {
                throw new Error("The server did not return the saved add-on.");
            }

            const savedAddOn = mapAddOn(data.addOn);

            setAddOns((current) =>
                isEditing
                    ? current.map((item) =>
                          item.id === savedAddOn.id ? savedAddOn : item
                      )
                    : [...current, savedAddOn]
            );

            setModal("");
            setSelectedAddOn(null);
            setNotice(
                isEditing
                    ? `${savedAddOn.name} was updated.`
                    : `${savedAddOn.name} was added.`
            );
        } catch (error) {
            setFormError(error.message || "Unable to save this add-on.");
        } finally {
            setIsSaving(false);
        }
    };

    const toggleAvailability = async (addOn) => {
        if (togglingAddOnIds.has(addOn.id)) return;

        setTogglingAddOnIds((current) => {
            const next = new Set(current);
            next.add(addOn.id);
            return next;
        });

        setPageError("");
        setNotice("");

        try {
            const response = await fetch(
                `${ADD_ONS_API_URL}/${addOn.id}/availability`,
                {
                    method: "PATCH",
                    headers: { "Content-Type": "application/json" },
                    credentials: "include",
                    body: JSON.stringify({ active: !addOn.isActive }),
                }
            );

            const data = await readApiResponse(response);
            const updatedAddOn = data.addOn
                ? mapAddOn(data.addOn)
                : { ...addOn, isActive: !addOn.isActive };

            setAddOns((current) =>
                current.map((item) =>
                    item.id === addOn.id ? updatedAddOn : item
                )
            );

            setNotice(
                updatedAddOn.isActive
                    ? `${updatedAddOn.name} was activated.`
                    : `${updatedAddOn.name} was deactivated.`
            );
        } catch (error) {
            setPageError(
                error.message || "Unable to update add-on availability."
            );
        } finally {
            setTogglingAddOnIds((current) => {
                const next = new Set(current);
                next.delete(addOn.id);
                return next;
            });
        }
    };

    const openDeleteModal = (addOn) => {
        setSelectedAddOn(addOn);
        setDeleteError("");
        setModal("delete");
    };

    const handleDeleteAddOn = async () => {
        if (!selectedAddOn || isDeleting) return;

        setIsDeleting(true);
        setDeleteError("");
        setPageError("");
        setNotice("");

        try {
            const response = await fetch(
                `${ADD_ONS_API_URL}/${selectedAddOn.id}`,
                {
                    method: "DELETE",
                    credentials: "include",
                }
            );

            const data = await readApiResponse(response);
            const deletedName = selectedAddOn.name;

            setAddOns((current) =>
                current.filter((item) => item.id !== selectedAddOn.id)
            );
            setModal("");
            setSelectedAddOn(null);
            setDeleteError("");
            setNotice(data.message || `${deletedName} was permanently deleted.`);
        } catch (error) {
            setDeleteError(error.message || "Unable to delete this add-on.");
        } finally {
            setIsDeleting(false);
        }
    };

    const openRecipeModal = (addOn) => {
        setSelectedAddOn(addOn);
        setRecipeLines(
            addOn.ingredients.map((ingredient) => ({
                inventoryItemId: ingredient.inventoryItemId,
                quantity: String(ingredient.quantity),
            }))
        );
        setRecipeError("");
        setModal("recipe");
    };

    const handleRecipeLineChange = (index, field, value) => {
        setRecipeLines((current) =>
            current.map((line, lineIndex) =>
                lineIndex === index ? { ...line, [field]: value } : line
            )
        );
        setRecipeError("");
    };

    const addRecipeLine = () => {
        if (inventoryItems.filter((item) => item.isActive).length === 0) {
            setRecipeError("Add active inventory ingredients in Stocks first.");
            return;
        }

        setRecipeLines((current) => [
            ...current,
            { inventoryItemId: "", quantity: "" },
        ]);
        setRecipeError("");
    };

    const removeRecipeLine = (index) => {
        setRecipeLines((current) =>
            current.filter((_, lineIndex) => lineIndex !== index)
        );
        setRecipeError("");
    };

    const saveRecipe = async (event) => {
        event.preventDefault();
        setRecipeError("");

        if (!selectedAddOn) {
            setRecipeError("No add-on selected.");
            return;
        }

        if (recipeLines.length > 50) {
            setRecipeError("An add-on recipe cannot exceed 50 ingredients.");
            return;
        }

        const recipe = [];

        for (const line of recipeLines) {
            const inventoryItemId = String(line.inventoryItemId || "");
            const quantity = Number(line.quantity);
            const ingredient = inventoryItems.find(
                (item) => item.id === inventoryItemId && item.isActive
            );

            if (!ingredient) {
                setRecipeError("Choose an active inventory ingredient for every recipe line.");
                return;
            }

            if (
                !Number.isFinite(quantity) ||
                quantity <= 0 ||
                quantity > 999999999.999 ||
                Math.abs(quantity * 1000 - Math.round(quantity * 1000)) >= 0.000001
            ) {
                setRecipeError("Ingredient quantities must be greater than zero with up to three decimal places.");
                return;
            }

            recipe.push({ inventoryItemId, quantity });
        }

        if (
            new Set(recipe.map((line) => line.inventoryItemId)).size !==
            recipe.length
        ) {
            setRecipeError("Each ingredient can only appear once in an add-on recipe.");
            return;
        }

        setIsSavingRecipe(true);

        try {
            const response = await fetch(
                `${ADD_ONS_API_URL}/${selectedAddOn.id}/recipe`,
                {
                    method: "PUT",
                    headers: { "Content-Type": "application/json" },
                    credentials: "include",
                    body: JSON.stringify({ recipe }),
                }
            );

            const data = await readApiResponse(response);
            const refreshedResponse = await fetch(ADD_ONS_API_URL, {
                credentials: "include",
            });
            const refreshedData = await readApiResponse(refreshedResponse);
            const refreshedAddOns = (refreshedData.addOns || []).map(mapAddOn);
            const updatedAddOn = refreshedAddOns.find(
                (item) => item.id === selectedAddOn.id
            );

            setAddOns(refreshedAddOns);
            setSelectedAddOn(updatedAddOn || selectedAddOn);
            setRecipeLines(
                (updatedAddOn?.ingredients || []).map((ingredient) => ({
                    inventoryItemId: ingredient.inventoryItemId,
                    quantity: String(ingredient.quantity),
                }))
            );
            setNotice(
                data.message || "Add-on ingredient recipe saved successfully."
            );
            setModal("");
        } catch (error) {
            setRecipeError(error.message || "Unable to save the add-on recipe.");
        } finally {
            setIsSavingRecipe(false);
        }
    };

    const selectedInventoryItem = (inventoryItemId) =>
        inventoryItems.find((item) => item.id === String(inventoryItemId));

    return (
        <div className="inventory-layout addons-layout">
            <InventoryBar activePage="Add-ons" />

            <main className="inventory-page addons-page">
                <header className="addons-header">
                    <div className="addons-header-copy">
                        <h1>Add-ons</h1>
                        <p className="addons-header-description">
                            Manage shared add-ons, prices, and the ingredients deducted from inventory.
                        </p>
                    </div>

                    <button
                        type="button"
                        className="addons-primary-button"
                        onClick={openAddModal}
                    >
                        <Plus size={17} />
                        Add Add-on
                    </button>
                </header>

                {pageError && (
                    <div className="addons-alert addons-alert--error" role="alert">
                        <AlertCircle size={16} />
                        <span>{pageError}</span>
                        <button type="button" onClick={() => loadData(true)}>
                            Retry
                        </button>
                    </div>
                )}

                {notice && (
                    <div className="addons-alert addons-alert--success" role="status">
                        <Check size={16} />
                        <span>{notice}</span>
                        <button
                            type="button"
                            onClick={() => setNotice("")}
                            aria-label="Dismiss message"
                        >
                            <X size={15} />
                        </button>
                    </div>
                )}

                <section className="addons-main-section">
                    <div className="addons-toolbar">
                        <div className="addons-search">
                            <Search size={17} />
                            <input
                                type="text"
                                placeholder="Search names or ingredients..."
                                value={search}
                                onChange={(event) => setSearch(event.target.value)}
                            />
                            {search && (
                                <button
                                    type="button"
                                    aria-label="Clear search"
                                    onClick={() => setSearch("")}
                                >
                                    <X size={14} />
                                </button>
                            )}
                        </div>

                        <div className="addons-filter">
                            <ListOrdered size={15} />
                            <select
                                value={statusFilter}
                                onChange={(event) => setStatusFilter(event.target.value)}
                                aria-label="Filter by status"
                            >
                                <option value="All">All statuses</option>
                                <option value="Active">Active</option>
                                <option value="Inactive">Inactive</option>
                            </select>
                            <ChevronDown size={14} />
                        </div>

                        <button
                            type="button"
                            className="addons-refresh-button"
                            onClick={() => loadData(true)}
                            disabled={isRefreshing || isLoading}
                            aria-label="Refresh add-ons"
                            title="Refresh"
                        >
                            <RefreshCw
                                size={15}
                                className={isRefreshing ? "is-spinning" : ""}
                            />
                        </button>
                    </div>

                    <div className="addons-table-wrapper">
                        <table className="addons-table">
                            <thead>
                                <tr>
                                    <th>Name</th>
                                    <th>Price</th>
                                    <th>Ingredients</th>
                                    <th>Display Order</th>
                                    <th>Status</th>
                                    <th>Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {isLoading ? (
                                    <tr>
                                        <td colSpan={6}>
                                            <div className="addons-table-state">
                                                <RefreshCw size={20} />
                                                <strong>Loading...</strong>
                                            </div>
                                        </td>
                                    </tr>
                                ) : filteredAddOns.length > 0 ? (
                                    filteredAddOns.map((addOn) => {
                                        const isToggling = togglingAddOnIds.has(addOn.id);

                                        return (
                                            <tr key={addOn.id}>
                                                <td>
                                                    <div className="addons-name-cell">
                                                        <div className="addons-item-icon">
                                                            <Tag size={18} />
                                                        </div>
                                                        <div>
                                                            <strong>{addOn.name}</strong>
                                                        </div>
                                                    </div>
                                                </td>
                                                <td>
                                                    <strong className="addons-price">
                                                        ₱{addOn.price.toFixed(2)}
                                                    </strong>
                                                </td>
                                                <td>
                                                    <button
                                                        type="button"
                                                        className="addons-recipe-link"
                                                        onClick={() => openRecipeModal(addOn)}
                                                    >
                                                        <Package size={14} />
                                                        {addOn.ingredients.length > 0
                                                            ? `${addOn.ingredients.length} ingredient${addOn.ingredients.length === 1 ? "" : "s"}`
                                                            : "No recipe"}
                                                    </button>
                                                </td>
                                                <td>
                                                    <span className="addons-sort-order">
                                                        {addOn.sortOrder}
                                                    </span>
                                                </td>
                                                <td>
                                                    <button
                                                        type="button"
                                                        className={`addons-status ${addOn.isActive ? "is-active" : "is-inactive"}`}
                                                        onClick={() => toggleAvailability(addOn)}
                                                        disabled={isToggling}
                                                        aria-pressed={addOn.isActive}
                                                        aria-label={
                                                            addOn.isActive
                                                                ? `Deactivate ${addOn.name}`
                                                                : `Activate ${addOn.name}`
                                                        }
                                                        title={
                                                            addOn.isActive
                                                                ? "Click to deactivate"
                                                                : "Click to activate"
                                                        }
                                                    >
                                                        {isToggling ? (
                                                            <RefreshCw
                                                                size={12}
                                                                className="is-spinning"
                                                            />
                                                        ) : (
                                                            <i aria-hidden="true" />
                                                        )}
                                                        {addOn.isActive ? "Active" : "Inactive"}
                                                    </button>
                                                </td>
                                                <td>
                                                    <div className="addons-row-actions">
                                                        <button
                                                            type="button"
                                                            className="addons-action-button"
                                                            onClick={() => openEditModal(addOn)}
                                                            aria-label={`Edit ${addOn.name}`}
                                                            title={`Edit ${addOn.name}`}
                                                        >
                                                            <Pencil size={14} />
                                                            <span>Edit</span>
                                                        </button>
                                                        <button
                                                            type="button"
                                                            className="addons-action-button"
                                                            onClick={() => openRecipeModal(addOn)}
                                                            aria-label={`Manage ingredients for ${addOn.name}`}
                                                            title={`Manage ingredients for ${addOn.name}`}
                                                        >
                                                            <Utensils size={14} />
                                                            <span>Recipe</span>
                                                        </button>
                                                        <button
                                                            type="button"
                                                            className="addons-action-button is-delete"
                                                            onClick={() => openDeleteModal(addOn)}
                                                            aria-label={`Delete ${addOn.name}`}
                                                            title={`Delete ${addOn.name}`}
                                                        >
                                                            <Trash2 size={14} />
                                                            <span>Delete</span>
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })
                                ) : (
                                    <tr>
                                        <td colSpan={6}>
                                            <div className="addons-table-state addons-table-state--empty">
                                                <Tag size={23} />
                                                <strong>
                                                    {addOns.length === 0
                                                        ? "No entries yet"
                                                        : "No matching results"}
                                                </strong>
                                                <span>
                                                    {addOns.length === 0
                                                        ? "Create your first entry to get started."
                                                        : "Try another search or change the status filter."}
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

            {modal === "form" && (
                <div className="addons-modal-overlay" onClick={closeModal}>
                    <section
                        className="addons-modal"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="addons-modal-title"
                        onClick={(event) => event.stopPropagation()}
                    >
                        <div className="addons-modal-header">
                            <div>
                                <h2 id="addons-modal-title">
                                    {selectedAddOn ? "Edit Add-on" : "New Add-on"}
                                </h2>
                            </div>
                            <button
                                type="button"
                                className="addons-modal-close"
                                onClick={closeModal}
                                aria-label="Close modal"
                                disabled={isSaving}
                            >
                                <X size={19} />
                            </button>
                        </div>

                        <form className="addons-form" onSubmit={handleSaveAddOn}>
                            <div className="addons-field">
                                <label htmlFor="addons-name">Name</label>
                                <input
                                    id="addons-name"
                                    type="text"
                                    maxLength={100}
                                    placeholder="e.g. Extra Rice"
                                    value={addOnForm.name}
                                    onChange={(event) => handleAddOnFormChange("name", event.target.value)}
                                    autoFocus
                                    required
                                />
                            </div>

                            <div className="addons-form-row">
                                <div className="addons-field">
                                    <label htmlFor="addons-price">Price (₱)</label>
                                    <input
                                        id="addons-price"
                                        type="number"
                                        min="0"
                                        max="99999999.99"
                                        step="0.01"
                                        placeholder="0.00"
                                        value={addOnForm.price}
                                        onChange={(event) => handleAddOnFormChange("price", event.target.value)}
                                        required
                                    />
                                </div>
                                <div className="addons-field">
                                    <label htmlFor="addons-sort-order">Display Order</label>
                                    <input
                                        id="addons-sort-order"
                                        type="number"
                                        min="0"
                                        max="65535"
                                        step="1"
                                        value={addOnForm.sortOrder}
                                        onChange={(event) => handleAddOnFormChange("sortOrder", event.target.value)}
                                    />
                                </div>
                            </div>

                            {formError && (
                                <p className="addons-form-error" role="alert">
                                    {formError}
                                </p>
                            )}

                            <div className="addons-modal-actions">
                                <button
                                    type="button"
                                    className="addons-cancel-button"
                                    onClick={closeModal}
                                    disabled={isSaving}
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    className="addons-save-button"
                                    disabled={isSaving}
                                >
                                    {isSaving
                                        ? "Saving..."
                                        : selectedAddOn
                                        ? "Save Changes"
                                        : "Create"}
                                </button>
                            </div>
                        </form>
                    </section>
                </div>
            )}

            {modal === "delete" && selectedAddOn && (
                <div className="addons-modal-overlay" onClick={closeModal}>
                    <section
                        className="addons-modal addons-delete-modal"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="addons-delete-title"
                        onClick={(event) => event.stopPropagation()}
                    >
                        <div className="addons-modal-header">
                            <div>
                                <h2 id="addons-delete-title">Delete Add-on</h2>
                            </div>
                            <button
                                type="button"
                                className="addons-modal-close"
                                onClick={closeModal}
                                aria-label="Close modal"
                                disabled={isDeleting}
                            >
                                <X size={19} />
                            </button>
                        </div>

                        <div className="addons-form">
                            <p className="addons-delete-description">
                                Are you sure you want to permanently delete <strong>{selectedAddOn.name}</strong>?
                            </p>

                            <div className="addons-delete-warning">
                                <AlertCircle size={17} />
                                <span>
                                    This will also remove its ingredient recipe. Existing order history and saved add-on details will remain unchanged.
                                </span>
                            </div>

                            {deleteError && (
                                <p className="addons-form-error" role="alert">
                                    {deleteError}
                                </p>
                            )}

                            <div className="addons-modal-actions">
                                <button
                                    type="button"
                                    className="addons-cancel-button"
                                    onClick={closeModal}
                                    disabled={isDeleting}
                                >
                                    Cancel
                                </button>
                                <button
                                    type="button"
                                    className="addons-delete-confirm-button"
                                    onClick={handleDeleteAddOn}
                                    disabled={isDeleting}
                                >
                                    <Trash2 size={14} />
                                    {isDeleting ? "Deleting..." : "Delete Add-on"}
                                </button>
                            </div>
                        </div>
                    </section>
                </div>
            )}

            {modal === "recipe" && selectedAddOn && (
                <div className="addons-modal-overlay" onClick={closeModal}>
                    <section
                        className="addons-modal addons-recipe-modal"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="addons-recipe-title"
                        onClick={(event) => event.stopPropagation()}
                    >
                        <div className="addons-modal-header">
                            <div>
                                <h2 id="addons-recipe-title">{selectedAddOn.name} Recipe</h2>
                            </div>
                            <button
                                type="button"
                                className="addons-modal-close"
                                onClick={closeModal}
                                aria-label="Close modal"
                                disabled={isSavingRecipe}
                            >
                                <X size={19} />
                            </button>
                        </div>

                        <form className="addons-form" onSubmit={saveRecipe}>
                            <div className="addons-recipe-section-heading">
                                <div>
                                    <h3>Required Ingredients</h3>
                                </div>
                                <span>{recipeLines.length} ingredients</span>
                            </div>

                            {inventoryItems.length === 0 && (
                                <div className="addons-inline-notice">
                                    Add inventory items in Stocks before setting an ingredient recipe.
                                </div>
                            )}

                            <div className="addons-recipe-list">
                                {recipeLines.map((line, index) => {
                                    const ingredient = selectedInventoryItem(line.inventoryItemId);
                                    const isIngredientActive = ingredient?.isActive;

                                    return (
                                        <div className="addons-recipe-line" key={`${selectedAddOn.id}-${index}`}>
                                            <div className="addons-recipe-select-wrap">
                                                <select
                                                    value={line.inventoryItemId}
                                                    onChange={(event) => handleRecipeLineChange(index, "inventoryItemId", event.target.value)}
                                                    aria-label="Select inventory ingredient"
                                                >
                                                    <option value="">Select ingredient</option>
                                                    {inventoryItems
                                                        .filter((item) => item.isActive || item.id === line.inventoryItemId)
                                                        .map((item) => (
                                                            <option key={item.id} value={item.id}>
                                                                {item.name} ({item.unit}){!item.isActive ? " · Inactive" : ""}
                                                            </option>
                                                        ))}
                                                </select>
                                                <ChevronDown size={14} />
                                            </div>

                                            <div className="addons-recipe-quantity">
                                                <input
                                                    type="number"
                                                    min="0.001"
                                                    max="999999999.999"
                                                    step="0.001"
                                                    placeholder="Quantity"
                                                    value={line.quantity}
                                                    onChange={(event) => handleRecipeLineChange(index, "quantity", event.target.value)}
                                                    aria-label="Ingredient quantity"
                                                />
                                                <span>{ingredient?.unit || "unit"}</span>
                                            </div>

                                            <button
                                                type="button"
                                                className="addons-remove-recipe-line"
                                                onClick={() => removeRecipeLine(index)}
                                                aria-label="Remove ingredient"
                                                disabled={isSavingRecipe}
                                            >
                                                <X size={15} />
                                            </button>

                                            {ingredient && !isIngredientActive && (
                                                <small className="addons-inactive-ingredient">
                                                    This inventory item is inactive.
                                                </small>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>

                            <button
                                type="button"
                                className="addons-add-ingredient-button"
                                onClick={addRecipeLine}
                                disabled={inventoryItems.every((item) => !item.isActive) || isSavingRecipe}
                            >
                                <Plus size={15} /> Add Ingredient
                            </button>

                            <div className="addons-recipe-note">
                                <Package size={15} />
                                <span>
                                    No ingredients means no stock deduction.
                                </span>
                            </div>

                            {recipeError && (
                                <p className="addons-form-error" role="alert">
                                    {recipeError}
                                </p>
                            )}

                            <div className="addons-modal-actions">
                                <button
                                    type="button"
                                    className="addons-cancel-button"
                                    onClick={closeModal}
                                    disabled={isSavingRecipe}
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    className="addons-save-button"
                                    disabled={isSavingRecipe}
                                >
                                    {isSavingRecipe ? "Saving..." : "Save Recipe"}
                                </button>
                            </div>
                        </form>
                    </section>
                </div>
            )}
        </div>
    );
};

export default AddOns;