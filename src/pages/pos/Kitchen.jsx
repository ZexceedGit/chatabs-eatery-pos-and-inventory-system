import { useCallback, useEffect, useRef, useState } from "react";
import caughtUpImage from "../../assets/images/caughtup.png";
import "../../pages-css/Kitchen.css";
import POSBar from "../../components/POSBar/POSBar";
import {
  Table2,
  ShoppingBag,
  Bike,
  Check,
  RefreshCw,
  AlertCircle,
  X,
  CheckCircle2,
} from "lucide-react";

const API_BASE_URL =
  import.meta.env.VITE_API_URL ||
  `${window.location.protocol}//${window.location.hostname}:3000`;

const COMPLETED_ORDERS_STORAGE_KEY = "chatabs-kitchen-completed-orders";
const MAX_COMPLETED_ORDERS = 6;

const getOrderType = (order) =>
  String(
    order.orderType ??
    order.order_type ??
    order.type ??
    ""
  )
    .trim()
    .toLowerCase()
    .replaceAll("-", "_")
    .replace(/\s+/g, "_");

const isDineInOrder = (order) => getOrderType(order) === "dine_in";

const getSourceIcon = (order) => {
  const type = getOrderType(order);

  if (type === "dine_in") return Table2;
  if (type === "delivery") return Bike;
  return ShoppingBag;
};

const getSourceLabel = (order) => {
  const type = getOrderType(order);

  if (type === "dine_in") return "Dine-in";
  if (type === "delivery") return "Delivery";
  return "Takeout";
};

const getKitchenCustomerName = (order) => {
  const value =
    order.customerName ??
    order.customer_name ??
    order.customer;

  return typeof value === "string" && value.trim()
    ? value.trim()
    : "Walk-in Customer";
};

const getCompletedTime = (timestamp) => {
  if (!timestamp) return "";

  const date = new Date(timestamp);

  if (Number.isNaN(date.getTime())) return "";

  return new Intl.DateTimeFormat("en-PH", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(date);
};

const getCompletedDisplayLimit = () => {
  if (typeof window === "undefined") return 5;

  return Math.max(
    1,
    Math.min(
      MAX_COMPLETED_ORDERS,
      Math.floor((window.innerHeight - 170) / 125)
    )
  );
};

const parseStoredCompletedOrders = (value) => {
  try {
    const parsed =
      typeof value === "string"
        ? JSON.parse(value)
        : value;

    if (!Array.isArray(parsed)) return [];

    return parsed
      .filter(
        (order) =>
          order &&
          order.id !== undefined &&
          order.id !== null
      )
      .slice(0, MAX_COMPLETED_ORDERS);
  } catch {
    return [];
  }
};

const loadCompletedOrders = () => {
  try {
    if (typeof window === "undefined") return [];

    const saved = window.localStorage.getItem(
      COMPLETED_ORDERS_STORAGE_KEY
    );

    return saved
      ? parseStoredCompletedOrders(saved)
      : [];
  } catch {
    return [];
  }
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

const addInstructionText = (value, target) => {
  if (typeof value === "string") {
    const lines = value.split(/\r?\n/).map((line) => line.trim());
    target.push(...lines.filter(Boolean));
    return;
  }

  if (Array.isArray(value)) {
    value.forEach((entry) => addInstructionText(entry, target));
    return;
  }

  if (value && typeof value === "object") {
    addInstructionText(
      value.text ?? value.value ?? value.note ?? "",
      target
    );
  }
};

const normalizeExtras = (value) => {
  if (!Array.isArray(value)) return [];

  return value
    .map((extra) => {
      if (typeof extra === "string") return extra.trim();

      if (!extra || typeof extra !== "object") return "";

      return String(
        extra.name ??
        extra.label ??
        extra.addOnName ??
        extra.add_on_name ??
        ""
      ).trim();
    })
    .filter(Boolean);
};

const parseKitchenInstructions = (rawNotes) => {
  const instructions = {
    extras: [],
    note: [],
    fallback: [],
  };

  if (!rawNotes) return instructions;

  if (
    typeof rawNotes === "object" &&
    !Array.isArray(rawNotes)
  ) {
    const hasStructuredFields =
      "extras" in rawNotes ||
      "notes" in rawNotes ||
      "note" in rawNotes ||
      "kitchenNote" in rawNotes ||
      "kitchen_note" in rawNotes;

    if (hasStructuredFields) {
      instructions.extras = normalizeExtras(rawNotes.extras);

      addInstructionText(
        rawNotes.notes ??
        rawNotes.note ??
        rawNotes.kitchenNote ??
        rawNotes.kitchen_note ??
        "",
        instructions.note
      );

      return instructions;
    }
  }

  const rawValue = String(rawNotes).trim();

  if (!rawValue) return instructions;

  try {
    const parsed = JSON.parse(rawValue);

    if (
      parsed &&
      typeof parsed === "object" &&
      !Array.isArray(parsed)
    ) {
      const hasStructuredFields =
        "extras" in parsed ||
        "notes" in parsed ||
        "note" in parsed ||
        "kitchenNote" in parsed ||
        "kitchen_note" in parsed;

      if (hasStructuredFields) {
        instructions.extras = normalizeExtras(parsed.extras);

        addInstructionText(
          parsed.notes ??
          parsed.note ??
          parsed.kitchenNote ??
          parsed.kitchen_note ??
          "",
          instructions.note
        );

        return instructions;
      }
    }
  } catch {
  }

  let currentSection = "fallback";
  const lines = rawValue.split(/\r?\n/);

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
  const [activeOrderTab, setActiveOrderTab] = useState("all");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [processingOrders, setProcessingOrders] = useState({});
  const [checkedItems, setCheckedItems] = useState({});
  const [confirmingOrderId, setConfirmingOrderId] = useState(null);
  const [completedOrderId, setCompletedOrderId] = useState(null);
  const [exitingOrderIds, setExitingOrderIds] = useState({});
  const [completedOrders, setCompletedOrders] = useState(
    loadCompletedOrders
  );
  const [completedPanelOpen, setCompletedPanelOpen] = useState(false);
  const [completedDisplayLimit, setCompletedDisplayLimit] = useState(
    getCompletedDisplayLimit
  );
  const [error, setError] = useState("");
  const [currentTime, setCurrentTime] = useState(() => Date.now());

  const processingOrderIds = useRef(new Set());
  const ordersRef = useRef([]);
  const ticketRailRef = useRef(null);
  const ticketRailDragRef = useRef({
    pointerId: null,
    startX: 0,
    scrollLeft: 0,
    active: false,
    moved: false,
  });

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
      ).filter((order) =>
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
    try {
      window.localStorage.setItem(
        COMPLETED_ORDERS_STORAGE_KEY,
        JSON.stringify(completedOrders)
      );
    } catch (storageError) {
      console.error(
        "Unable to save completed kitchen orders:",
        storageError
      );
    }
  }, [completedOrders]);

  useEffect(() => {
    const handleStorageChange = (event) => {
      if (event.key !== COMPLETED_ORDERS_STORAGE_KEY) return;

      setCompletedOrders(
        parseStoredCompletedOrders(event.newValue || "[]")
      );
    };

    window.addEventListener("storage", handleStorageChange);

    return () => {
      window.removeEventListener("storage", handleStorageChange);
    };
  }, []);

  useEffect(() => {
    const handleResize = () => {
      setCompletedDisplayLimit(getCompletedDisplayLimit());
    };

    window.addEventListener("resize", handleResize);

    return () => {
      window.removeEventListener("resize", handleResize);
    };
  }, []);

  useEffect(() => {
    if (!confirmingOrderId && !completedPanelOpen) return;

    const handleKeyDown = (event) => {
      if (event.key !== "Escape") return;

      if (confirmingOrderId) {
        setConfirmingOrderId(null);
      }

      if (completedPanelOpen) {
        setCompletedPanelOpen(false);
      }
    };

    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [confirmingOrderId, completedPanelOpen]);

  useEffect(() => {
    if (!completedPanelOpen) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [completedPanelOpen]);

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
        window.setTimeout(resolve, 700);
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
      setCompletedOrders((current) => {
        const updated = [
          {
            ...order,
            completedAt: Date.now(),
          },
          ...current.filter(
            (completedOrder) =>
              String(completedOrder.id) !== String(order.id)
          ),
        ];

        return updated.slice(0, MAX_COMPLETED_ORDERS);
      });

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

  const dineInOrders = orders.filter(isDineInOrder);
  const takeOutOrders = orders.filter((order) => !isDineInOrder(order));

  const displayedOrders =
    activeOrderTab === "all"
      ? orders
      : activeOrderTab === "dine_in"
        ? dineInOrders
        : takeOutOrders;

  const activeTabLabel =
    activeOrderTab === "dine_in"
      ? "dine-in"
      : "take-out";

  useEffect(() => {
    const rail = ticketRailRef.current;

    if (!rail) return;

    const handleWheel = (event) => {
      const target = event.target instanceof Element
        ? event.target
        : null;

      if (target?.closest(".pos-kitchen-ticket-items")) return;
      if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;

      const multiplier =
        event.deltaMode === 1
          ? 16
          : event.deltaMode === 2
            ? rail.clientWidth
            : 1;

      const distance = event.deltaY * multiplier;
      const maximumScroll = rail.scrollWidth - rail.clientWidth;
      const nextScroll = Math.min(
        maximumScroll,
        Math.max(0, rail.scrollLeft + distance)
      );

      if (nextScroll === rail.scrollLeft) return;

      event.preventDefault();
      rail.scrollLeft = nextScroll;
    };

    rail.addEventListener("wheel", handleWheel, { passive: false });

    return () => {
      rail.removeEventListener("wheel", handleWheel);
    };
  }, [displayedOrders.length, loading]);

  const handleTicketRailPointerDown = (event) => {
    if (event.pointerType === "touch" || event.button !== 0) return;

    const target = event.target instanceof Element
      ? event.target
      : null;

    if (target?.closest("input, select, textarea, [contenteditable='true']")) {
      return;
    }

    const rail = event.currentTarget;

    ticketRailDragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      scrollLeft: rail.scrollLeft,
      active: true,
      moved: false,
    };
  };

  const handleTicketRailPointerMove = (event) => {
    const drag = ticketRailDragRef.current;

    if (!drag.active || drag.pointerId !== event.pointerId) return;

    const distance = event.clientX - drag.startX;

    if (Math.abs(distance) > 5) {
      drag.moved = true;
    }

    if (!drag.moved) return;

    const rail = event.currentTarget;

    if (!rail.hasPointerCapture(event.pointerId)) {
      rail.setPointerCapture(event.pointerId);
    }

    event.preventDefault();
    rail.classList.add("is-dragging");
    rail.scrollLeft = drag.scrollLeft - distance;
  };

  const finishTicketRailDrag = (event) => {
    const drag = ticketRailDragRef.current;

    if (!drag.active || drag.pointerId !== event.pointerId) return;

    const rail = event.currentTarget;

    drag.active = false;
    drag.pointerId = null;
    rail.classList.remove("is-dragging");

    if (rail.hasPointerCapture(event.pointerId)) {
      rail.releasePointerCapture(event.pointerId);
    }
  };

  const handleTicketRailKeyDown = (event) => {
    if (event.target !== event.currentTarget) return;

    const scrollAmount = Math.max(
      240,
      Math.round(event.currentTarget.clientWidth * 0.7)
    );

    if (event.key === "ArrowRight") {
      event.preventDefault();
      event.currentTarget.scrollBy({
        left: scrollAmount,
        behavior: "smooth",
      });
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      event.currentTarget.scrollBy({
        left: -scrollAmount,
        behavior: "smooth",
      });
    }
  };

  const visibleCompletedOrders = completedOrders.slice(
    0,
    completedDisplayLimit
  );

  const completedPanelStyles = {
    position: "fixed",
    top: 0,
    right: 0,
    zIndex: 1101,
    width: "min(360px, 100vw)",
    height: "100vh",
    height: "100dvh",
    maxHeight: "100dvh",
    display: "flex",
    flexDirection: "column",
    background: "#ffffff",
    borderLeft: "1px solid #e8e6e0",
    boxShadow: "-12px 0 35px rgba(0, 0, 0, 0.09)",
    transform: completedPanelOpen ? "translateX(0)" : "translateX(100%)",
    visibility: completedPanelOpen ? "visible" : "hidden",
    transition: "transform 0.25s ease, visibility 0.25s ease",
    boxSizing: "border-box",
  };

  const completedPanelButtonStyle = {
    minHeight: "38px",
    padding: "0 11px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    gap: "7px",
    border: "1px solid #deded9",
    borderRadius: "8px",
    background: "#ffffff",
    color: "#44443f",
    fontFamily: "inherit",
    fontSize: "11px",
    fontWeight: 650,
    cursor: "pointer",
    transition: "background 0.2s ease, border-color 0.2s ease",
  };

  return (
    <div className="pos-kitchen-layout">
      <POSBar />

      <main className="pos-kitchen-page">
        <header className="pos-kitchen-header">
          <div className="pos-kitchen-heading">
            <h1>Kitchen</h1>
          </div>

          <div className="pos-kitchen-header-actions">
            <button
              type="button"
              className="pos-kitchen-completed-toggle"
              style={completedPanelButtonStyle}
              onClick={() => setCompletedPanelOpen((current) => !current)}
              aria-expanded={completedPanelOpen}
              aria-controls="pos-kitchen-completed-panel"
            >
              <CheckCircle2 size={15} />
              <span>Completed</span>

              <span
                style={{
                  minWidth: "20px",
                  height: "20px",
                  padding: "0 5px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  borderRadius: "6px",
                  background: "#f3f2ee",
                  color: "#55554f",
                  fontSize: "10px",
                  fontWeight: 750,
                  boxSizing: "border-box",
                }}
              >
                {completedOrders.length}
              </span>
            </button>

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

        <div className="pos-kitchen-filter-toolbar">
          <div className="pos-kitchen-filter-copy">
            <span className="pos-kitchen-filter-label">ORDER TYPE</span>
            <span className="pos-kitchen-filter-description">
              Filter incoming tickets
            </span>
          </div>

          <div
            className="pos-kitchen-tabs"
            role="tablist"
            aria-label="Filter kitchen orders"
          >
            <button
              type="button"
              id="pos-kitchen-all-tab"
              className={`pos-kitchen-tab ${
                activeOrderTab === "all" ? "active" : ""
              }`}
              role="tab"
              aria-selected={activeOrderTab === "all"}
              aria-controls="pos-kitchen-order-panel"
              onClick={() => setActiveOrderTab("all")}
            >
              <span className="pos-kitchen-tab-label">All</span>
              <span className="pos-kitchen-tab-count">{orders.length}</span>
            </button>

            <button
              type="button"
              id="pos-kitchen-dine-in-tab"
              className={`pos-kitchen-tab ${
                activeOrderTab === "dine_in" ? "active" : ""
              }`}
              role="tab"
              aria-selected={activeOrderTab === "dine_in"}
              aria-controls="pos-kitchen-order-panel"
              onClick={() => setActiveOrderTab("dine_in")}
            >
              <span className="pos-kitchen-tab-label">Dine In</span>
              <span className="pos-kitchen-tab-count">{dineInOrders.length}</span>
            </button>

            <button
              type="button"
              id="pos-kitchen-takeout-tab"
              className={`pos-kitchen-tab ${
                activeOrderTab === "take_out" ? "active" : ""
              }`}
              role="tab"
              aria-selected={activeOrderTab === "take_out"}
              aria-controls="pos-kitchen-order-panel"
              onClick={() => setActiveOrderTab("take_out")}
            >
              <span className="pos-kitchen-tab-label">Take Out</span>
              <span className="pos-kitchen-tab-count">{takeOutOrders.length}</span>
            </button>
          </div>
        </div>

        <section
          className="pos-kitchen-rail-section"
          id="pos-kitchen-order-panel"
          role="tabpanel"
          aria-labelledby={
            activeOrderTab === "all"
              ? "pos-kitchen-all-tab"
              : activeOrderTab === "dine_in"
                ? "pos-kitchen-dine-in-tab"
                : "pos-kitchen-takeout-tab"
          }
          tabIndex={0}
        >
          {loading ? (
            <div className="pos-kitchen-empty">
              <RefreshCw
                size={23}
                className="pos-kitchen-spinning"
              />
              <strong>Loading orders</strong>
              <span>Retrieving incoming kitchen orders.</span>
            </div>
          ) : displayedOrders.length > 0 ? (
            <div
              className="pos-kitchen-ticket-rail"
              ref={ticketRailRef}
              tabIndex={0}
              aria-label="Kitchen order tickets. Drag to scroll horizontally, use the mouse wheel, or press the arrow keys."
              onPointerDown={handleTicketRailPointerDown}
              onPointerMove={handleTicketRailPointerMove}
              onPointerUp={finishTicketRailDrag}
              onPointerCancel={finishTicketRailDrag}
              onLostPointerCapture={finishTicketRailDrag}
              onKeyDown={handleTicketRailKeyDown}
            >
              {displayedOrders.map((order) => {
                const SourceIcon = getSourceIcon(order);
                const isProcessing = Boolean(processingOrders[order.id]);
                const isExiting = Boolean(exitingOrderIds[order.id]);

                const items = Array.isArray(order.items)
                  ? order.items
                  : [];

                const customerName = getKitchenCustomerName(order);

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
                        title={customerName}
                      >
                        {customerName}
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
                              disabled={isProcessing || isExiting}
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
          ) : orders.length > 0 ? (
            <div className="pos-kitchen-empty pos-kitchen-filter-empty">
              <strong>No {activeTabLabel} orders</strong>
              <span>New {activeTabLabel} orders will appear here.</span>
            </div>
          ) : (
            <div className="pos-kitchen-empty pos-kitchen-empty-board">
              <img
                src={caughtUpImage}
                alt=""
                aria-hidden="true"
              />

              <strong>All caught up!</strong>

              <span>
                No pending orders. New orders will appear here.
              </span>
            </div>
          )}
        </section>
      </main>

      <button
        type="button"
        aria-label="Close completed orders panel"
        onClick={() => setCompletedPanelOpen(false)}
        tabIndex={completedPanelOpen ? 0 : -1}
        style={{
          position: "fixed",
          inset: 0,
          zIndex: 1100,
          border: 0,
          padding: 0,
          background: "rgba(25, 25, 25, 0.28)",
          opacity: completedPanelOpen ? 1 : 0,
          visibility: completedPanelOpen ? "visible" : "hidden",
          pointerEvents: completedPanelOpen ? "auto" : "none",
          transition: "opacity 0.25s ease, visibility 0.25s ease",
          cursor: "pointer",
        }}
      />

      <aside
        id="pos-kitchen-completed-panel"
        className="pos-kitchen-completed-panel"
        style={completedPanelStyles}
        aria-hidden={!completedPanelOpen}
        inert={!completedPanelOpen}
      >
        <div
          style={{
            minHeight: "76px",
            padding: "15px 18px",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "12px",
            borderBottom: "1px solid #eeeeea",
            boxSizing: "border-box",
          }}
        >
          <div style={{ minWidth: 0 }}>
            <h2
              style={{
                margin: 0,
                color: "#30302d",
                fontSize: "16px",
                fontWeight: 700,
                letterSpacing: "-0.3px",
              }}
            >
              Completed Orders
            </h2>

            <p
              style={{
                margin: "4px 0 0",
                color: "#92928a",
                fontSize: "10px",
              }}
            >
              Your most recent kitchen completions
            </p>
          </div>

          <button
            type="button"
            onClick={() => setCompletedPanelOpen(false)}
            aria-label="Close completed orders"
            style={{
              width: "32px",
              height: "32px",
              flexShrink: 0,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              border: "1px solid #e9e9e5",
              borderRadius: "8px",
              background: "#ffffff",
              color: "#66665f",
              cursor: "pointer",
            }}
          >
            <X size={17} />
          </button>
        </div>

        <div
          style={{
            minHeight: 0,
            flex: 1,
            padding: "12px",
            display: "flex",
            flexDirection: "column",
            gap: "8px",
            overflowX: "hidden",
            overflowY: "auto",
            overscrollBehavior: "contain",
            scrollbarWidth: "thin",
            scrollbarColor: "#dedbd3 transparent",
            boxSizing: "border-box",
          }}
        >
          {visibleCompletedOrders.length > 0 ? (
            visibleCompletedOrders.map((order) => {
              const items = Array.isArray(order.items)
                ? order.items
                : [];

              const SourceIcon = getSourceIcon(order);
              const customerName = getKitchenCustomerName(order);

              return (
                <article
                  key={`${order.id}-${order.completedAt}`}
                  style={{
                    minWidth: 0,
                    flex: "0 0 auto",
                    padding: "10px 11px",
                    display: "flex",
                    flexDirection: "column",
                    gap: "7px",
                    border: "1px solid #e9e8e2",
                    borderLeft: "3px solid #d6e5d7",
                    borderRadius: "8px",
                    background: "#ffffff",
                    boxSizing: "border-box",
                  }}
                >
                  <div
                    style={{
                      minWidth: 0,
                      display: "flex",
                      alignItems: "flex-start",
                      justifyContent: "space-between",
                      gap: "8px",
                    }}
                  >
                    <div style={{ minWidth: 0 }}>
                      <strong
                        title={customerName}
                        style={{
                          display: "block",
                          overflow: "hidden",
                          color: "#33332f",
                          fontSize: "12px",
                          fontWeight: 700,
                          lineHeight: 1.35,
                          textOverflow: "ellipsis",
                          whiteSpace: "nowrap",
                        }}
                      >
                        {customerName}
                      </strong>

                      <div
                        style={{
                          marginTop: "4px",
                          display: "flex",
                          alignItems: "center",
                          gap: "5px",
                          color: "#85857e",
                          fontSize: "9px",
                        }}
                      >
                        <SourceIcon size={11} />
                        <span>{getSourceLabel(order)}</span>
                        <span>·</span>
                        <span>#{order.orderNumber || order.id}</span>
                      </div>
                    </div>

                    <span
                      style={{
                        flexShrink: 0,
                        color: "#92928a",
                        fontSize: "9px",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {getCompletedTime(order.completedAt)}
                    </span>
                  </div>

                  <div
                    style={{
                      paddingTop: "7px",
                      display: "flex",
                      flexDirection: "column",
                      gap: "8px",
                      borderTop: "1px solid #f0f0ec",
                    }}
                  >
                    {items.length > 0 ? (
                      items.map((item, itemIndex) => {
                        const instructions = parseKitchenInstructions(
                          item.notes
                        );

                        const hasInstructions =
                          instructions.extras.length > 0 ||
                          instructions.note.length > 0 ||
                          instructions.fallback.length > 0;

                        return (
                          <div
                            key={item.id ?? `${order.id}-${itemIndex}`}
                            style={{
                              minWidth: 0,
                              display: "flex",
                              flexDirection: "column",
                              gap: "4px",
                              paddingBottom:
                                itemIndex < items.length - 1
                                  ? "7px"
                                  : 0,
                              borderBottom:
                                itemIndex < items.length - 1
                                  ? "1px solid #f2f1ed"
                                  : "none",
                            }}
                          >
                            <div
                              style={{
                                minWidth: 0,
                                display: "flex",
                                alignItems: "flex-start",
                                gap: "7px",
                              }}
                            >
                              <strong
                                style={{
                                  flexShrink: 0,
                                  minWidth: "24px",
                                  color: "#85857b",
                                  fontSize: "10px",
                                  fontWeight: 700,
                                  lineHeight: 1.45,
                                }}
                              >
                                {formatQuantity(item.quantity)}×
                              </strong>

                              <span
                                style={{
                                  minWidth: 0,
                                  color: "#484842",
                                  fontSize: "10px",
                                  fontWeight: 600,
                                  lineHeight: 1.45,
                                  overflowWrap: "anywhere",
                                }}
                              >
                                {item.name || "Unnamed item"}
                              </span>
                            </div>

                            {hasInstructions && (
                              <div
                                style={{
                                  marginLeft: "31px",
                                  display: "flex",
                                  flexDirection: "column",
                                  gap: "3px",
                                }}
                              >
                                {instructions.extras.length > 0 && (
                                  <div
                                    style={{
                                      display: "flex",
                                      alignItems: "flex-start",
                                      gap: "5px",
                                      fontSize: "9px",
                                      lineHeight: 1.45,
                                    }}
                                  >
                                    <strong
                                      style={{
                                        flexShrink: 0,
                                        color: "#9a824d",
                                        fontSize: "8px",
                                        fontWeight: 750,
                                        letterSpacing: "0.35px",
                                      }}
                                    >
                                      EXTRAS
                                    </strong>

                                    <span
                                      style={{
                                        color: "#77766e",
                                        overflowWrap: "anywhere",
                                      }}
                                    >
                                      {instructions.extras.join(", ")}
                                    </span>
                                  </div>
                                )}

                                {instructions.note.length > 0 && (
                                  <div
                                    style={{
                                      display: "flex",
                                      alignItems: "flex-start",
                                      gap: "5px",
                                      fontSize: "9px",
                                      lineHeight: 1.45,
                                    }}
                                  >
                                    <strong
                                      style={{
                                        flexShrink: 0,
                                        color: "#85857e",
                                        fontSize: "8px",
                                        fontWeight: 750,
                                        letterSpacing: "0.35px",
                                      }}
                                    >
                                      NOTE
                                    </strong>

                                    <span
                                      style={{
                                        color: "#77766e",
                                        whiteSpace: "pre-wrap",
                                        overflowWrap: "anywhere",
                                      }}
                                    >
                                      {instructions.note.join("\n")}
                                    </span>
                                  </div>
                                )}

                                {instructions.fallback.length > 0 && (
                                  <div
                                    style={{
                                      display: "flex",
                                      alignItems: "flex-start",
                                      gap: "5px",
                                      fontSize: "9px",
                                      lineHeight: 1.45,
                                    }}
                                  >
                                    <strong
                                      style={{
                                        flexShrink: 0,
                                        color: "#85857e",
                                        fontSize: "8px",
                                        fontWeight: 750,
                                        letterSpacing: "0.35px",
                                      }}
                                    >
                                      NOTE
                                    </strong>

                                    <span
                                      style={{
                                        color: "#77766e",
                                        whiteSpace: "pre-wrap",
                                        overflowWrap: "anywhere",
                                      }}
                                    >
                                      {instructions.fallback.join("\n")}
                                    </span>
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })
                    ) : (
                      <span
                        style={{
                          color: "#999991",
                          fontSize: "10px",
                        }}
                      >
                        No order items available.
                      </span>
                    )}
                  </div>
                </article>
              );
            })
          ) : (
            <div
              style={{
                minHeight: 0,
                flex: 1,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                gap: "10px",
                color: "#92928a",
                textAlign: "center",
              }}
            >
              <div
                style={{
                  width: "46px",
                  height: "46px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  border: "1px solid #e9e8e1",
                  borderRadius: "50%",
                  background: "#fafaf7",
                  color: "#8c8c80",
                }}
              >
                <CheckCircle2 size={21} />
              </div>

              <strong
                style={{
                  color: "#4b4b44",
                  fontSize: "12px",
                  fontWeight: 700,
                }}
              >
                No completed orders yet
              </strong>

              <span
                style={{
                  maxWidth: "220px",
                  fontSize: "10px",
                  lineHeight: 1.6,
                }}
              >
                Orders you mark as ready will appear here for quick reference.
              </span>
            </div>
          )}
        </div>
      </aside>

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
