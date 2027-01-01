
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
    Plus,
    Search,
    RefreshCw,
    Pencil,
    Trash2,
    X,
    Table2,
    CircleAlert,
    Check,
    LayoutGrid,
    Move,
    ChefHat,
    Calculator,
    GripVertical,
    MapPin,
    LoaderCircle,
    Armchair
} from "lucide-react";
import InventoryBar from "../../components/InventoryBar/InventoryBar";
import "../../pages-css/TablesManagement.css";

const API_BASE_URL =
    import.meta.env.VITE_API_URL ||
    `${window.location.protocol}//${window.location.hostname}:3000`;

const LAYOUT_STORAGE_KEY = "chatabs-table-floor-layout-v1";
const DEFAULT_CAPACITY = 4;
const MIN_CAPACITY = 1;
const MAX_CAPACITY = 100;
const MAX_DESCRIPTION_LENGTH = 255;

const clamp = (value, min, max) =>
    Math.min(Math.max(value, min), max);

const getTableRawName = (table) =>
    table?.tableNumber ??
    table?.table_number ??
    table?.name ??
    "";

const getNumericTableValue = (value) => {
    const match = String(value ?? "")
        .trim()
        .match(/^(?:table\s*)?(\d+)$/i);

    if (!match) return null;

    try {
        return BigInt(match[1]);
    } catch {
        return null;
    }
};

const normalizeTableNumber = (value) => {
    const trimmed = String(value ?? "").trim();
    const numericValue = getNumericTableValue(trimmed);

    return numericValue === null
        ? trimmed
        : numericValue.toString();
};

const getTableName = (table) => {
    const value = String(getTableRawName(table)).trim();
    const numericValue = getNumericTableValue(value);

    if (numericValue !== null) {
        return `Table ${numericValue.toString()}`;
    }

    return value || "Unnamed Table";
};

const compareTables = (first, second) => {
    const firstNumber = getNumericTableValue(getTableRawName(first));
    const secondNumber = getNumericTableValue(getTableRawName(second));

    if (firstNumber !== null && secondNumber !== null) {
        if (firstNumber < secondNumber) return -1;
        if (firstNumber > secondNumber) return 1;
    } else if (firstNumber !== null) {
        return -1;
    } else if (secondNumber !== null) {
        return 1;
    }

    const nameComparison = getTableName(first).localeCompare(
        getTableName(second),
        undefined,
        {
            numeric: true,
            sensitivity: "base"
        }
    );

    if (nameComparison !== 0) {
        return nameComparison;
    }

    return String(first.id).localeCompare(
        String(second.id),
        undefined,
        { numeric: true }
    );
};

const getNextTableNumber = (tables) => {
    let highestNumber = 0n;

    tables.forEach((table) => {
        const number = getNumericTableValue(getTableRawName(table));

        if (number !== null && number > highestNumber) {
            highestNumber = number;
        }
    });

    return (highestNumber + 1n).toString();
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

const getSeatLabel = (capacity) => {
    const count = Number(capacity) || DEFAULT_CAPACITY;

    return `${count} ${count === 1 ? "seat" : "seats"}`;
};

const getErrorMessage = async (response) => {
    const data = await response.json().catch(() => ({}));

    return data.message || "Something went wrong. Please try again.";
};

const TablesManagement = () => {
    const [tables, setTables] = useState([]);
    const [tablePositions, setTablePositions] = useState(getInitialLayout);

    const [searchTerm, setSearchTerm] = useState("");

    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);

    const [formOpen, setFormOpen] = useState(false);
    const [formMode, setFormMode] = useState("create");
    const [formTableId, setFormTableId] = useState(null);
    const [formValue, setFormValue] = useState("");
    const [formSeats, setFormSeats] = useState(String(DEFAULT_CAPACITY));
    const [formDescription, setFormDescription] = useState("");
    const [formError, setFormError] = useState("");
    const [saving, setSaving] = useState(false);

    const [deleteTarget, setDeleteTarget] = useState(null);
    const [deleteError, setDeleteError] = useState("");
    const [deleting, setDeleting] = useState(false);

    const [layoutOpen, setLayoutOpen] = useState(false);
    const [activeDrag, setActiveDrag] = useState(null);
    const [dragPreview, setDragPreview] = useState(null);

    const [pageError, setPageError] = useState("");
    const [feedback, setFeedback] = useState(null);

    const canvasRef = useRef(null);
    const tablePoolRef = useRef(null);

    const sortedTables = useMemo(
        () => [...tables].sort(compareTables),
        [tables]
    );

    const nextTableNumber = useMemo(
        () => getNextTableNumber(tables),
        [tables]
    );

    const loadTables = useCallback(async (showLoader = false) => {
        if (showLoader) {
            setLoading(true);
        }

        setPageError("");

        try {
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
        loadTables(true);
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

    const filteredTables = useMemo(() => {
        const search = searchTerm.trim().toLowerCase();

        if (!search) {
            return sortedTables;
        }

        return sortedTables.filter((table) => {
            const name = getTableName(table);
            const description = String(table.description || "");

            return (
                name.toLowerCase().includes(search) ||
                description.toLowerCase().includes(search)
            );
        });
    }, [sortedTables, searchTerm]);

    const placedTables = useMemo(
        () =>
            sortedTables.filter((table) =>
                Boolean(tablePositions[String(table.id)])
            ),
        [sortedTables, tablePositions]
    );

    const unplacedTables = useMemo(
        () =>
            sortedTables.filter(
                (table) => !tablePositions[String(table.id)]
            ),
        [sortedTables, tablePositions]
    );

    const closeAllModals = useCallback(() => {
        if (saving || deleting) return;

        setFormOpen(false);
        setDeleteTarget(null);
        setLayoutOpen(false);
        setActiveDrag(null);
        setDragPreview(null);
        setFormError("");
        setDeleteError("");
    }, [saving, deleting]);

    useEffect(() => {
        const modalOpen = formOpen || Boolean(deleteTarget) || layoutOpen;

        if (!modalOpen) return;

        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";

        return () => {
            document.body.style.overflow = previousOverflow;
        };
    }, [formOpen, deleteTarget, layoutOpen]);

    useEffect(() => {
        const modalOpen = formOpen || Boolean(deleteTarget) || layoutOpen;

        if (!modalOpen) return;

        const handleKeyDown = (event) => {
            if (event.key === "Escape") {
                closeAllModals();
            }
        };

        window.addEventListener("keydown", handleKeyDown);

        return () => {
            window.removeEventListener("keydown", handleKeyDown);
        };
    }, [formOpen, deleteTarget, layoutOpen, closeAllModals]);

    const handleRefresh = () => {
        setRefreshing(true);
        loadTables();
    };

    const openCreateModal = () => {
        setFormMode("create");
        setFormTableId(null);
        setFormValue(nextTableNumber);
        setFormSeats(String(DEFAULT_CAPACITY));
        setFormDescription("");
        setFormError("");
        setFeedback(null);
        setFormOpen(true);
    };

    const openEditModal = (table) => {
        setFormMode("edit");
        setFormTableId(String(table.id));
        setFormValue(String(getTableRawName(table)));
        setFormSeats(String(table.capacity ?? DEFAULT_CAPACITY));
        setFormDescription(String(table.description ?? ""));
        setFormError("");
        setFeedback(null);
        setFormOpen(true);
    };

    const closeFormModal = () => {
        if (saving) return;

        setFormOpen(false);
        setFormError("");
    };

    const handleSaveTable = async (event) => {
        event.preventDefault();

        const trimmedValue = formValue.trim();
        const normalizedTableNumber = normalizeTableNumber(trimmedValue);
        const trimmedDescription = formDescription.trim();
        const capacity = Number(formSeats);
        const isEditing = formMode === "edit";

        if (!trimmedValue) {
            setFormError("Please enter a table number or name.");
            return;
        }

        if (trimmedValue.length > 30) {
            setFormError("Table name cannot exceed 30 characters.");
            return;
        }

        if (
            !Number.isInteger(capacity) ||
            capacity < MIN_CAPACITY ||
            capacity > MAX_CAPACITY
        ) {
            setFormError(
                `Seat count must be a whole number between ${MIN_CAPACITY} and ${MAX_CAPACITY}.`
            );
            return;
        }

        if (trimmedDescription.length > MAX_DESCRIPTION_LENGTH) {
            setFormError(
                `Description cannot exceed ${MAX_DESCRIPTION_LENGTH} characters.`
            );
            return;
        }

        const duplicateTable = tables.some((table) => {
            if (
                isEditing &&
                String(table.id) === String(formTableId)
            ) {
                return false;
            }

            const existingNumber = normalizeTableNumber(
                getTableRawName(table)
            );

            return (
                existingNumber.toLowerCase() ===
                normalizedTableNumber.toLowerCase()
            );
        });

        if (duplicateTable) {
            setFormError(
                "A table with that number or name already exists."
            );
            return;
        }

        setSaving(true);
        setFormError("");
        setFeedback(null);

        const url = isEditing
            ? `${API_BASE_URL}/api/tables/${encodeURIComponent(formTableId)}`
            : `${API_BASE_URL}/api/tables`;

        try {
            const response = await fetch(url, {
                method: isEditing ? "PUT" : "POST",
                credentials: "include",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    tableNumber: normalizedTableNumber,
                    capacity,
                    description: trimmedDescription || null
                })
            });

            if (!response.ok) {
                throw new Error(await getErrorMessage(response));
            }

            const data = await response.json();

            setFormOpen(false);

            setFeedback({
                type: "success",
                message:
                    data.message ||
                    (isEditing
                        ? "Table updated successfully."
                        : "Table created successfully.")
            });

            await loadTables();
        } catch (error) {
            console.error("Failed to save table:", error);

            setFormError(
                error.message || "Unable to save the table."
            );
        } finally {
            setSaving(false);
        }
    };

    const openDeleteModal = (table) => {
        setDeleteTarget(table);
        setDeleteError("");
        setFeedback(null);
    };

    const handleDeleteTable = async () => {
        if (!deleteTarget || deleting) return;

        setDeleting(true);
        setDeleteError("");

        try {
            const response = await fetch(
                `${API_BASE_URL}/api/tables/${encodeURIComponent(deleteTarget.id)}`,
                {
                    method: "DELETE",
                    credentials: "include"
                }
            );

            if (!response.ok) {
                throw new Error(await getErrorMessage(response));
            }

            const data = await response.json();
            const deletedId = String(deleteTarget.id);

            setTablePositions((current) => {
                const next = { ...current };
                delete next[deletedId];
                return next;
            });

            setDeleteTarget(null);

            setFeedback({
                type: "success",
                message: data.message || "Table deleted successfully."
            });

            await loadTables();
        } catch (error) {
            console.error("Failed to delete table:", error);

            setDeleteError(
                error.message || "Unable to delete the table."
            );
        } finally {
            setDeleting(false);
        }
    };

    const openLayoutModal = () => {
        setFeedback(null);
        setLayoutOpen(true);
    };

    const closeLayoutModal = () => {
        setLayoutOpen(false);
        setActiveDrag(null);
        setDragPreview(null);
    };

    const handlePointerDown = (event, tableId, source) => {
        if (event.button !== 0) return;

        event.preventDefault();

        setActiveDrag({
            id: String(tableId),
            source,
            pointerId: event.pointerId
        });

        setDragPreview(null);
    };

    useEffect(() => {
        if (!activeDrag || !layoutOpen) return;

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

            const x =
                ((event.clientX - bounds.left) / bounds.width) * 100;

            const y =
                ((event.clientY - bounds.top) / bounds.height) * 100;

            setDragPreview({
                id: activeDrag.id,
                x: clamp(x, 7, 93),
                y: clamp(y, 32, 92)
            });
        };

        const handlePointerUp = (event) => {
            if (event.pointerId !== activeDrag.pointerId) return;

            const canvas = canvasRef.current;
            const pool = tablePoolRef.current;

            const canvasBounds = canvas?.getBoundingClientRect();
            const poolBounds = pool?.getBoundingClientRect();

            const insideCanvas =
                canvasBounds &&
                event.clientX >= canvasBounds.left &&
                event.clientX <= canvasBounds.right &&
                event.clientY >= canvasBounds.top &&
                event.clientY <= canvasBounds.bottom;

            const insidePool =
                poolBounds &&
                event.clientX >= poolBounds.left &&
                event.clientX <= poolBounds.right &&
                event.clientY >= poolBounds.top &&
                event.clientY <= poolBounds.bottom;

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
                insidePool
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
    }, [activeDrag, layoutOpen]);

    const renderModals = () => {
        if (!formOpen && !deleteTarget && !layoutOpen) {
            return null;
        }

        return createPortal(
            <div className="chatabs-tables-modal-root">
                {formOpen && (
                    <div
                        className="chatabs-tables-modal-overlay chatabs-tables-form-overlay"
                        onMouseDown={(event) => {
                            if (event.target === event.currentTarget) {
                                closeFormModal();
                            }
                        }}
                    >
                        <section
                            className="chatabs-tables-form-modal"
                            role="dialog"
                            aria-modal="true"
                            aria-labelledby="chatabs-tables-form-title"
                        >
                            <header className="chatabs-tables-modal-header">
                                <div className="chatabs-tables-modal-heading">
                                    <div className="chatabs-tables-modal-icon">
                                        <Table2 size={21} />
                                    </div>

                                    <div>
                                        <span>TABLE MANAGEMENT</span>

                                        <h2 id="chatabs-tables-form-title">
                                            {formMode === "edit"
                                                ? "Edit table"
                                                : "Add a table"}
                                        </h2>
                                    </div>
                                </div>

                                <button
                                    type="button"
                                    className="chatabs-tables-close-button"
                                    onClick={closeFormModal}
                                    disabled={saving}
                                    aria-label="Close dialog"
                                >
                                    <X size={19} />
                                </button>
                            </header>

                            <form
                                className="chatabs-tables-form"
                                onSubmit={handleSaveTable}
                            >
                                <p className="chatabs-tables-form-intro">
                                    {formMode === "edit"
                                        ? "Update the table details and seating capacity. Existing order history will be preserved."
                                        : "Add a dining table and configure its seating capacity and description."}
                                </p>

                                <div className="chatabs-tables-form-field">
                                    <label htmlFor="chatabs-table-number">
                                        Table name or number
                                    </label>

                                    <input
                                        id="chatabs-table-number"
                                        type="text"
                                        placeholder="e.g. 1, 2, VIP"
                                        value={formValue}
                                        onChange={(event) =>
                                            setFormValue(event.target.value)
                                        }
                                        maxLength={30}
                                        autoFocus
                                        disabled={saving}
                                    />

                                    <small className="chatabs-tables-field-hint">
                                        {formMode === "create"
                                            ? `Suggested next number: Table ${nextTableNumber}. You can still enter a custom name.`
                                            : "Numeric table names are automatically standardized when saved."}
                                    </small>
                                </div>

                                <div className="chatabs-tables-form-field">
                                    <label htmlFor="chatabs-table-seats">
                                        Number of seats
                                    </label>

                                    <div className="chatabs-tables-seats-input">
                                        <input
                                            id="chatabs-table-seats"
                                            type="number"
                                            min={MIN_CAPACITY}
                                            max={MAX_CAPACITY}
                                            step={1}
                                            value={formSeats}
                                            onChange={(event) =>
                                                setFormSeats(event.target.value)
                                            }
                                            disabled={saving}
                                        />

                                        <span>
                                            <Armchair size={16} />
                                            Seats
                                        </span>
                                    </div>

                                    <small className="chatabs-tables-field-hint">
                                        Set the maximum number of guests this
                                        table can accommodate.
                                    </small>
                                </div>

                                <div className="chatabs-tables-form-field">
                                    <div className="chatabs-tables-description-label">
                                        <label htmlFor="chatabs-table-description">
                                            Description
                                            <span>Optional</span>
                                        </label>

                                        <small>
                                            {formDescription.length}/255
                                        </small>
                                    </div>

                                    <textarea
                                        id="chatabs-table-description"
                                        placeholder="e.g. Near the entrance, beside the window, family dining area..."
                                        value={formDescription}
                                        onChange={(event) =>
                                            setFormDescription(event.target.value)
                                        }
                                        maxLength={MAX_DESCRIPTION_LENGTH}
                                        rows={3}
                                        disabled={saving}
                                    />

                                    <small className="chatabs-tables-field-hint">
                                        Add a location or identifying detail
                                        to help staff recognize this table.
                                    </small>
                                </div>

                                {formError && (
                                    <div
                                        className="chatabs-tables-modal-error"
                                        role="alert"
                                    >
                                        <CircleAlert size={16} />
                                        <span>{formError}</span>
                                    </div>
                                )}

                                <footer className="chatabs-tables-modal-actions">
                                    <button
                                        type="button"
                                        className="chatabs-tables-button secondary"
                                        onClick={closeFormModal}
                                        disabled={saving}
                                    >
                                        Cancel
                                    </button>

                                    <button
                                        type="submit"
                                        className="chatabs-tables-button primary"
                                        disabled={saving || !formValue.trim()}
                                    >
                                        {saving ? (
                                            <>
                                                <LoaderCircle
                                                    size={16}
                                                    className="chatabs-tables-spinning"
                                                />
                                                Saving...
                                            </>
                                        ) : (
                                            <>
                                                <Check size={16} />
                                                {formMode === "edit"
                                                    ? "Save changes"
                                                    : "Add table"}
                                            </>
                                        )}
                                    </button>
                                </footer>
                            </form>
                        </section>
                    </div>
                )}

                {deleteTarget && (
                    <div
                        className="chatabs-tables-modal-overlay chatabs-tables-delete-overlay"
                        onMouseDown={(event) => {
                            if (
                                event.target === event.currentTarget &&
                                !deleting
                            ) {
                                setDeleteTarget(null);
                                setDeleteError("");
                            }
                        }}
                    >
                        <section
                            className="chatabs-tables-delete-modal"
                            role="alertdialog"
                            aria-modal="true"
                            aria-labelledby="chatabs-tables-delete-title"
                        >
                            <button
                                type="button"
                                className="chatabs-tables-close-button"
                                onClick={() => {
                                    if (!deleting) {
                                        setDeleteTarget(null);
                                        setDeleteError("");
                                    }
                                }}
                                disabled={deleting}
                                aria-label="Close dialog"
                            >
                                <X size={19} />
                            </button>

                            <div className="chatabs-tables-delete-icon">
                                <Trash2 size={22} />
                            </div>

                            <h2 id="chatabs-tables-delete-title">
                                Delete {getTableName(deleteTarget)}?
                            </h2>

                            <p>
                                This will permanently remove this table
                                from your registered tables.
                            </p>

                            <p className="chatabs-tables-delete-note">
                                Tables linked to existing orders cannot be
                                deleted, to protect your order history.
                            </p>

                            {deleteError && (
                                <div
                                    className="chatabs-tables-modal-error"
                                    role="alert"
                                >
                                    <CircleAlert size={16} />
                                    <span>{deleteError}</span>
                                </div>
                            )}

                            <footer className="chatabs-tables-modal-actions">
                                <button
                                    type="button"
                                    className="chatabs-tables-button secondary"
                                    onClick={() => {
                                        setDeleteTarget(null);
                                        setDeleteError("");
                                    }}
                                    disabled={deleting}
                                >
                                    Cancel
                                </button>

                                <button
                                    type="button"
                                    className="chatabs-tables-button danger"
                                    onClick={handleDeleteTable}
                                    disabled={deleting}
                                >
                                    {deleting ? (
                                        <>
                                            <LoaderCircle
                                                size={16}
                                                className="chatabs-tables-spinning"
                                            />
                                            Deleting...
                                        </>
                                    ) : (
                                        <>
                                            <Trash2 size={16} />
                                            Delete table
                                        </>
                                    )}
                                </button>
                            </footer>
                        </section>
                    </div>
                )}

                {layoutOpen && (
                    <div
                        className="chatabs-tables-modal-overlay chatabs-tables-layout-overlay"
                        onMouseDown={(event) => {
                            if (event.target === event.currentTarget) {
                                closeLayoutModal();
                            }
                        }}
                    >
                        <section
                            className="chatabs-tables-layout-modal"
                            role="dialog"
                            aria-modal="true"
                            aria-labelledby="chatabs-tables-layout-title"
                        >
                            <header className="chatabs-tables-layout-modal-header">
                                <div className="chatabs-tables-modal-heading">
                                    <div className="chatabs-tables-modal-icon">
                                        <LayoutGrid size={21} />
                                    </div>

                                    <div>
                                        <span>RESTAURANT SETUP</span>

                                        <h2 id="chatabs-tables-layout-title">
                                            Dining area layout
                                        </h2>

                                        <p>
                                            Arrange your tables to match your
                                            restaurant's physical layout.
                                        </p>
                                    </div>
                                </div>

                                <button
                                    type="button"
                                    className="chatabs-tables-close-button"
                                    onClick={closeLayoutModal}
                                    aria-label="Close layout editor"
                                >
                                    <X size={19} />
                                </button>
                            </header>

                            <div className="chatabs-tables-layout-content">
                                <aside
                                    className="chatabs-tables-layout-pool"
                                    ref={tablePoolRef}
                                >
                                    <div className="chatabs-tables-layout-pool-heading">
                                        <div>
                                            <h3>Registered tables</h3>
                                            <p>Drag tables onto the floor.</p>
                                        </div>

                                        <span>
                                            {unplacedTables.length}
                                        </span>
                                    </div>

                                    <div className="chatabs-tables-layout-pool-content">
                                        {unplacedTables.length > 0 ? (
                                            unplacedTables.map((table) => {
                                                const id = String(table.id);

                                                return (
                                                    <button
                                                        type="button"
                                                        key={id}
                                                        className={`chatabs-layout-pool-item ${
                                                            activeDrag?.id === id
                                                                ? "dragging"
                                                                : ""
                                                        }`}
                                                        onPointerDown={(event) =>
                                                            handlePointerDown(
                                                                event,
                                                                id,
                                                                "pool"
                                                            )
                                                        }
                                                        title={`Drag ${getTableName(table)} into the dining area`}
                                                    >
                                                        <span className="chatabs-layout-pool-icon">
                                                            <Table2 size={18} />
                                                        </span>

                                                        <span>
                                                            <strong>
                                                                {getTableName(table)}
                                                            </strong>
                                                            <small>
                                                                {getSeatLabel(table.capacity)}
                                                            </small>
                                                        </span>

                                                        <GripVertical size={16} />
                                                    </button>
                                                );
                                            })
                                        ) : (
                                            <div className="chatabs-layout-pool-empty">
                                                <Check size={22} />
                                                <strong>
                                                    All tables placed
                                                </strong>
                                                <span>
                                                    Drag a placed table here
                                                    to remove it from the layout.
                                                </span>
                                            </div>
                                        )}
                                    </div>

                                    <div className="chatabs-tables-layout-pool-footer">
                                        <Move size={15} />
                                        <span>
                                            Drag a placed table back here to
                                            remove its position.
                                        </span>
                                    </div>
                                </aside>

                                <div className="chatabs-tables-layout-workspace">
                                    <div className="chatabs-tables-layout-canvas-header">
                                        <div>
                                            <strong>Floor arrangement</strong>
                                            <span>
                                                {placedTables.length} of {tables.length} placed
                                            </span>
                                        </div>

                                        <button
                                            type="button"
                                            className="chatabs-tables-reset-button"
                                            onClick={() =>
                                                setTablePositions({})
                                            }
                                            disabled={placedTables.length === 0}
                                        >
                                            Reset positions
                                        </button>
                                    </div>

                                    <div
                                        className={`chatabs-tables-layout-canvas ${
                                            activeDrag ? "dragging-active" : ""
                                        }`}
                                        ref={canvasRef}
                                    >
                                        <div className="chatabs-tables-canvas-label">
                                            <MapPin size={13} />
                                            RESTAURANT FLOOR
                                        </div>

                                        <div className="chatabs-tables-fixed-zones">
                                            <div className="chatabs-tables-fixed-zone">
                                                <span>
                                                    <ChefHat size={19} />
                                                </span>

                                                <div>
                                                    <strong>Cooking Area</strong>
                                                    <small>Fixed facility</small>
                                                </div>
                                            </div>

                                            <div className="chatabs-tables-fixed-zone">
                                                <span>
                                                    <Calculator size={19} />
                                                </span>

                                                <div>
                                                    <strong>Cashier / POS</strong>
                                                    <small>Fixed facility</small>
                                                </div>
                                            </div>
                                        </div>

                                        {placedTables.map((table) => {
                                            const id = String(table.id);
                                            const position = tablePositions[id];

                                            return (
                                                <button
                                                    type="button"
                                                    key={id}
                                                    className={`chatabs-tables-layout-node ${
                                                        activeDrag?.id === id
                                                            ? "dragging"
                                                            : ""
                                                    }`}
                                                    style={{
                                                        left: `${position.x}%`,
                                                        top: `${position.y}%`
                                                    }}
                                                    onPointerDown={(event) =>
                                                        handlePointerDown(
                                                            event,
                                                            id,
                                                            "canvas"
                                                        )
                                                    }
                                                    title={`Drag ${getTableName(table)} to reposition`}
                                                >
                                                    <Table2 size={21} />
                                                    <strong>
                                                        {getTableName(table)}
                                                    </strong>
                                                    <GripVertical size={13} />
                                                </button>
                                            );
                                        })}

                                        {dragPreview && (
                                            <div
                                                className="chatabs-tables-drag-preview"
                                                style={{
                                                    left: `${dragPreview.x}%`,
                                                    top: `${dragPreview.y}%`
                                                }}
                                            >
                                                <Table2 size={21} />
                                            </div>
                                        )}

                                        {!loading && tables.length === 0 && (
                                            <div className="chatabs-tables-canvas-empty">
                                                <Table2 size={29} />
                                                <strong>No tables registered</strong>
                                                <span>
                                                    Add tables from the main
                                                    management page first.
                                                </span>
                                            </div>
                                        )}

                                        {tables.length > 0 &&
                                            placedTables.length === 0 && (
                                                <div className="chatabs-tables-canvas-empty">
                                                    <Move size={27} />
                                                    <strong>
                                                        Your floor is ready
                                                    </strong>
                                                    <span>
                                                        Drag registered tables
                                                        from the left panel.
                                                    </span>
                                                </div>
                                            )}
                                    </div>

                                    <div className="chatabs-tables-layout-footer">
                                        <span>
                                            <i className="layout-legend-table" />
                                            Dining table
                                        </span>

                                        <span>
                                            <i className="layout-legend-fixed" />
                                            Fixed facility
                                        </span>

                                        <small>
                                            Positions are saved automatically
                                            in this browser.
                                        </small>
                                    </div>
                                </div>
                            </div>
                        </section>
                    </div>
                )}
            </div>,
            document.body
        );
    };

    return (
        <div className="chatabs-tables-layout">
            <InventoryBar activePage="Tables" />

            <main className="chatabs-tables-page">
                <div className="chatabs-tables-container">
                    <header className="chatabs-tables-page-header">
                        <div className="chatabs-tables-heading">
                            <span className="chatabs-tables-eyebrow">
                                INVENTORY MANAGEMENT
                            </span>

                            <h1>Restaurant Tables</h1>

                            <p>
                                Manage table names, seating capacity, and
                                restaurant details.
                            </p>

                            <div className="chatabs-tables-header-count">
                                <Table2 size={15} />
                                {tables.length} registered{" "}
                                {tables.length === 1 ? "table" : "tables"}
                            </div>
                        </div>

                        <div className="chatabs-tables-header-actions">
                            <button
                                type="button"
                                className="chatabs-tables-button secondary"
                                onClick={openLayoutModal}
                            >
                                <LayoutGrid size={17} />
                                Arrange Layout
                            </button>

                            <button
                                type="button"
                                className="chatabs-tables-button primary"
                                onClick={openCreateModal}
                            >
                                <Plus size={18} />
                                Add Table
                            </button>
                        </div>
                    </header>

                    {feedback && (
                        <div
                            className={`chatabs-tables-feedback ${feedback.type}`}
                            role="status"
                        >
                            {feedback.type === "success" ? (
                                <Check size={17} />
                            ) : (
                                <CircleAlert size={17} />
                            )}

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

                    <section className="chatabs-tables-list-panel">
                        <div className="chatabs-tables-list-header">
                            <div>
                                <h2>Registered tables</h2>
                                <p>
                                    Manage your dining spaces and their
                                    seating details.
                                </p>
                            </div>

                            <span className="chatabs-tables-record-count">
                                {filteredTables.length} of {tables.length}
                            </span>
                        </div>

                        <div className="chatabs-tables-toolbar">
                            <div className="chatabs-tables-search">
                                <Search size={17} />

                                <input
                                    type="search"
                                    placeholder="Search table name or description..."
                                    value={searchTerm}
                                    onChange={(event) =>
                                        setSearchTerm(event.target.value)
                                    }
                                />

                                {searchTerm && (
                                    <button
                                        type="button"
                                        onClick={() => setSearchTerm("")}
                                        aria-label="Clear search"
                                    >
                                        <X size={15} />
                                    </button>
                                )}
                            </div>

                            <button
                                type="button"
                                className="chatabs-tables-refresh"
                                onClick={handleRefresh}
                                disabled={refreshing}
                                title="Refresh tables"
                            >
                                <RefreshCw
                                    size={16}
                                    className={
                                        refreshing
                                            ? "chatabs-tables-spinning"
                                            : ""
                                    }
                                />
                                <span>
                                    {refreshing ? "Refreshing..." : "Refresh"}
                                </span>
                            </button>
                        </div>

                        {pageError ? (
                            <div className="chatabs-tables-state">
                                <CircleAlert size={25} />
                                <strong>Unable to load tables</strong>
                                <p>{pageError}</p>

                                <button
                                    type="button"
                                    className="chatabs-tables-button secondary"
                                    onClick={() => loadTables(true)}
                                >
                                    <RefreshCw size={15} />
                                    Try again
                                </button>
                            </div>
                        ) : loading ? (
                            <div className="chatabs-tables-state">
                                <RefreshCw
                                    size={23}
                                    className="chatabs-tables-spinning"
                                />
                                <span>Loading registered tables...</span>
                            </div>
                        ) : filteredTables.length === 0 ? (
                            <div className="chatabs-tables-state">
                                <div className="chatabs-tables-empty-icon">
                                    <Table2 size={26} />
                                </div>

                                <strong>
                                    {searchTerm
                                        ? "No matching tables"
                                        : "No tables registered yet"}
                                </strong>

                                <p>
                                    {searchTerm
                                        ? "Try another search term."
                                        : "Start by adding your restaurant's first dining table."}
                                </p>

                                {!searchTerm && (
                                    <button
                                        type="button"
                                        className="chatabs-tables-button primary"
                                        onClick={openCreateModal}
                                    >
                                        <Plus size={16} />
                                        Add your first table
                                    </button>
                                )}
                            </div>
                        ) : (
                            <div className="chatabs-tables-table-wrapper">
                                <table className="chatabs-tables-table">
                                    <thead>
                                        <tr>
                                            <th>TABLE</th>
                                            <th>SEATS</th>
                                            <th>DESCRIPTION</th>
                                            <th className="actions-heading">
                                                ACTIONS
                                            </th>
                                        </tr>
                                    </thead>

                                    <tbody>
                                        {filteredTables.map((table) => {
                                            const id = String(table.id);

                                            return (
                                                <tr key={id}>
                                                    <td>
                                                        <div className="chatabs-tables-identity">
                                                            <div className="chatabs-tables-row-icon">
                                                                <Table2 size={19} />
                                                            </div>

                                                            <div>
                                                                <strong>
                                                                    {getTableName(table)}
                                                                </strong>

                                                                <span>
                                                                    Table ID #{id}
                                                                </span>
                                                            </div>
                                                        </div>
                                                    </td>

                                                    <td>
                                                        <span className="chatabs-tables-capacity">
                                                            <Armchair size={16} />
                                                            {getSeatLabel(table.capacity)}
                                                        </span>
                                                    </td>

                                                    <td>
                                                        <span
                                                            className={`chatabs-tables-description-cell ${
                                                                table.description
                                                                    ? ""
                                                                    : "empty"
                                                            }`}
                                                            title={
                                                                table.description ||
                                                                "No description added"
                                                            }
                                                        >
                                                            {table.description ||
                                                                "No description added"}
                                                        </span>
                                                    </td>

                                                    <td>
                                                        <div className="chatabs-tables-row-actions">
                                                            <button
                                                                type="button"
                                                                className="chatabs-tables-icon-button"
                                                                onClick={() =>
                                                                    openEditModal(table)
                                                                }
                                                                aria-label={`Edit ${getTableName(table)}`}
                                                                title="Edit table"
                                                            >
                                                                <Pencil size={15} />
                                                            </button>

                                                            <button
                                                                type="button"
                                                                className="chatabs-tables-icon-button delete"
                                                                onClick={() =>
                                                                    openDeleteModal(table)
                                                                }
                                                                aria-label={`Delete ${getTableName(table)}`}
                                                                title="Delete table"
                                                            >
                                                                <Trash2 size={15} />
                                                            </button>
                                                        </div>
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>
                        )}

                        <footer className="chatabs-tables-list-footer">
                            <span>
                                Showing {filteredTables.length} of {tables.length}{" "}
                                {tables.length === 1 ? "table" : "tables"}
                            </span>

                            <span>
                                Table details are shared with the POS system.
                            </span>
                        </footer>
                    </section>

                    <div className="chatabs-tables-page-note">
                        <span>
                            <CircleAlert size={15} />
                        </span>

                        <p>
                            Tables connected to existing order history cannot
                            be deleted. You can rename them and update their
                            seating details without affecting previous
                            transactions.
                        </p>
                    </div>
                </div>
            </main>

            {renderModals()}
        </div>
    );
};

export default TablesManagement;
