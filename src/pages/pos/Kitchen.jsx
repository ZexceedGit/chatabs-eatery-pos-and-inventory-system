import { useCallback, useEffect, useRef, useState } from "react";
import "../../pages-css/Kitchen.css";
import POSBar from "../../components/POSBar/POSBar";
import {
  Table2,
  ShoppingBag,
  Bike,
  Check,
  RefreshCw,
  AlertCircle,
  ChefHat,
  X,
} from "lucide-react";

const API_BASE_URL =
  import.meta.env.VITE_API_URL ||
  `${window.location.protocol}//${window.location.hostname}:3000`;

const getSourceIcon = (order) => {
  if (order.orderType === "dine_in") return Table2;
  if (order.orderType === "delivery") return Bike;
  return ShoppingBag;
};

const getSourceLabel = (order) => {
  if (order.orderType === "dine_in") return "Dine-in";
  if (order.orderType === "delivery") return "Delivery";
  return "Takeout";
};

const formatQuantity = (quantity) => {
  const value = Number(quantity) || 0;

  return Number.isInteger(value)
    ? value
    : value.toFixed(3).replace(/0+$/, "").replace(/\.$/, "");
};

const getElapsedMilliseconds = (createdAt, currentTime) => {
  if (!createdAt) return null;

  const dateValue =
    typeof createdAt === "string"
      ? createdAt.replace(" ", "T")
      : createdAt;

  const createdTime = new Date(dateValue).getTime();

  if (Number.isNaN(createdTime)) return null;

  return Math.max(0, currentTime - createdTime);
};

const getElapsedTime = (createdAt, currentTime) => {
  const elapsedMilliseconds = getElapsedMilliseconds(
    createdAt,
    currentTime
  );

  if (elapsedMilliseconds === null) return "Just now";

  const totalSeconds = Math.floor(elapsedMilliseconds / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  if (hours > 0) {
    return `${hours}h ${String(minutes).padStart(2, "0")}m ${String(
      seconds
    ).padStart(2, "0")}s`;
  }

  if (minutes > 0) {
    return `${minutes}m ${String(seconds).padStart(2, "0")}s`;
  }

  return `${seconds}s`;
};

const getWaitingTimeState = (createdAt, currentTime) => {
  const elapsedMilliseconds = getElapsedMilliseconds(
    createdAt,
    currentTime
  );

  if (elapsedMilliseconds === null) return "fresh";
  if (elapsedMilliseconds < 10 * 60 * 1000) return "fresh";
  if (elapsedMilliseconds < 20 * 60 * 1000) return "warning";

  return "delayed";
};

const splitExtraItems = (value) => {
  const items = [];
  let current = "";
  let parenthesisDepth = 0;

  for (const character of value) {
    if (character === "(") {
      parenthesisDepth += 1;
    } else if (character === ")") {
      parenthesisDepth = Math.max(0, parenthesisDepth - 1);
    }

    if (character === "," && parenthesisDepth === 0) {
      if (current.trim()) items.push(current.trim());
      current = "";
    } else {
      current += character;
    }
  }

  if (current.trim()) items.push(current.trim());

  return items;
};

const parseKitchenInstructions = (rawNotes) => {
  const instructions = {
    extras: [],
    note: [],
    fallback: [],
  };

  if (!rawNotes) return instructions;

  let currentSection = "fallback";
  const lines = String(rawNotes).split(/\r?\n/);

  for (const line of lines) {
    const trimmedLine = line.trim();

    if (!trimmedLine) continue;

    const extrasMatch = trimmedLine.match(/^Extras:\s*(.*)$/i);
    const noteMatch = trimmedLine.match(/^Kitchen note:\s*(.*)$/i);

    if (extrasMatch) {
      currentSection = "extras";
      instructions.extras.push(
        ...splitExtraItems(extrasMatch[1])
      );
      continue;
    }

    if (noteMatch) {
      currentSection = "note";

      if (noteMatch[1].trim()) {
        instructions.note.push(noteMatch[1].trim());
      }

      continue;
    }

    if (currentSection === "extras") {
      instructions.extras.push(...splitExtraItems(trimmedLine));
    } else if (currentSection === "note") {
      instructions.note.push(trimmedLine);
    } else {
      instructions.fallback.push(trimmedLine);
    }
  }

  return instructions;
};

const Kitchen = () => {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [processingOrders, setProcessingOrders] = useState({});
  const [checkedItems, setCheckedItems] = useState({});
  const [confirmingOrderId, setConfirmingOrderId] = useState(null);
  const [completedOrderId, setCompletedOrderId] = useState(null);
  const [exitingOrderIds, setExitingOrderIds] = useState({});
  const [error, setError] = useState("");
  const [currentTime, setCurrentTime] = useState(() => Date.now());

  const processingOrderIds = useRef(new Set());
  const ordersRef = useRef([]);

  const fetchOrders = useCallback(async (showRefreshing = false) => {
    try {
      if (showRefreshing) setRefreshing(true);

      const response = await fetch(`${API_BASE_URL}/api/orders/kitchen`, {
        method: "GET",
        credentials: "include",
      });

      const result = await response.json();

      if (!response.ok || result.success === false) {
        throw new Error(
          result.message || "Unable to load kitchen orders."
        );
      }

      const activeOrders = (
        Array.isArray(result.orders) ? result.orders : []
      )
        .filter((order) =>
          ["new", "preparing"].includes(order.status)
        );

      const activeIds = new Set(
        activeOrders.map((order) => String(order.id))
      );

      const ordersBeingProcessed = ordersRef.current.filter(
        (order) =>
          processingOrderIds.current.has(order.id) &&
          !activeIds.has(String(order.id))
      );

      const visibleOrders = [
        ...activeOrders,
        ...ordersBeingProcessed,
      ].sort((first, second) => {
        const firstTime = new Date(
          String(first.createdAt || "").replace(" ", "T")
        ).getTime();

        const secondTime = new Date(
          String(second.createdAt || "").replace(" ", "T")
        ).getTime();

        return (
          (Number.isNaN(firstTime) ? 0 : firstTime) -
          (Number.isNaN(secondTime) ? 0 : secondTime)
        );
      });

      ordersRef.current = visibleOrders;
      setOrders(visibleOrders);

      setConfirmingOrderId((current) =>
        current &&
        visibleOrders.some(
          (order) => String(order.id) === String(current)
        )
          ? current
          : null
      );

      setError("");
    } catch (err) {
      setError(err.message || "Unable to connect to the server.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchOrders();

    const interval = window.setInterval(() => {
      fetchOrders();
    }, 12000);

    return () => window.clearInterval(interval);
  }, [fetchOrders]);

  useEffect(() => {
    const interval = window.setInterval(() => {
      setCurrentTime(Date.now());
    }, 1000);

    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    if (!confirmingOrderId) return;

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        setConfirmingOrderId(null);
      }
    };

    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [confirmingOrderId]);

  const toggleItemChecked = (orderId, itemKey) => {
    setCheckedItems((current) => {
      const updated = { ...current };
      const orderItems = { ...(updated[orderId] || {}) };

      if (orderItems[itemKey]) {
        delete orderItems[itemKey];
      } else {
        orderItems[itemKey] = true;
      }

      if (Object.keys(orderItems).length > 0) {
        updated[orderId] = orderItems;
      } else {
        delete updated[orderId];
      }

      return updated;
    });
  };

  const markOrderDone = async (order) => {
    if (processingOrderIds.current.has(order.id)) return;

    processingOrderIds.current.add(order.id);
    setConfirmingOrderId(null);

    setProcessingOrders((current) => ({
      ...current,
      [order.id]: true,
    }));

    setError("");

    let actionError = "";
    let completedSuccessfully = false;

    try {
      const actions =
        order.status === "new"
          ? ["start", "ready"]
          : order.status === "preparing"
            ? ["ready"]
            : [];

      if (actions.length === 0) {
        throw new Error(
          "This order has already been updated. Refresh the tickets."
        );
      }

      for (const action of actions) {
        const response = await fetch(
          `${API_BASE_URL}/api/orders/${order.id}/kitchen-status`,
          {
            method: "PATCH",
            headers: {
              "Content-Type": "application/json",
            },
            credentials: "include",
            body: JSON.stringify({ action }),
          }
        );

        const result = await response.json();

        if (!response.ok || result.success === false) {
          throw new Error(
            result.message || "Unable to complete this order."
          );
        }
      }

      setCompletedOrderId(order.id);

      await new Promise((resolve) => {
        window.setTimeout(resolve, 650);
      });

      setExitingOrderIds((current) => ({
        ...current,
        [order.id]: true,
      }));

      await new Promise((resolve) => {
        window.setTimeout(resolve, 480);
      });

      completedSuccessfully = true;
    } catch (err) {
      actionError = err.message || "Unable to complete this order.";
    } finally {
      processingOrderIds.current.delete(order.id);

      setProcessingOrders((current) => {
        const updated = { ...current };
        delete updated[order.id];
        return updated;
      });

      setCompletedOrderId(null);

      setExitingOrderIds((current) => {
        const updated = { ...current };
        delete updated[order.id];
        return updated;
      });
    }

    if (completedSuccessfully) {
      setOrders((current) => {
        const updated = current.filter(
          (currentOrder) =>
            String(currentOrder.id) !== String(order.id)
        );

        ordersRef.current = updated;

        return updated;
      });

      setCheckedItems((current) => {
        const updated = { ...current };
        delete updated[order.id];
        return updated;
      });
    }

    await fetchOrders();

    if (actionError) {
      setError(actionError);
    }
  };

  const confirmingOrder = orders.find(
    (order) => String(order.id) === String(confirmingOrderId)
  );

  return (
    <div className="pos-kitchen-layout">
      <POSBar />

      <main className="pos-kitchen-page">
        <header className="pos-kitchen-header">
          <div className="pos-kitchen-heading">
            <span className="pos-kitchen-eyebrow">
              KITCHEN DISPLAY SYSTEM
            </span>

            <h1>Kitchen</h1>

            <p>Incoming orders for preparation.</p>
          </div>

          <div className="pos-kitchen-header-actions">
            <div
              className="pos-kitchen-active-count"
              aria-label={`${orders.length} active orders`}
            >
              <strong>{orders.length}</strong>
              <span>ACTIVE</span>
            </div>

            <button
              type="button"
              className="pos-kitchen-refresh"
              onClick={() => fetchOrders(true)}
              disabled={refreshing || loading}
            >
              <RefreshCw
                size={15}
                className={refreshing ? "pos-kitchen-spinning" : ""}
              />
              Refresh
            </button>
          </div>
        </header>

        {error && (
          <div className="pos-kitchen-error">
            <AlertCircle size={17} />
            <span>{error}</span>

            <button
              type="button"
              onClick={() => fetchOrders(true)}
            >
              Retry
            </button>
          </div>
        )}

        <section className="pos-kitchen-rail-section">
          {loading ? (
            <div className="pos-kitchen-empty">
              <RefreshCw
                size={23}
                className="pos-kitchen-spinning"
              />
              <strong>Loading orders</strong>
              <span>Retrieving incoming kitchen orders.</span>
            </div>
          ) : orders.length > 0 ? (
            <div className="pos-kitchen-ticket-rail">
              {orders.map((order) => {
                const SourceIcon = getSourceIcon(order);
                const isProcessing = Boolean(processingOrders[order.id]);
                const isExiting = Boolean(exitingOrderIds[order.id]);

                const items = Array.isArray(order.items)
                  ? order.items
                  : [];

                const customerName =
                  typeof order.customerName === "string"
                    ? order.customerName.trim()
                    : "";

                const waitingState = getWaitingTimeState(
                  order.createdAt,
                  currentTime
                );

                const elapsedTime = getElapsedTime(
                  order.createdAt,
                  currentTime
                );

                return (
                  <article
                    className={`pos-kitchen-ticket ${
                      isExiting ? "pos-kitchen-ticket-exiting" : ""
                    }`}
                    key={order.id}
                    aria-busy={isProcessing}
                    aria-hidden={isExiting ? "true" : undefined}
                  >
                    <div className="pos-kitchen-ticket-top">
                      <div className="pos-kitchen-ticket-label">
                        <span>KITCHEN ORDER</span>
                      </div>
                    </div>

                    <div className="pos-kitchen-ticket-meta">
                      <div className="pos-kitchen-ticket-source">
                        <SourceIcon size={13} />
                        <strong>{getSourceLabel(order)}</strong>
                      </div>

                      <span
                        className="pos-kitchen-ticket-customer"
                        title={customerName || "Walk-in Customer"}
                      >
                        {customerName || "Walk-in Customer"}
                      </span>
                    </div>

                    <div
                      className={`pos-kitchen-ticket-elapsed pos-kitchen-wait-${waitingState}`}
                      aria-label={`Waiting for ${elapsedTime}`}
                    >
                      <span className="pos-kitchen-wait-indicator" />

                      <span className="pos-kitchen-wait-label">
                        Waiting
                      </span>

                      <strong>{elapsedTime}</strong>
                    </div>

                    <div className="pos-kitchen-ticket-divider">
                      <span>ITEMS</span>
                    </div>

                    <div className="pos-kitchen-ticket-items">
                      {items.map((item, itemIndex) => {
                        const instructions = parseKitchenInstructions(
                          item.notes
                        );

                        const itemKey = String(item.id ?? itemIndex);
                        const itemName = item.name || "Unnamed item";

                        const isItemChecked = Boolean(
                          checkedItems[order.id]?.[itemKey]
                        );

                        return (
                          <div
                            className={`pos-kitchen-ticket-item ${
                              isItemChecked
                                ? "pos-kitchen-ticket-item-checked"
                                : ""
                            }`}
                            key={item.id ?? `${order.id}-${itemIndex}`}
                          >
                            <button
                              type="button"
                              className={`pos-kitchen-ticket-item-row ${
                                isItemChecked
                                  ? "pos-kitchen-ticket-item-row-checked"
                                  : ""
                              }`}
                              onClick={() =>
                                toggleItemChecked(order.id, itemKey)
                              }
                              disabled={isProcessing}
                              aria-pressed={isItemChecked}
                              aria-label={`${
                                isItemChecked ? "Unmark" : "Mark"
                              } ${itemName} as prepared`}
                              title={
                                isItemChecked
                                  ? "Click to undo prepared status"
                                  : "Click when this item is prepared"
                              }
                            >
                              <strong className="pos-kitchen-ticket-quantity">
                                {formatQuantity(item.quantity)}×
                              </strong>

                              <span className="pos-kitchen-ticket-item-name">
                                {itemName}
                              </span>

                              {isItemChecked && (
                                <span className="pos-kitchen-ticket-item-check">
                                  <Check size={14} strokeWidth={2.8} />
                                </span>
                              )}
                            </button>

                            {item.notes && (
                              <div className="pos-kitchen-ticket-instructions">
                                {instructions.extras.length > 0 && (
                                  <div className="pos-kitchen-ticket-instruction-group">
                                    <span className="pos-kitchen-ticket-instruction-label">
                                      EXTRAS
                                    </span>

                                    <div className="pos-kitchen-ticket-extra-list">
                                      {instructions.extras.map(
                                        (extra, extraIndex) => (
                                          <div
                                            className="pos-kitchen-ticket-extra"
                                            key={`${extra}-${extraIndex}`}
                                          >
                                            <span>{extra}</span>
                                          </div>
                                        )
                                      )}
                                    </div>
                                  </div>
                                )}

                                {instructions.note.length > 0 && (
                                  <div className="pos-kitchen-ticket-instruction-group">
                                    <span className="pos-kitchen-ticket-instruction-label">
                                      KITCHEN NOTE
                                    </span>

                                    <p>
                                      {instructions.note.join("\n")}
                                    </p>
                                  </div>
                                )}

                                {instructions.fallback.length > 0 && (
                                  <div className="pos-kitchen-ticket-instruction-group">
                                    <span className="pos-kitchen-ticket-instruction-label">
                                      SPECIAL INSTRUCTIONS
                                    </span>

                                    <p>
                                      {instructions.fallback.join("\n")}
                                    </p>
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}

                      {items.length === 0 && (
                        <span className="pos-kitchen-no-items">
                          No order items.
                        </span>
                      )}
                    </div>

                    <div className="pos-kitchen-ticket-bottom">
                      <div className="pos-kitchen-ticket-tear">
                        <span />
                        <span />
                      </div>

                      <button
                        type="button"
                        className="pos-kitchen-done"
                        onClick={() => setConfirmingOrderId(order.id)}
                        disabled={isProcessing || isExiting}
                        aria-label="Mark order as done"
                      >
                        <Check size={17} strokeWidth={2.5} />
                        DONE
                      </button>
                    </div>

                    {completedOrderId === order.id && (
                      <div
                        className="pos-kitchen-completion-overlay"
                        role="status"
                        aria-live="polite"
                      >
                        <div className="pos-kitchen-completion-icon">
                          <Check size={25} strokeWidth={2.5} />
                        </div>

                        <strong>Order completed</strong>
                        <span>Ready for the server</span>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="pos-kitchen-empty pos-kitchen-empty-board">
              <div className="pos-kitchen-empty-icon">
                <ChefHat size={28} />
              </div>

              <strong>All caught up!</strong>

              <span>
                There are no pending kitchen orders right now.
                New orders will appear here automatically.
              </span>
            </div>
          )}
        </section>
      </main>

      {confirmingOrder && (
        <div
          className="pos-kitchen-confirm-overlay"
          onClick={() => setConfirmingOrderId(null)}
        >
          <section
            className="pos-kitchen-confirm-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="pos-kitchen-confirm-title"
            onClick={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              className="pos-kitchen-confirm-close"
              onClick={() => setConfirmingOrderId(null)}
              aria-label="Close confirmation"
            >
              <X size={18} />
            </button>

            <div className="pos-kitchen-confirm-icon">
              <Check size={23} strokeWidth={2.5} />
            </div>

            <h2 id="pos-kitchen-confirm-title">
              Mark this order as ready?
            </h2>

            <p>
              Confirm that all items have been prepared before sending
              this order to the server.
            </p>

            <div className="pos-kitchen-confirm-modal-actions">
              <button
                type="button"
                className="pos-kitchen-confirm-modal-cancel"
                onClick={() => setConfirmingOrderId(null)}
              >
                Cancel
              </button>

              <button
                type="button"
                className="pos-kitchen-confirm-modal-submit"
                onClick={() => markOrderDone(confirmingOrder)}
              >
                <Check size={15} />
                Confirm Ready
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
};

export default Kitchen;