import { useEffect, useState } from "react";
import { Armchair, Check, Users, X } from "lucide-react";
import "./TableModal.css";

const getTableIdentifier = (table, index = 0) => {
    if (table && typeof table === "object") {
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
    }

    return String(table ?? "");
};

const getSelectionIdentifier = (value) => {
    if (value && typeof value === "object") {
        return getTableIdentifier(value);
    }

    return value == null ? "" : String(value);
};

const getTableName = (table) => {
    const value =
        table.tableNumber ??
        table.table_number ??
        table.number ??
        table.table_name ??
        table.name;

    if (value != null && String(value).trim()) {
        const name = String(value).trim();
        return /^table\s/i.test(name) ? name : `Table ${name}`;
    }

    return `Table ${table.id ?? ""}`;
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

const isTableAvailable = (table) => {
    const availability =
        table.isAvailable ??
        table.is_available ??
        table.available;

    const parsedAvailability = parseBoolean(availability);

    if (parsedAvailability !== null) {
        return parsedAvailability;
    }

    const occupied = parseBoolean(
        table.isOccupied ?? table.is_occupied
    );

    if (occupied === true) return false;

    const reserved = parseBoolean(
        table.isReserved ?? table.is_reserved
    );

    if (reserved === true) return false;

    const status = String(
        table.status ??
        table.tableStatus ??
        table.table_status ??
        ""
    ).trim().toLowerCase();

    if (
        ["occupied", "reserved", "unavailable", "busy", "inactive", "in_use", "in use"].includes(
            status
        )
    ) {
        return false;
    }

    return true;
};

const getUnavailableLabel = (table) => {
    const status = String(
        table.status ??
        table.tableStatus ??
        table.table_status ??
        ""
    ).trim().toLowerCase();

    if (status.includes("reserv")) return "Reserved";
    if (status.includes("occup") || status.includes("busy") || status.includes("use")) {
        return "Occupied";
    }

    return "Unavailable";
};

const getTableCapacity = (table) => {
    const capacity =
        table.capacity ??
        table.seats ??
        table.maxGuests ??
        table.max_guests;

    const parsedCapacity = Number(capacity);

    return Number.isFinite(parsedCapacity) && parsedCapacity > 0
        ? parsedCapacity
        : null;
};

const TableModal = ({
    isOpen,
    tables = [],
    selectedTableId = "",
    onClose,
    onConfirm
}) => {
    const [activeTableId, setActiveTableId] = useState("");

    const tableList = Array.isArray(tables) ? tables : [];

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

    const availableCount = tableList.filter(isTableAvailable).length;
    const occupiedCount = tableList.length - availableCount;

    const selectedTableIndex = tableList.findIndex(
        (table, index) =>
            getTableIdentifier(table, index) === activeTableId &&
            isTableAvailable(table)
    );

    const selectedTable =
        selectedTableIndex >= 0
            ? tableList[selectedTableIndex]
            : null;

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
                <div className="chatabs-table-modal-header">
                    <div className="chatabs-table-modal-heading">
                        <div className="chatabs-table-modal-icon">
                            <Armchair size={21} strokeWidth={1.8} />
                        </div>

                        <div>
                            <h2 id="chatabs-table-modal-title">
                                Select a Table
                            </h2>
                            <p>
                                Choose an available table for this order.
                            </p>
                        </div>
                    </div>

                    <button
                        type="button"
                        className="chatabs-table-modal-close"
                        onClick={onClose}
                        aria-label="Close table selection"
                    >
                        <X size={19} />
                    </button>
                </div>

                <div className="chatabs-table-modal-summary">
                    <div className="chatabs-table-summary-item">
                        <span className="chatabs-table-status-dot available" />
                        <span>Available</span>
                        <strong>{availableCount}</strong>
                    </div>

                    <div className="chatabs-table-summary-item">
                        <span className="chatabs-table-status-dot occupied" />
                        <span>Unavailable</span>
                        <strong>{occupiedCount}</strong>
                    </div>
                </div>

                <div className="chatabs-table-modal-body">
                    {tableList.length > 0 ? (
                        <div className="chatabs-table-grid">
                            {tableList.map((table, index) => {
                                const tableId = getTableIdentifier(table, index);
                                const available = isTableAvailable(table);
                                const selected = activeTableId === tableId;
                                const capacity = getTableCapacity(table);

                                return (
                                    <button
                                        type="button"
                                        key={tableId}
                                        className={[
                                            "chatabs-table-option",
                                            available ? "available" : "unavailable",
                                            selected ? "selected" : ""
                                        ].filter(Boolean).join(" ")}
                                        disabled={!available}
                                        onClick={() => setActiveTableId(tableId)}
                                        aria-pressed={selected}
                                    >
                                        <div className="chatabs-table-option-top">
                                            <span
                                                className={`chatabs-table-status-dot ${
                                                    available ? "available" : "occupied"
                                                }`}
                                            />

                                            <span className="chatabs-table-option-status">
                                                {available
                                                    ? "Available"
                                                    : getUnavailableLabel(table)}
                                            </span>

                                            {selected && (
                                                <span className="chatabs-table-option-check">
                                                    <Check size={13} strokeWidth={2.5} />
                                                </span>
                                            )}
                                        </div>

                                        <div className="chatabs-table-option-main">
                                            <div className="chatabs-table-option-icon">
                                                <Armchair size={23} strokeWidth={1.7} />
                                            </div>

                                            <div className="chatabs-table-option-name">
                                                <strong>{getTableName(table)}</strong>

                                                {capacity && (
                                                    <span>
                                                        <Users size={12} />
                                                        {capacity} seats
                                                    </span>
                                                )}
                                            </div>
                                        </div>
                                    </button>
                                );
                            })}
                        </div>
                    ) : (
                        <div className="chatabs-table-empty">
                            <Armchair size={32} strokeWidth={1.5} />
                            <strong>No tables found</strong>
                            <span>There are currently no tables to display.</span>
                        </div>
                    )}
                </div>

                <div className="chatabs-table-modal-footer">
                    <div className="chatabs-table-selection-info">
                        {selectedTable ? (
                            <>
                                <span>Selected table</span>
                                <strong>{getTableName(selectedTable)}</strong>
                            </>
                        ) : (
                            <span>No table selected</span>
                        )}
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
                            Select Table
                            <Check size={16} />
                        </button>
                    </div>
                </div>
            </section>
        </div>
    );
};

export default TableModal;