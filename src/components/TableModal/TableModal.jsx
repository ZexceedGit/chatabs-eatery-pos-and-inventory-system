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

        if (
            ["true", "1", "yes", "available", "open", "vacant"].includes(
                normalized
            )
        ) {
            return true;
        }

        if (
            [
                "false",
                "0",
                "no",
                "occupied",
                "reserved",
                "unavailable",
                "busy",
                "inactive"
            ].includes(normalized)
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
            setActiveTableId(
                getSelectionIdentifier(selectedTableId)
            );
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

    const selectableTables = tableList
        .map((table, index) => ({
            table,
            id: getTableIdentifier(table, index)
        }))
        .filter(({ table }) => isTableSelectable(table));

    const selectedEntry = selectableTables.find(
        ({ id }) => id === activeTableId
    );

    const selectedTable = selectedEntry?.table ?? null;

    const handleConfirm = () => {
        if (!selectedTable) return;

        onConfirm?.(selectedTable);
        onClose?.();
    };

    const tableCount = selectableTables.length;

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
                    <div className="chatabs-table-modal-heading">
                        <span className="chatabs-table-modal-eyebrow">
                            DINE-IN
                        </span>

                        <h2 id="chatabs-table-modal-title">
                            Choose a table
                        </h2>

                        <p>
                            Select where this order will be served.
                        </p>
                    </div>

                    <div className="chatabs-table-header-actions">
                        <span className="chatabs-table-count">
                            {tableCount} {tableCount === 1 ? "table" : "tables"}
                        </span>

                        <button
                            type="button"
                            className="chatabs-table-modal-close"
                            onClick={onClose}
                            aria-label="Close table selection"
                        >
                            <X size={18} />
                        </button>
                    </div>
                </header>

                <div className="chatabs-table-modal-body">
                    {selectableTables.length > 0 ? (
                        <div className="chatabs-table-grid">
                            {selectableTables.map(({ table, id }) => {
                                const selected = activeTableId === id;

                                return (
                                    <button
                                        type="button"
                                        key={id}
                                        className={[
                                            "chatabs-table-option",
                                            selected ? "selected" : ""
                                        ].filter(Boolean).join(" ")}
                                        onClick={() => setActiveTableId(id)}
                                        aria-pressed={selected}
                                        aria-label={`Select ${getTableName(table)}`}
                                    >
                                        <span className="chatabs-table-option-name">
                                            {getTableName(table)}
                                        </span>

                                        <span className="chatabs-table-option-indicator">
                                            {selected && (
                                                <Check
                                                    size={13}
                                                    strokeWidth={2.6}
                                                />
                                            )}
                                        </span>
                                    </button>
                                );
                            })}
                        </div>
                    ) : (
                        <div className="chatabs-table-empty">
                            <strong>No tables available</strong>
                            <span>
                                There are currently no tables to select.
                            </span>
                        </div>
                    )}
                </div>

                <footer className="chatabs-table-modal-footer">
                    <div
                        className={[
                            "chatabs-table-selection",
                            selectedTable ? "has-selection" : "is-empty"
                        ].join(" ")}
                    >
                        <span className="chatabs-table-selection-indicator">
                            {selectedTable && <Check size={12} strokeWidth={2.7} />}
                        </span>

                        <div className="chatabs-table-selection-content">
                            <span className="chatabs-table-selection-label">
                                {selectedTable
                                    ? "Selected for this order"
                                    : "Your selection"}
                            </span>

                            <strong>
                                {selectedTable
                                    ? getTableName(selectedTable)
                                    : "Choose a table"}
                            </strong>
                        </div>
                    </div>

                    <div className="chatabs-table-modal-actions">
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
                    </div>
                </footer>
            </section>
        </div>
    );
};

export default TableModal;