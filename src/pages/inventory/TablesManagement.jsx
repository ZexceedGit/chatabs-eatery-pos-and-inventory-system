
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
    Plus,
    Search,
    RefreshCw,
    Pencil,
    Trash2,
    X,
    Table2,
    CircleAlert,
    GripVertical,
    Check,
    ChefHat,
    Calculator,
    Move,
    LayoutGrid
} from "lucide-react";
import InventoryBar from "../../components/InventoryBar/InventoryBar";
import "../../pages-css/TablesManagement.css";

const API_BASE_URL =
    import.meta.env.VITE_API_URL ||
    `${window.location.protocol}//${window.location.hostname}:3000`;

const LAYOUT_STORAGE_KEY = "chatabs-table-floor-layout-v1";

const clamp = (value, min, max) => {
    return Math.min(Math.max(value, min), max);
};

const getInitialLayout = () => {
    try {
        const saved = localStorage.getItem(LAYOUT_STORAGE_KEY);
        const parsed = saved ? JSON.parse(saved) : {};

        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
            return {};
        }

        return Object.fromEntries(
            Object.entries(parsed)
                .filter(([, position]) =>
                    position &&
                    Number.isFinite(position.x) &&
                    Number.isFinite(position.y)
                )
                .map(([id, position]) => [
                    id,
                    {
                        x: clamp(position.x, 7, 93),
                        y: clamp(position.y, 32, 92)
                    }
                ])
        );
    } catch {
        return {};
    }
};

const getTableName = (table) => {
    const value = String(
        table.tableNumber ?? table.name ?? ""
    ).trim();

    if (/^\d+$/.test(value)) {
        return `Table ${value}`;
    }

    return value || "Unnamed Table";
};

const getErrorMessage = async (response) => {
    const data = await response.json().catch(() => ({}));

    return data.message || "Something went wrong. Please try again.";
};

const TablesManagement = () => {
    const [tables, setTables] = useState([]);
    const [tablePositions, setTablePositions] = useState(getInitialLayout);

    const [searchTerm, setSearchTerm] = useState("");
    const [createValue, setCreateValue] = useState("");

    const [editingId, setEditingId] = useState(null);
    const [editingValue, setEditingValue] = useState("");

    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [creating, setCreating] = useState(false);
    const [savingId, setSavingId] = useState(null);
    const [deletingId, setDeletingId] = useState(null);

    const [pageError, setPageError] = useState("");
    const [actionError, setActionError] = useState("");
    const [feedback, setFeedback] = useState(null);

    const [activeDrag, setActiveDrag] = useState(null);
    const [dragPreview, setDragPreview] = useState(null);

    const canvasRef = useRef(null);
    const tableListRef = useRef(null);

    const loadTables = useCallback(async () => {
        try {
            setPageError("");

            const response = await fetch(`${API_BASE_URL}/api/tables`, {
                method: "GET",
                credentials: "include"
            });

            if (!response.ok) {
                throw new Error(await getErrorMessage(response));
            }

            const data = await response.json();

            const fetchedTables = Array.isArray(data.tables)
                ? data.tables
                : [];

            setTables(fetchedTables);

            const validIds = new Set(
                fetchedTables.map((table) => String(table.id))
            );

            setTablePositions((current) => {
                const next = {};

                Object.entries(current).forEach(([id, position]) => {
                    if (validIds.has(id)) {
                        next[id] = {
                            x: clamp(position.x, 7, 93),
                            y: clamp(position.y, 32, 92)
                        };
                    }
                });

                return next;
            });
        } catch (error) {
            console.error("Failed to load restaurant tables:", error);

            setPageError(
                error.message || "Unable to load restaurant tables."
            );
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, []);

    useEffect(() => {
        loadTables();
    }, [loadTables]);

    useEffect(() => {
        try {
            localStorage.setItem(
                LAYOUT_STORAGE_KEY,
                JSON.stringify(tablePositions)
            );
        } catch (error) {
            console.error("Unable to save table layout:", error);
        }
    }, [tablePositions]);

    const placedTables = useMemo(() => {
        return tables.filter(
            (table) => Boolean(tablePositions[String(table.id)])
        );
    }, [tables, tablePositions]);

    const unplacedCount = tables.length - placedTables.length;

    const filteredTables = useMemo(() => {
        const search = searchTerm.trim().toLowerCase();

        if (!search) return tables;

        return tables.filter((table) =>
            getTableName(table).toLowerCase().includes(search)
        );
    }, [tables, searchTerm]);

    const handleRefresh = () => {
        setRefreshing(true);
        loadTables();
    };

    const handleCreate = async (event) => {
        event.preventDefault();

        const trimmedValue = createValue.trim();

        if (!trimmedValue) return;

        if (trimmedValue.length > 30) {
            setActionError("Table name cannot exceed 30 characters.");
            return;
        }

        setCreating(true);
        setActionError("");
        setFeedback(null);

        try {
            const response = await fetch(`${API_BASE_URL}/api/tables`, {
                method: "POST",
                credentials: "include",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    tableNumber: trimmedValue
                })
            });

            if (!response.ok) {
                throw new Error(await getErrorMessage(response));
            }

            const data = await response.json();

            setCreateValue("");
            setFeedback({
                type: "success",
                message: data.message || "Table created successfully."
            });

            await loadTables();
        } catch (error) {
            console.error("Failed to create table:", error);
            setActionError(error.message || "Failed to create table.");
        } finally {
            setCreating(false);
        }
    };

    const startEditing = (table) => {
        setEditingId(String(table.id));
        setEditingValue(String(table.tableNumber ?? ""));
        setActionError("");
    };

    const cancelEditing = () => {
        setEditingId(null);
        setEditingValue("");
        setActionError("");
    };

    const handleEditSave = async (event, table) => {
        event.preventDefault();

        const trimmedValue = editingValue.trim();

        if (!trimmedValue) {
            setActionError("Please enter a table number or name.");
            return;
        }

        if (trimmedValue.length > 30) {
            setActionError("Table name cannot exceed 30 characters.");
            return;
        }

        setSavingId(String(table.id));
        setActionError("");
        setFeedback(null);

        try {
            const response = await fetch(
                `${API_BASE_URL}/api/tables/${encodeURIComponent(table.id)}`,
                {
                    method: "PUT",
                    credentials: "include",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify({
                        tableNumber: trimmedValue
                    })
                }
            );

            if (!response.ok) {
                throw new Error(await getErrorMessage(response));
            }

            const data = await response.json();

            setEditingId(null);
            setEditingValue("");

            setFeedback({
                type: "success",
                message: data.message || "Table updated successfully."
            });

            await loadTables();
        } catch (error) {
            console.error("Failed to update table:", error);
            setActionError(error.message || "Failed to update table.");
        } finally {
            setSavingId(null);
        }
    };

    const handleDelete = async (table) => {
        const confirmed = window.confirm(
            `Delete ${getTableName(table)}?\n\nTables with existing order history cannot be deleted.`
        );

        if (!confirmed) return;

        setDeletingId(String(table.id));
        setFeedback(null);
        setActionError("");

        try {
            const response = await fetch(
                `${API_BASE_URL}/api/tables/${encodeURIComponent(table.id)}`,
                {
                    method: "DELETE",
                    credentials: "include"
                }
            );

            if (!response.ok) {
                throw new Error(await getErrorMessage(response));
            }

            const data = await response.json();

            if (editingId === String(table.id)) {
                cancelEditing();
            }

            setFeedback({
                type: "success",
                message: data.message || "Table deleted successfully."
            });

            await loadTables();
        } catch (error) {
            console.error("Failed to delete table:", error);

            setFeedback({
                type: "error",
                message: error.message || "Failed to delete table."
            });
        } finally {
            setDeletingId(null);
        }
    };

    const handlePointerDown = (event, tableId, source) => {
        if (event.button !== 0) return;

        if (event.target.closest?.("button, input")) return;

        event.preventDefault();

        setActiveDrag({
            id: String(tableId),
            source,
            pointerId: event.pointerId
        });

        setDragPreview(null);
    };

    useEffect(() => {
        if (!activeDrag) return;

        const handlePointerMove = (event) => {
            if (event.pointerId !== activeDrag.pointerId) return;

            const canvas = canvasRef.current;

            if (!canvas) return;

            const bounds = canvas.getBoundingClientRect();

            const insideCanvas =
                event.clientX >= bounds.left &&
                event.clientX <= bounds.right &&
                event.clientY >= bounds.top &&
                event.clientY <= bounds.bottom;

            if (!insideCanvas) {
                setDragPreview(null);
                return;
            }

            const x = ((event.clientX - bounds.left) / bounds.width) * 100;
            const y = ((event.clientY - bounds.top) / bounds.height) * 100;

            setDragPreview({
                id: activeDrag.id,
                x: clamp(x, 7, 93),
                y: clamp(y, 32, 92)
            });
        };

        const handlePointerUp = (event) => {
            if (event.pointerId !== activeDrag.pointerId) return;

            const canvas = canvasRef.current;
            const tableList = tableListRef.current;

            const canvasBounds = canvas?.getBoundingClientRect();
            const listBounds = tableList?.getBoundingClientRect();

            const insideCanvas =
                canvasBounds &&
                event.clientX >= canvasBounds.left &&
                event.clientX <= canvasBounds.right &&
                event.clientY >= canvasBounds.top &&
                event.clientY <= canvasBounds.bottom;

            const insideList =
                listBounds &&
                event.clientX >= listBounds.left &&
                event.clientX <= listBounds.right &&
                event.clientY >= listBounds.top &&
                event.clientY <= listBounds.bottom;

            if (insideCanvas && canvasBounds) {
                const x =
                    ((event.clientX - canvasBounds.left) /
                        canvasBounds.width) *
                    100;

                const y =
                    ((event.clientY - canvasBounds.top) /
                        canvasBounds.height) *
                    100;

                setTablePositions((current) => ({
                    ...current,
                    [activeDrag.id]: {
                        x: clamp(x, 7, 93),
                        y: clamp(y, 32, 92)
                    }
                }));
            } else if (
                activeDrag.source === "canvas" &&
                insideList
            ) {
                setTablePositions((current) => {
                    const next = { ...current };
                    delete next[activeDrag.id];
                    return next;
                });
            }

            setActiveDrag(null);
            setDragPreview(null);
        };

        const handlePointerCancel = (event) => {
            if (event.pointerId !== activeDrag.pointerId) return;

            setActiveDrag(null);
            setDragPreview(null);
        };

        window.addEventListener("pointermove", handlePointerMove);
        window.addEventListener("pointerup", handlePointerUp);
        window.addEventListener("pointercancel", handlePointerCancel);

        return () => {
            window.removeEventListener("pointermove", handlePointerMove);
            window.removeEventListener("pointerup", handlePointerUp);
            window.removeEventListener("pointercancel", handlePointerCancel);
        };
    }, [activeDrag]);

    const renderTableListItem = (table) => {
        const id = String(table.id);
        const isEditing = editingId === id;
        const isPlaced = Boolean(tablePositions[id]);
        const isDragging = activeDrag?.id === id;

        return (
            <div
                className={`chatabs-table-list-item ${
                    isDragging ? "dragging" : ""
                } ${isPlaced ? "placed" : ""}`}
                key={table.id}
            >
                <div
                    className="chatabs-table-drag-handle"
                    onPointerDown={(event) =>
                        handlePointerDown(event, table.id, "list")
                    }
                    title="Drag table into the dining area"
                >
                    <GripVertical size={18} />
                </div>

                {isEditing ? (
                    <form
                        className="chatabs-table-edit-form"
                        onSubmit={(event) => handleEditSave(event, table)}
                    >
                        <input
                            type="text"
                            value={editingValue}
                            onChange={(event) =>
                                setEditingValue(event.target.value)
                            }
                            maxLength={30}
                            autoFocus
                            disabled={savingId === id}
                        />

                        <button
                            type="submit"
                            className="chatabs-table-icon-button save"
                            disabled={savingId === id}
                            title="Save changes"
                        >
                            {savingId === id ? (
                                <RefreshCw
                                    size={15}
                                    className="chatabs-table-spinning"
                                />
                            ) : (
                                <Check size={16} />
                            )}
                        </button>

                        <button
                            type="button"
                            className="chatabs-table-icon-button"
                            onClick={cancelEditing}
                            disabled={savingId === id}
                            title="Cancel editing"
                        >
                            <X size={15} />
                        </button>
                    </form>
                ) : (
                    <>
                        <div className="chatabs-table-list-icon">
                            <Table2 size={18} />
                        </div>

                        <div className="chatabs-table-list-info">
                            <strong>{getTableName(table)}</strong>

                            <span>
                                {isPlaced ? "On dining layout" : "Not placed"}
                            </span>
                        </div>

                        <div className="chatabs-table-list-actions">
                            <button
                                type="button"
                                className="chatabs-table-icon-button"
                                onClick={() => startEditing(table)}
                                title="Edit table"
                                aria-label={`Edit ${getTableName(table)}`}
                            >
                                <Pencil size={14} />
                            </button>

                            <button
                                type="button"
                                className="chatabs-table-icon-button delete"
                                onClick={() => handleDelete(table)}
                                disabled={
                                    deletingId === id ||
                                    activeDrag?.id === id
                                }
                                title="Delete table"
                                aria-label={`Delete ${getTableName(table)}`}
                            >
                                {deletingId === id ? (
                                    <RefreshCw
                                        size={14}
                                        className="chatabs-table-spinning"
                                    />
                                ) : (
                                    <Trash2 size={14} />
                                )}
                            </button>
                        </div>
                    </>
                )}
            </div>
        );
    };

    return (
        <div className="chatabs-table-management">
            <InventoryBar activePage="Tables" />

            <main className="chatabs-table-management-main">
                <header className="chatabs-table-management-header">
                    <div>
                        <span className="chatabs-table-management-eyebrow">
                            INVENTORY MANAGEMENT
                        </span>

                        <h1>Table Management</h1>

                        <p>
                            Arrange your restaurant layout and manage
                            registered tables.
                        </p>
                    </div>

                    <div className="chatabs-table-header-summary">
                        <Table2 size={18} />
                        <span>
                            {tables.length}{" "}
                            {tables.length === 1 ? "table" : "tables"}
                        </span>
                    </div>
                </header>

                {feedback && (
                    <div
                        className={`chatabs-table-feedback ${feedback.type}`}
                        role="status"
                    >
                        <span>{feedback.message}</span>

                        <button
                            type="button"
                            onClick={() => setFeedback(null)}
                            aria-label="Dismiss notification"
                        >
                            <X size={16} />
                        </button>
                    </div>
                )}

                <div className="chatabs-table-workspace">
                    <aside
                        className={`chatabs-table-list-panel ${
                            activeDrag?.source === "canvas"
                                ? "receiving-drag"
                                : ""
                        }`}
                        ref={tableListRef}
                    >
                        <div className="chatabs-table-list-header">
                            <div>
                                <h2>Tables</h2>
                                <p>
                                    Manage and arrange your tables.
                                </p>
                            </div>

                            <span className="chatabs-table-list-count">
                                {tables.length}
                            </span>
                        </div>

                        <form
                            className="chatabs-table-add-form"
                            onSubmit={handleCreate}
                        >
                            <input
                                type="text"
                                placeholder="New table name or number..."
                                value={createValue}
                                onChange={(event) =>
                                    setCreateValue(event.target.value)
                                }
                                maxLength={30}
                                disabled={creating}
                            />

                            <button
                                type="submit"
                                disabled={!createValue.trim() || creating}
                                aria-label="Add table"
                            >
                                {creating ? (
                                    <RefreshCw
                                        size={17}
                                        className="chatabs-table-spinning"
                                    />
                                ) : (
                                    <Plus size={18} />
                                )}
                            </button>
                        </form>

                        {actionError && (
                            <div className="chatabs-table-action-error">
                                <CircleAlert size={15} />
                                <span>{actionError}</span>
                            </div>
                        )}

                        <div className="chatabs-table-list-toolbar">
                            <div className="chatabs-table-search">
                                <Search size={15} />

                                <input
                                    type="search"
                                    placeholder="Search tables..."
                                    value={searchTerm}
                                    onChange={(event) =>
                                        setSearchTerm(event.target.value)
                                    }
                                />
                            </div>
                        </div>

                        <div className="chatabs-table-list-content">
                            {pageError && (
                                <div className="chatabs-table-list-error">
                                    <CircleAlert size={20} />
                                    <p>{pageError}</p>

                                    <button
                                        type="button"
                                        onClick={handleRefresh}
                                    >
                                        Try Again
                                    </button>
                                </div>
                            )}

                            {!pageError && loading && (
                                <div className="chatabs-table-list-loading">
                                    <RefreshCw
                                        size={18}
                                        className="chatabs-table-spinning"
                                    />
                                    Loading tables...
                                </div>
                            )}

                            {!pageError &&
                                !loading &&
                                filteredTables.length > 0 && (
                                    <div className="chatabs-table-list">
                                        {filteredTables.map(renderTableListItem)}
                                    </div>
                                )}

                            {!pageError &&
                                !loading &&
                                filteredTables.length === 0 && (
                                    <div className="chatabs-table-list-empty">
                                        <Table2 size={25} />

                                        <strong>
                                            {searchTerm
                                                ? "No matching tables"
                                                : "No tables yet"}
                                        </strong>

                                        <span>
                                            {searchTerm
                                                ? "Try another search."
                                                : "Add your first table above."}
                                        </span>
                                    </div>
                                )}
                        </div>

                        <div className="chatabs-table-list-footer">
                            <Move size={15} />
                            <span>
                                Drag a table to the dining area. Drag it back
                                here to remove its placement.
                            </span>
                        </div>
                    </aside>

                    <section className="chatabs-table-floor-panel">
                        <div className="chatabs-table-floor-header">
                            <div>
                                <div className="chatabs-table-floor-title">
                                    <span className="chatabs-table-floor-title-icon">
                                        <LayoutGrid size={18} />
                                    </span>

                                    <h2>Dining Area Layout</h2>
                                </div>

                                <p>
                                    Arrange tables to match the physical
                                    layout of your restaurant.
                                </p>
                            </div>

                            <div className="chatabs-table-floor-count">
                                <span>{placedTables.length}</span>
                                <span> / </span>
                                <span>{tables.length} placed</span>
                            </div>
                        </div>

                        <div className="chatabs-table-floor-instructions">
                            <Move size={15} />

                            <span>
                                Drag tables to position them. Cooking Area
                                and Cashier are fixed.
                            </span>

                            <button
                                type="button"
                                onClick={() => {
                                    if (placedTables.length === 0) return;

                                    if (
                                        window.confirm(
                                            "Clear all table positions? Your registered tables will not be deleted."
                                        )
                                    ) {
                                        setTablePositions({});
                                    }
                                }}
                                disabled={placedTables.length === 0}
                            >
                                Reset Layout
                            </button>
                        </div>

                        <div
                            className={`chatabs-table-canvas ${
                                activeDrag ? "dragging-active" : ""
                            }`}
                            ref={canvasRef}
                        >
                            <div className="chatabs-table-canvas-label">
                                <span>RESTAURANT FLOOR PLAN</span>
                                <span>LAYOUT VIEW</span>
                            </div>

                            <div className="chatabs-table-fixed-zones">
                                <div className="chatabs-table-fixed-zone kitchen">
                                    <div className="chatabs-table-fixed-icon">
                                        <ChefHat size={21} />
                                    </div>

                                    <div>
                                        <strong>Cooking Area</strong>
                                        <span>Fixed area</span>
                                    </div>
                                </div>

                                <div className="chatabs-table-fixed-zone cashier">
                                    <div className="chatabs-table-fixed-icon">
                                        <Calculator size={21} />
                                    </div>

                                    <div>
                                        <strong>Cashier / POS</strong>
                                        <span>Fixed area</span>
                                    </div>
                                </div>
                            </div>

                            {placedTables.map((table) => {
                                const id = String(table.id);
                                const position = tablePositions[id];
                                const isDragging = activeDrag?.id === id;

                                return (
                                    <div
                                        key={table.id}
                                        className={`chatabs-table-floor-item ${
                                            isDragging ? "dragging" : ""
                                        }`}
                                        style={{
                                            left: `${position.x}%`,
                                            top: `${position.y}%`
                                        }}
                                        onPointerDown={(event) =>
                                            handlePointerDown(
                                                event,
                                                table.id,
                                                "canvas"
                                            )
                                        }
                                        title={`Drag ${getTableName(table)} to reposition`}
                                    >
                                        <div className="chatabs-table-floor-icon">
                                            <Table2 size={23} />
                                        </div>

                                        <span>
                                            {getTableName(table)}
                                        </span>

                                        <GripVertical
                                            size={13}
                                            className="chatabs-table-floor-grip"
                                        />
                                    </div>
                                );
                            })}

                            {dragPreview && (
                                <div
                                    className="chatabs-table-drag-preview"
                                    style={{
                                        left: `${dragPreview.x}%`,
                                        top: `${dragPreview.y}%`
                                    }}
                                >
                                    <Table2 size={23} />
                                </div>
                            )}

                            {!loading &&
                                !pageError &&
                                tables.length === 0 && (
                                    <div className="chatabs-table-canvas-empty">
                                        <div>
                                            <Table2 size={29} />
                                        </div>

                                        <h3>Your dining area is ready</h3>

                                        <p>
                                            Add tables from the left panel
                                            to start arranging your floor plan.
                                        </p>
                                    </div>
                                )}

                            {!loading &&
                                tables.length > 0 &&
                                placedTables.length === 0 && (
                                    <div className="chatabs-table-canvas-empty">
                                        <div>
                                            <Move size={26} />
                                        </div>

                                        <h3>Start arranging your tables</h3>

                                        <p>
                                            Drag a table from the left panel
                                            and place it anywhere in the dining
                                            area.
                                        </p>
                                    </div>
                                )}
                        </div>

                        <div className="chatabs-table-floor-footer">
                            <div className="chatabs-table-floor-legend">
                                <span className="chatabs-table-legend-item">
                                    <span className="legend-dot placed" />
                                    Placed table
                                </span>

                                <span className="chatabs-table-legend-item">
                                    <span className="legend-dot fixed" />
                                    Fixed facility
                                </span>
                            </div>

                            <span>
                                Layout saved automatically in this browser.
                            </span>
                        </div>
                    </section>
                </div>
            </main>
        </div>
    );
};

export default TablesManagement;
