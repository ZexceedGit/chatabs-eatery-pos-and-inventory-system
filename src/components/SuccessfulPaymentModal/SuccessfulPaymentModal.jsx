import { useState } from "react";
import {
  X,
  Check,
  Printer,
  ShoppingBag,
} from "lucide-react";
import "./SuccessfulPaymentModal.css";

const PRINT_API_URL =
  import.meta.env.VITE_PRINT_API_URL ||
  "http://127.0.0.1:5001/print";

const formatPrice = (price) =>
  `₱${Number(price || 0).toLocaleString("en-PH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const getItemKey = (item, index) =>
  String(item.id ?? item._id ?? `item-${index}`);

const getQuantity = (item) =>
  Number(item.quantity ?? item.qty ?? 1);

const getExtrasTotal = (item) =>
  (item.extras || []).reduce(
    (total, extra) => total + Number(extra.price || 0),
    0
  );

const getItemUnitTotal = (item) =>
  Number(item.price || 0) + getExtrasTotal(item);

const getItemTotal = (item) =>
  getItemUnitTotal(item) * getQuantity(item);

const getSubtotal = (order) =>
  (order.items || []).reduce(
    (total, item) => total + getItemTotal(item),
    0
  );

const getGuestAmountDue = (guest, items) => {
  if (guest.amountDue !== undefined && guest.amountDue !== null) {
    return Number(guest.amountDue) || 0;
  }

  return items.reduce((total, item, index) => {
    const key = getItemKey(item, index);
    const quantity = Number(guest.allocations?.[key] || 0);

    return total + quantity * getItemUnitTotal(item);
  }, 0);
};

const SuccessfulPaymentModal = ({
  isOpen,
  order,
  payment,
  onClose,
  onNewOrder,
}) => {
  const [internalOpen, setInternalOpen] = useState(true);
  const [isPrinting, setIsPrinting] = useState(false);

  const visible = isOpen ?? internalOpen;

  if (!visible || !order) return null;

  const items = order.items || [];
  const subtotal = getSubtotal(order);
  const discount = Number(order.discount || 0);
  const total = Number(
    payment?.total ?? order.total ?? subtotal - discount
  );

  const guests = payment?.guests || [];

  const paymentMethods = [
    ...new Set(
      guests.map((guest) => guest.method).filter(Boolean)
    ),
  ];

  const paymentMethod =
    paymentMethods.length > 1
      ? "Split Payment"
      : paymentMethods[0] || payment?.method || "Cash";

  const amountPaid = Number(
    payment?.amountPaid ??
      guests.reduce(
        (sum, guest) => sum + getGuestAmountDue(guest, items),
        0
      )
  );

  const change = Number(
    payment?.change ??
      guests.reduce((sum, guest) => {
        if (guest.method !== "Cash") return sum;

        const due = getGuestAmountDue(guest, items);
        const received = Number(guest.amountReceived || 0);

        return sum + Math.max(0, received - due);
      }, 0)
  );

  const paymentStatus = payment?.status || "Paid";

  const handleClose = () => {
    if (onClose) {
      onClose();
    } else {
      setInternalOpen(false);
    }
  };

  const getOrderType = () => {
    const rawType =
      order.orderType ??
      order.order_type ??
      order.type ??
      "";

    const normalizedType = String(rawType).toUpperCase();

    if (normalizedType.includes("TAKE")) return "TAKE OUT";
    if (normalizedType.includes("DINE")) return "DINE IN";
    if (normalizedType.includes("DELIVERY")) return "DELIVERY";

    return order.table ? "DINE IN" : "TAKE OUT";
  };

  const getTableName = () => {
    if (!order.table) return "";

    if (typeof order.table === "string") {
      return order.table;
    }

    return (
      order.table.name ??
      order.table.tableNumber ??
      order.table.table_number ??
      order.table.number ??
      ""
    );
  };

  const getCustomerName = () =>
    order.customerName ||
    order.customer_name ||
    order.customer?.name ||
    "";

  const orderType = getOrderType();
  const tableName = getTableName();
  const customerName = getCustomerName();

  const orderNumber = String(
    order.orderNumber || order.id || "New Order"
  );

  const displayOrderNumber =
    orderNumber === "New Order" || orderNumber.startsWith("#")
      ? orderNumber
      : `#${orderNumber}`;

  const orderTypeLabel =
    orderType === "DINE IN" && tableName
      ? `${orderType} · ${tableName}`
      : orderType;

  const orderDate = order.date || payment?.date || "";
  const orderTime = order.time || payment?.time || "";
  const orderDateTime = [orderDate, orderTime]
    .filter(Boolean)
    .join(" · ");

  const buildPrintPayload = () => {
    const payments = guests.length
      ? guests.map((guest, index) => {
          const due = getGuestAmountDue(guest, items);
          const received = Number(guest.amountReceived ?? due);

          return {
            label: guest.label || `Guest ${index + 1}`,
            method: guest.method || "Cash",
            amount: due,
            amountReceived: received,
            reference: guest.reference || "",
          };
        })
      : [
          {
            label: "Payment",
            method: paymentMethod,
            amount: amountPaid,
            amountReceived: Number(
              payment?.cashReceived ??
                payment?.cash ??
                (paymentMethod === "Cash"
                  ? amountPaid + change
                  : amountPaid)
            ),
            reference: payment?.reference || "",
          },
        ];

    return {
      orderNumber,
      orderType,
      table: tableName,
      date: orderDate,
      time: orderTime,
      cashier:
        order.cashierName ||
        payment?.cashier ||
        "Cashier",
      items: items.map((item) => ({
        name: item.servingSize
          ? `${item.name} (${item.servingSize})`
          : item.name || "Unnamed item",
        quantity: getQuantity(item),
        price: Number(item.price || 0),
        extras: (item.extras || []).map((extra) => ({
          name: extra.name || "Extra",
          price: Number(extra.price || 0),
        })),
        notes: item.notes || "",
      })),
      subtotal,
      discount,
      total,
      amountPaid,
      change,
      paymentMethod,
      paymentStatus,
      payments,
    };
  };

  const handlePrint = async () => {
    if (isPrinting) return;

    setIsPrinting(true);

    try {
      const response = await fetch(PRINT_API_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(buildPrintPayload()),
      });

      const result = await response.json().catch(() => ({}));

      if (!response.ok || !result.ok) {
        throw new Error(
          result.error || "Unable to print the receipt."
        );
      }

      window.alert("Receipt sent to the printer successfully.");
    } catch (error) {
      window.alert(
        error.message ||
          "Unable to connect to the Chatabs printer service."
      );
    } finally {
      setIsPrinting(false);
    }
  };

  const handleNewOrder = () => {
    onNewOrder?.();
    handleClose();
  };

  return (
    <div className="successful-payment-overlay">
      <section
        className="successful-payment-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="successful-payment-title"
      >
        <button
          type="button"
          className="successful-payment-close"
          onClick={handleClose}
          aria-label="Close payment confirmation"
        >
          <X size={19} />
        </button>

        <div className="successful-payment-left">
          <div className="successful-payment-success-icon">
            <Check size={34} strokeWidth={2.7} />
          </div>

          <span className="successful-payment-success-label">
            TRANSACTION COMPLETED
          </span>

          <h2 id="successful-payment-title">
            Payment Successful
          </h2>

          <p className="successful-payment-message">
            The order has been successfully paid and recorded.
          </p>

          <div className="successful-payment-summary">
            <div className="successful-payment-amount">
              <div>
                <span>Amount Paid</span>
                <small>Payment applied to order</small>
              </div>

              <strong>{formatPrice(amountPaid)}</strong>
            </div>

            <div className="successful-payment-change">
              <div>
                <span>Change</span>
                <small>Return to customer</small>
              </div>

              <strong>{formatPrice(change)}</strong>
            </div>
          </div>

          <div className="successful-payment-actions">
            <button
              type="button"
              className="successful-payment-new-order"
              onClick={handleNewOrder}
            >
              <ShoppingBag size={16} />
              New Order
            </button>

            <button
              type="button"
              className="successful-payment-print"
              onClick={handlePrint}
              disabled={isPrinting}
            >
              <Printer size={16} />
              {isPrinting ? "Printing..." : "Print Receipt"}
            </button>
          </div>
        </div>

        <div className="successful-payment-right">
          <div className="successful-payment-review">
            <div className="successful-payment-details-heading">
              <h3>Order Details</h3>
            </div>

            <div className="successful-payment-order-details">
              <div className="successful-payment-overview">
                <div className="successful-payment-overview-main">
                  <strong>{displayOrderNumber}</strong>

                  <span className="successful-payment-type">
                    {orderTypeLabel}
                  </span>
                </div>

                {(customerName || orderDateTime) && (
                  <div className="successful-payment-overview-meta">
                    {customerName && <span>{customerName}</span>}

                    {customerName && orderDateTime && (
                      <span className="successful-payment-meta-dot">
                        ·
                      </span>
                    )}

                    {orderDateTime && <span>{orderDateTime}</span>}
                  </div>
                )}
              </div>

              <div className="successful-payment-items-heading">
                <span>Items</span>
                <span>Amount</span>
              </div>

              <div className="successful-payment-items">
                {items.map((item, index) => {
                  const extras = (item.extras || [])
                    .map((extra) => extra.name)
                    .filter(Boolean);

                  const itemName = item.servingSize
                    ? `${item.name} (${item.servingSize})`
                    : item.name || "Unnamed item";

                  return (
                    <div
                      className="successful-payment-item"
                      key={getItemKey(item, index)}
                    >
                      <div className="successful-payment-item-main">
                        <div>
                          <h4>{itemName}</h4>

                          <span>
                            {getQuantity(item)} ×{" "}
                            {formatPrice(getItemUnitTotal(item))}
                          </span>
                        </div>

                        <strong>{formatPrice(getItemTotal(item))}</strong>
                      </div>

                      {extras.length > 0 && (
                        <p className="successful-payment-item-extras">
                          Add-ons: {extras.join(", ")}
                        </p>
                      )}

                      {item.notes && (
                        <p className="successful-payment-item-note">
                          Note: {item.notes}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="successful-payment-total-section">
                {discount > 0 && (
                  <div className="successful-payment-discount">
                    <span>Discount</span>
                    <strong>- {formatPrice(discount)}</strong>
                  </div>
                )}

                <div className="successful-payment-grand-total">
                  <span>Total</span>
                  <strong>{formatPrice(total)}</strong>
                </div>
              </div>

              <div className="successful-payment-payment-method">
                <span>Paid with</span>
                <strong>{paymentMethod}</strong>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};

export default SuccessfulPaymentModal;