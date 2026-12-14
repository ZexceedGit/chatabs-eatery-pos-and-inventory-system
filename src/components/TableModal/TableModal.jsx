import { useEffect, useRef, useState } from "react";
import { Check, X } from "lucide-react";
import "./TableModal.css";

const getTableIdentifier = (table, index = 0) => {
    return String(
        table.id ??
        table.tableId ??
        table.table_id ??
        table.tableNumber ??
        table.table_number ??
        table.number ??
        table.name ??
        `table-${index}`
    );
};

const getSelectionIdentifier = (value) => {
    if (value && typeof value === "object") {
        return getTableIdentifier(value);
    }

    return value == null ? "" : String(value);
};

const getTableName = (table) => {
    const value =
        table.name ??
        table.tableNumber ??
        table.table_number ??
        table.number ??
        table.table_name;

    if (value == null || !String(value).trim()) {
        return `Table ${table.id ?? ""}`;
    }

    const name = String(value).trim();

    if (/^table\s/i.test(name)) return name;
    if (/^\d+$/.test(name)) return `Table ${name}`;

    return name;
};

const parseBoolean = (value) => {
    if (typeof value === "boolean") return value;
    if (typeof value === "number") return value === 1;

    if (typeof value === "string") {
        const normalized = value.trim().toLowerCase();

        if (["true", "1", "yes", "available", "open", "vacant"].includes(normalized)) {
            return true;
        }

        if (
            ["false", "0", "no", "occupied", "reserved", "unavailable", "busy", "inactive"].includes(
                normalized
            )
        ) {
            return false;
        }
    }

    return null;
};

const getTableStatus = (table) => {
    return String(
        table.status ??
        table.tableStatus ??
        table.table_status ??
        ""
    ).trim().toLowerCase();
};

const isTableSelectable = (table) => {
    if (!table) return false;

    const reserved = parseBoolean(
        table.isReserved ?? table.is_reserved
    );

    if (reserved === true) return false;

    const active = parseBoolean(
        table.isActive ?? table.is_active
    );

    if (active === false) return false;

    const status = getTableStatus(table);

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

const isTableOccupied = (table) => {
    if (!table) return false;

    const status = getTableStatus(table);

    if (
        ["occupied", "busy", "in_use", "in use"].includes(status)
    ) {
        return true;
    }

    const occupied = parseBoolean(
        table.isOccupied ?? table.is_occupied
    );

    if (occupied === true) return true;

    const availability = parseBoolean(
        table.isAvailable ??
        table.is_available ??
        table.available
    );

    return availability === false;
};

const getTableStateLabel = (table) => {
    if (getTableStatus(table) === "reserved") {
        return "Reserved";
    }

    if (!isTableSelectable(table)) {
        return "Unavailable";
    }

    return isTableOccupied(table) ? "Occupied" : "Available";
};

const TableModal = ({
    isOpen,
    tables = [],
    selectedTableId = "",
    onClose,
    onConfirm
}) => {
    const [activeTableId, setActiveTableId] = useState("");
    const closeHandlerRef = useRef(onClose);

    const tableList = Array.isArray(tables) ? tables : [];

    useEffect(() => {
        closeHandlerRef.current = onClose;
    }, [onClose]);

    useEffect(() => {
        if (isOpen) {
            setActiveTableId(getSelectionIdentifier(selectedTableId));
        }
    }, [isOpen, selectedTableId]);

    useEffect(() => {
        if (!isOpen) return;

        const previousOverflow = document.body.style.overflow;

        const handleKeyDown = (event) => {
            if (event.key === "Escape") {
                closeHandlerRef.current?.();
            }
        };

        document.body.style.overflow = "hidden";
        document.addEventListener("keydown", handleKeyDown);

        return () => {
            document.body.style.overflow = previousOverflow;
            document.removeEventListener("keydown", handleKeyDown);
        };
    }, [isOpen]);

    if (!isOpen) return null;

    const selectedTable = tableList.find(
        (table, index) =>
            getTableIdentifier(table, index) === activeTableId &&
            isTableSelectable(table)
    );

    const handleConfirm = () => {
        if (!selectedTable) return;

        onConfirm?.(selectedTable);
        onClose?.();
    };

    return (
        <div
            className="chatabs-table-modal-overlay"
            onClick={onClose}
        >
            <section
                className="chatabs-table-modal"
                role="dialog"
                aria-modal="true"
                aria-labelledby="chatabs-table-modal-title"
                onClick={(event) => event.stopPropagation()}
            >
                <header className="chatabs-table-modal-header">
                    <h2 id="chatabs-table-modal-title">
                        Choose a Table
                    </h2>

                    <button
                        type="button"
                        className="chatabs-table-modal-close"
                        onClick={onClose}
                        aria-label="Close table selection"
                    >
                        <X size={18} />
                    </button>
                </header>

                <div className="chatabs-table-modal-body">
                    {tableList.length > 0 ? (
                        <div className="chatabs-table-grid">
                            {tableList.map((table, index) => {
                                const tableId = getTableIdentifier(table, index);
                                const selectable = isTableSelectable(table);
                                const occupied = isTableOccupied(table);
                                const selected = activeTableId === tableId;
                                const statusLabel = getTableStateLabel(table);

                                return (
                                    <button
                                        type="button"
                                        key={tableId}
                                        className={[
                                            "chatabs-table-option",
                                            occupied ? "occupied" : "available",
                                            selected ? "selected" : "",
                                            !selectable ? "disabled" : ""
                                        ].filter(Boolean).join(" ")}
                                        disabled={!selectable}
                                        onClick={() => setActiveTableId(tableId)}
                                        aria-pressed={selected}
                                    >
                                        <span className="chatabs-table-option-name">
                                            {getTableName(table)}
                                        </span>

                                        <span className="chatabs-table-option-status">
                                            <span
                                                className={`chatabs-table-status-dot ${
                                                    occupied ? "occupied" : "available"
                                                }`}
                                            />

                                            {statusLabel}
                                        </span>

                                        {selected && (
                                            <span className="chatabs-table-option-check">
                                                <Check size={12} strokeWidth={2.5} />
                                            </span>
                                        )}
                                    </button>
                                );
                            })}
                        </div>
                    ) : (
                        <div className="chatabs-table-empty">
                            No tables found.
                        </div>
                    )}
                </div>

                <footer className="chatabs-table-modal-footer">
                    <button
                        type="button"
                        className="chatabs-table-cancel-button"
                        onClick={onClose}
                    >
                        Cancel
                    </button>

                    <button
                        type="button"
                        className="chatabs-table-confirm-button"
                        disabled={!selectedTable}
                        onClick={handleConfirm}
                    >
                        Use Table
                    </button>
                </footer>
            </section>
        </div>
    );
};

export default TableModal;