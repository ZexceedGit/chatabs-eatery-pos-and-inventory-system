import { useState } from "react";
import {
  X,
  Check,
  Printer,
  ShoppingBag,
  ReceiptText,
  Banknote,
  Wallet,
  CreditCard,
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
  const total = Number(payment?.total ?? order.total ?? subtotal - discount);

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

  const previouslyPaid = Number(payment?.previouslyPaid || 0);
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

    if (normalizedType.includes("TAKE")) {
      return "TAKE OUT";
    }

    if (normalizedType.includes("DINE")) {
      return "DINE IN";
    }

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
      order.table.number ??
      ""
    );
  };

  const buildPrintPayload = () => {
    const payments = guests.length
      ? guests.map((guest, index) => {
          const due = getGuestAmountDue(guest, items);
          const received = Number(
            guest.amountReceived ?? due
          );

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
      orderNumber: String(
        order.orderNumber || order.id || "New Order"
      ),
      orderType: getOrderType(),
      table: getTableName(),
      date: order.date || payment?.date || "",
      time: order.time || payment?.time || "",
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

  const PaymentIcon =
    paymentMethod === "Cash"
      ? Banknote
      : paymentMethod === "GCash"
        ? Wallet
        : CreditCard;

  const orderDate = order.date || payment?.date || "—";
  const orderTime = order.time || payment?.time || "—";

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
            <Check size={36} strokeWidth={2.8} />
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

          <div
            className="successful-payment-actions"
            style={{
              display: "grid",
              gridTemplateColumns: "1.15fr 1fr",
              gap: "10px",
              width: "100%",
              marginTop: "22px",
            }}
          >
            <button
              type="button"
              className="successful-payment-print"
              onClick={handlePrint}
              disabled={isPrinting}
              style={{
                width: "100%",
                minHeight: "44px",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "8px",
                margin: 0,
              }}
            >
              <Printer size={17} />
              {isPrinting ? "Printing..." : "Print Receipt"}
            </button>

            <button
              type="button"
              className="successful-payment-new-order"
              onClick={handleNewOrder}
              style={{
                width: "100%",
                minHeight: "44px",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "8px",
                margin: 0,
              }}
            >
              <ShoppingBag size={15} />
              New Order
            </button>
          </div>
        </div>

        <div className="successful-payment-right">
          <div className="successful-payment-receipt-heading">
            <div>
              <h3>Receipt</h3>
              <p>Transaction summary</p>
            </div>

            <ReceiptText size={20} />
          </div>

          <div className="successful-payment-receipt">
            <div className="successful-payment-receipt-brand">
              <div className="successful-payment-receipt-logo">
                <ReceiptText size={23} />
              </div>

              <h3>CHATABS</h3>
              <span>OFFICIAL SALES RECEIPT</span>
              <small>Thank you for your order!</small>
            </div>

            <div className="successful-payment-receipt-meta">
              <div>
                <span>ORDER ID</span>
                <strong>{order.orderNumber || order.id || "New Order"}</strong>
              </div>

              <div>
                <span>DATE &amp; TIME</span>
                <strong>
                  {orderDate} · {orderTime}
                </strong>
              </div>

              {order.table && (
                <div>
                  <span>ORDER TYPE</span>
                  <strong>{order.table}</strong>
                </div>
              )}
            </div>

            <div className="successful-payment-receipt-divider" />

            <div className="successful-payment-receipt-items-heading">
              <span>ITEM DESCRIPTION</span>
              <span>AMOUNT</span>
            </div>

            <div className="successful-payment-receipt-items">
              {items.map((item, index) => (
                <div
                  className="successful-payment-receipt-item"
                  key={getItemKey(item, index)}
                >
                  <div className="successful-payment-receipt-item-main">
                    <div>
                      <h4>{item.name}</h4>
                      <span>
                        {getQuantity(item)} × {formatPrice(item.price)}
                      </span>
                    </div>

                    <strong>{formatPrice(getItemTotal(item))}</strong>
                  </div>

                  {item.extras?.length > 0 && (
                    <div className="successful-payment-receipt-extras">
                      {item.extras.map((extra, extraIndex) => (
                        <div key={`${extra.name}-${extraIndex}`}>
                          <span>{extra.name}</span>
                          <span>
                            {Number(extra.price) > 0
                              ? `+ ${formatPrice(
                                  Number(extra.price) *
                                    getQuantity(item)
                                )}`
                              : "Free"}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  {item.notes && (
                    <p className="successful-payment-receipt-note">
                      Note: {item.notes}
                    </p>
                  )}
                </div>
              ))}
            </div>

            <div className="successful-payment-receipt-divider" />

            <div className="successful-payment-receipt-totals">
              <div>
                <span>Subtotal</span>
                <strong>{formatPrice(subtotal)}</strong>
              </div>

              {discount > 0 && (
                <div>
                  <span>Discount</span>
                  <strong>- {formatPrice(discount)}</strong>
                </div>
              )}

              <div className="successful-payment-receipt-grand-total">
                <span>Total</span>
                <strong>{formatPrice(total)}</strong>
              </div>
            </div>

            <div className="successful-payment-receipt-divider" />

            <div className="successful-payment-receipt-payment">
              <h4>PAYMENT DETAILS</h4>

              {guests.length > 1 ? (
                guests.map((guest, index) => {
                  const guestDue = getGuestAmountDue(guest, items);

                  return (
                    <div
                      className="successful-payment-receipt-guest"
                      key={guest.id ?? index}
                    >
                      <span>
                        {guest.label || `Guest ${index + 1}`} ·{" "}
                        {guest.method || "Cash"}
                      </span>
                      <strong>{formatPrice(guestDue)}</strong>
                    </div>
                  );
                })
              ) : (
                <div>
                  <span>Payment Method</span>
                  <strong>
                    <PaymentIcon
                      size={12}
                      style={{
                        display: "inline",
                        verticalAlign: "middle",
                        marginRight: "5px",
                      }}
                    />
                    {paymentMethod}
                  </strong>
                </div>
              )}

              {previouslyPaid > 0 && (
                <div>
                  <span>Previously Paid</span>
                  <strong>{formatPrice(previouslyPaid)}</strong>
                </div>
              )}

              <div>
                <span>Payment Status</span>
                <span className="successful-payment-receipt-paid">
                  <span className="successful-payment-receipt-check">
                    <Check size={10} />
                  </span>
                  {paymentStatus}
                </span>
              </div>

              {guests.some((guest) => guest.reference) && (
                <div>
                  <span>GCash Reference</span>
                  <strong>
                    {guests
                      .filter((guest) => guest.reference)
                      .map((guest) => guest.reference)
                      .join(", ")}
                  </strong>
                </div>
              )}

              <div>
                <span>Amount Paid</span>
                <strong>{formatPrice(amountPaid)}</strong>
              </div>

              <div>
                <span>Change</span>
                <strong>{formatPrice(change)}</strong>
              </div>
            </div>

            <div className="successful-payment-receipt-footer">
              <span>THANK YOU FOR DINING WITH US!</span>
              <small>CHATABS · POS TRANSACTION RECORD</small>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};

export default SuccessfulPaymentModal;
