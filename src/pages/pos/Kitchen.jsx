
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
  ClipboardList,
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

const getElapsedTime = (createdAt) => {
  if (!createdAt) return "Just now";

  const dateValue =
    typeof createdAt === "string"
      ? createdAt.replace(" ", "T")
      : createdAt;

  const createdTime = new Date(dateValue).getTime();

  if (Number.isNaN(createdTime)) return "Just now";

  const elapsedMinutes = Math.max(
    0,
    Math.floor((Date.now() - createdTime) / 60000)
  );

  if (elapsedMinutes < 1) return "Just now";
  if (elapsedMinutes < 60) return `${elapsedMinutes} min`;

  const hours = Math.floor(elapsedMinutes / 60);
  const minutes = elapsedMinutes % 60;

  return minutes > 0
    ? `${hours} hr ${minutes} min`
    : `${hours} hr`;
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
  const [completedOrderId, setCompletedOrderId] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const processingOrderIds = useRef(new Set());

  const fetchOrders = useCallback(async (showRefreshing = false) => {
    try {
      if (showRefreshing) setRefreshing(true);

      const response = await fetch(`${API_BASE_URL}/api/orders/kitchen`, {
        method: "GET",
        credentials: "include",
      });

      const result = await response.json();

      if (!response.ok || result.success === false) {
        throw new Error(result.message || "Unable to load kitchen orders.");
      }

      const activeOrders = (
        Array.isArray(result.orders) ? result.orders : []
      )
        .filter(
          (order) =>
            ["new", "preparing"].includes(order.status) &&
            !processingOrderIds.current.has(order.id)
        )
        .sort((first, second) => {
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

      setOrders(activeOrders);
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

    setProcessingOrders((current) => ({
      ...current,
      [order.id]: true,
    }));

    setError("");
    setNotice("");

    let actionError = "";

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
        window.setTimeout(resolve, 1200);
      });
    } catch (err) {
      actionError = err.message || "Unable to complete this order.";
      setCompletedOrderId(null);
    } finally {
      processingOrderIds.current.delete(order.id);

      setProcessingOrders((current) => {
        const updated = { ...current };
        delete updated[order.id];
        return updated;
      });
    }

    await fetchOrders();

    setCompletedOrderId(null);

    if (actionError) {
      setError(actionError);
    } else {
      setCheckedItems((current) => {
        const updated = { ...current };
        delete updated[order.id];
        return updated;
      });

      setNotice(
        `Order #${order.orderNumber || order.id} completed and sent to the server.`
      );
    }
  };

  return (
    <div className="pos-kitchen-layout">
      <POSBar />

      <main className="pos-kitchen-page">
        <header className="pos-kitchen-header">
          <div>
            <span className="pos-kitchen-eyebrow">
              KITCHEN DISPLAY SYSTEM
            </span>

            <h1>Kitchen</h1>

            <p>Incoming orders for preparation.</p>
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
        </header>

        <div className="pos-kitchen-toolbar">
          <div className="pos-kitchen-toolbar-title">
            <div className="pos-kitchen-toolbar-icon">
              <ClipboardList size={19} />
            </div>

            <div className="pos-kitchen-toolbar-copy">
              <h2>Order Tickets</h2>
              <span>Tap an item to mark it prepared</span>
            </div>
          </div>

          <div
            className="pos-kitchen-toolbar-count"
            aria-label={`${orders.length} active orders`}
            title={`${orders.length} active orders`}
          >
            <strong>{orders.length}</strong>
          </div>
        </div>

        {notice && (
          <div className="pos-kitchen-notice">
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
              <strong>Loading order tickets</strong>
              <span>Retrieving incoming kitchen orders.</span>
            </div>
          ) : orders.length > 0 ? (
            <div className="pos-kitchen-ticket-rail">
              {orders.map((order, index) => {
                const SourceIcon = getSourceIcon(order);
                const isProcessing = Boolean(processingOrders[order.id]);

                const items = Array.isArray(order.items)
                  ? order.items
                  : [];

                const customerName =
                  typeof order.customerName === "string"
                    ? order.customerName.trim()
                    : "";

                return (
                  <article
                    className={`pos-kitchen-ticket ${
                      index === 0 ? "pos-kitchen-ticket-first" : ""
                    }`}
                    key={order.id}
                    aria-busy={isProcessing}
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
                        className="pos-kitchen-ticket-number"
                        title={customerName || "Walk-in Customer"}
                      >
                        {customerName || "Walk-in Customer"}
                      </span>
                    </div>

                    <div className="pos-kitchen-ticket-elapsed">
                      <span>WAITING TIME</span>
                      <strong>{getElapsedTime(order.createdAt)}</strong>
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
                            key={item.id || `${order.id}-${itemIndex}`}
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
                              } ${item.name} as prepared`}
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
                                {item.name}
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
                        onClick={() => markOrderDone(order)}
                        disabled={isProcessing}
                        aria-label={`Mark order ${
                          order.orderNumber || order.id
                        } as done`}
                      >
                        {isProcessing ? (
                          <RefreshCw
                            size={16}
                            className="pos-kitchen-spinning"
                          />
                        ) : (
                          <>
                            <Check size={17} strokeWidth={2.5} />
                            DONE
                          </>
                        )}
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
    </div>
  );
};

export default Kitchen;
