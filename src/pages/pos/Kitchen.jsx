
import { useCallback, useEffect, useState } from "react";
import "../../pages-css/Kitchen.css";
import POSBar from "../../components/POSBar/POSBar";
import {
  Table2,
  ShoppingBag,
  Bike,
  Clock3,
  Check,
  ChefHat,
  ClipboardList,
  PackageCheck,
  RefreshCw,
  AlertCircle,
  X,
} from "lucide-react";

const API_BASE_URL =
  import.meta.env.VITE_API_URL ||
  `${window.location.protocol}//${window.location.hostname}:3000`;

const kitchenColumns = [
  {
    key: "new",
    title: "New",
    icon: ClipboardList,
    action: "start",
    buttonLabel: "Start Cooking",
    buttonIcon: ChefHat,
  },
  {
    key: "cooking",
    title: "Cooking",
    icon: ChefHat,
    action: "ready",
    buttonLabel: "Mark as Ready",
    buttonIcon: Check,
  },
  {
    key: "ready",
    title: "Ready",
    icon: PackageCheck,
    action: "served",
    buttonLabel: "Mark as Served",
    buttonIcon: PackageCheck,
  },
];

const getSourceIcon = (order) => {
  if (order.orderType === "dine_in" || order.source?.startsWith("Table")) {
    return Table2;
  }

  if (order.orderType === "delivery") {
    return Bike;
  }

  return ShoppingBag;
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

  return minutes > 0 ? `${hours} hr ${minutes} min` : `${hours} hr`;
};

const getOrderColumn = (order) => {
  if (order.status === "new") return "new";
  if (order.status === "preparing") return "cooking";
  if (order.status === "ready") return "ready";
  return null;
};

const Kitchen = () => {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [processingOrder, setProcessingOrder] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const fetchOrders = useCallback(async (showLoading = false) => {
    try {
      if (showLoading) setRefreshing(true);

      const response = await fetch(`${API_BASE_URL}/api/orders/kitchen`, {
        method: "GET",
        credentials: "include",
      });

      const result = await response.json();

      if (!response.ok || result.success === false) {
        throw new Error(result.message || "Unable to load kitchen orders.");
      }

      setOrders(Array.isArray(result.orders) ? result.orders : []);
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

  const updateOrderStatus = async (order, action) => {
    try {
      setProcessingOrder(order.id);
      setError("");
      setNotice("");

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
        throw new Error(result.message || "Unable to update this order.");
      }

      const messages = {
        start: "Order has been moved to Cooking.",
        ready: "Order has been marked as Ready.",
        served: "Order has been marked as Served.",
      };

      setNotice(messages[action]);
      await fetchOrders();
    } catch (err) {
      setError(err.message || "Unable to update this order.");
    } finally {
      setProcessingOrder(null);
    }
  };

  const groupedOrders = kitchenColumns.reduce((groups, column) => {
    groups[column.key] = orders.filter(
      (order) => getOrderColumn(order) === column.key
    );

    return groups;
  }, {});

  return (
    <div className="pos-kitchen-layout">
      <POSBar />

      <main className="pos-kitchen-page">
        <header className="pos-kitchen-header">
          <div>
            <h1>Kitchen</h1>
            <p>Monitor and prepare incoming orders.</p>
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

        <section className="pos-kitchen-board">
          {kitchenColumns.map((column) => {
            const ColumnIcon = column.icon;
            const ActionIcon = column.buttonIcon;
            const columnOrders = groupedOrders[column.key] || [];

            return (
              <div
                className={`pos-kitchen-column pos-kitchen-column-${column.key}`}
                key={column.key}
              >
                <div className="pos-kitchen-column-header">
                  <div className="pos-kitchen-column-heading">
                    <div className="pos-kitchen-column-icon">
                      <ColumnIcon size={19} />
                    </div>
                    <h2>{column.title}</h2>
                  </div>

                  <span className="pos-kitchen-column-count">
                    {columnOrders.length}
                  </span>
                </div>

                <div className="pos-kitchen-order-list">
                  {loading ? (
                    <div className="pos-kitchen-empty">
                      <RefreshCw
                        size={18}
                        className="pos-kitchen-spinning"
                      />
                      <span>Loading orders...</span>
                    </div>
                  ) : columnOrders.length === 0 ? (
                    <div className="pos-kitchen-empty">
                      <span>No {column.title.toLowerCase()} orders</span>
                    </div>
                  ) : (
                    columnOrders.map((order) => {
                      const SourceIcon = getSourceIcon(order);
                      const isProcessing = processingOrder === order.id;

                      return (
                        <article
                          className="pos-kitchen-order"
                          key={order.id}
                        >
                          <div className="pos-kitchen-order-header">
                            <div className="pos-kitchen-source-icon">
                              <SourceIcon size={17} />
                            </div>

                            <div className="pos-kitchen-order-source">
                              <h3>
                                {order.source ||
                                  (order.orderType === "dine_in"
                                    ? "Dine-in"
                                    : order.orderType === "delivery"
                                      ? "Delivery"
                                      : "Takeout")}
                              </h3>

                              <span>
                                <Clock3 size={12} />
                                {getElapsedTime(order.createdAt)} ago
                              </span>

                              {order.orderNumber && (
                                <small>
                                  Order #{order.orderNumber}
                                </small>
                              )}
                            </div>
                          </div>

                          <div className="pos-kitchen-order-items">
                            {(order.items || []).map((item) => (
                              <div
                                className="pos-kitchen-item"
                                key={item.id}
                              >
                                <div className="pos-kitchen-item-main">
                                  <div className="pos-kitchen-item-info">
                                    <span className="pos-kitchen-item-quantity">
                                      {Number(item.quantity)}×
                                    </span>

                                    <span className="pos-kitchen-item-name">
                                      {item.name}
                                    </span>
                                  </div>

                                  {item.notes && (
                                    <div className="pos-kitchen-item-extras">
                                      <span className="pos-kitchen-extras-label">
                                        Extras &amp; notes
                                      </span>

                                      <div className="pos-kitchen-extra">
                                        <span className="pos-kitchen-extra-dot" />
                                        <span>{item.notes}</span>
                                      </div>
                                    </div>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>

                          <div className="pos-kitchen-order-footer">
                            <button
                              type="button"
                              className={`pos-kitchen-action pos-kitchen-action-${column.key}`}
                              onClick={() =>
                                updateOrderStatus(order, column.action)
                              }
                              disabled={isProcessing || processingOrder !== null}
                            >
                              {isProcessing ? (
                                <RefreshCw
                                  size={15}
                                  className="pos-kitchen-spinning"
                                />
                              ) : (
                                <ActionIcon size={16} />
                              )}

                              {isProcessing ? "Updating..." : column.buttonLabel}
                            </button>
                          </div>
                        </article>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </section>
      </main>
    </div>
  );
};

export default Kitchen;
