
import { Router, type Request, type Response } from "express";
import jwt from "jsonwebtoken";
import { databasePool } from "../config/database";

const router = Router();

const SESSION_COOKIE = "chatabs_session";

type OrderType = "dine_in" | "takeout" | "delivery";

interface OrderHistoryRow {
  id: string;
  orderNumber: string;
  orderType: OrderType;
  customerName: string | null;
  tableNumber: string | null;
  orderStatus: string;
  paymentStatus: string;
  subtotal: number | string;
  discount: number | string;
  total: number | string;
  notes: string | null;
  createdAt: Date | string;
}

interface OrderItemHistoryRow {
  id: string;
  orderId: string;
  name: string;
  price: number | string;
  quantity: number | string;
  lineTotal: number | string;
  notes: string | null;
}

interface PaymentHistoryRow {
  id: string;
  orderId: string;
  paymentMethod: string;
  amount: number | string;
  amountTendered: number | string | null;
  changeAmount: number | string | null;
  referenceNumber: string | null;
  paymentStatus: string;
}

interface OrderExtra {
  id?: string;
  name: string;
  price: number;
}

interface ParsedItemNotes {
  extras: OrderExtra[];
  notes: string | null;
}

const getSessionUser = async (
  request: Request
): Promise<boolean> => {
  const token = request.cookies?.[SESSION_COOKIE];
  const secret = process.env.JWT_SECRET;

  if (
    typeof token !== "string" ||
    !secret ||
    secret.length < 32
  ) {
    return false;
  }

  try {
    const decoded = jwt.verify(token, secret);

    if (
      typeof decoded === "string" ||
      typeof decoded.sub !== "string"
    ) {
      return false;
    }

    const connection = await databasePool.getConnection();

    try {
      const users = await connection.query(
        `SELECT id
        FROM users
        WHERE id = ?
          AND is_active = TRUE
        LIMIT 1`,
        [decoded.sub]
      ) as { id: string }[];

      return users.length > 0;
    } finally {
      connection.release();
    }
  } catch {
    return false;
  }
};

const formatOrderType = (type: OrderType): string => {
  const types: Record<OrderType, string> = {
    dine_in: "Dine In",
    takeout: "Takeout",
    delivery: "Delivery",
  };

  return types[type] || "Unknown";
};

const formatTableSource = (tableNumber: string | null): string => {
  if (!tableNumber) return "Dine In";

  const value = String(tableNumber).trim();

  return /^table\s/i.test(value)
    ? value
    : `Table ${value}`;
};

const formatPaymentMethod = (method: string): string => {
  const methods: Record<string, string> = {
    cash: "Cash",
    gcash: "GCash",
    card: "Card",
    other: "Other",
  };

  return methods[method.toLowerCase()] || method;
};

const formatPaymentStatus = (status: string): string => {
  const statuses: Record<string, string> = {
    paid: "Paid",
    refunded: "Refunded",
    partially_paid: "Partially Paid",
    unpaid: "Unpaid",
  };

  return statuses[status.toLowerCase()] || status;
};

const parseItemNotes = (
  rawNotes: string | null
): ParsedItemNotes => {
  if (!rawNotes) {
    return {
      extras: [],
      notes: null,
    };
  }

  try {
    const parsed = JSON.parse(rawNotes);

    if (
      typeof parsed !== "object" ||
      parsed === null ||
      Array.isArray(parsed)
    ) {
      return {
        extras: [],
        notes: rawNotes,
      };
    }

    const extras: OrderExtra[] = Array.isArray(parsed.extras)
      ? parsed.extras
          .filter(
            (extra: unknown) =>
              typeof extra === "object" &&
              extra !== null &&
              typeof (extra as Record<string, unknown>).name === "string"
          )
          .map((extra: Record<string, unknown>) => ({
            id:
              typeof extra.id === "string"
                ? extra.id
                : undefined,
            name: String(extra.name),
            price: Number(extra.price) || 0,
          }))
      : [];

    return {
      extras,
      notes:
        typeof parsed.notes === "string"
          ? parsed.notes
          : null,
    };
  } catch {
    return {
      extras: [],
      notes: rawNotes,
    };
  }
};

router.get("/", async (request: Request, response: Response) => {
  if (!(await getSessionUser(request))) {
    response.status(401).json({
      success: false,
      message: "Please log in to view transaction history.",
    });

    return;
  }

  const connection = await databasePool.getConnection();

  try {
    const orderRows = await connection.query(
      `SELECT
        CAST(o.id AS CHAR) AS id,
        o.order_number AS orderNumber,
        o.order_type AS orderType,
        o.customer_name AS customerName,
        rt.table_number AS tableNumber,
        o.status AS orderStatus,
        o.payment_status AS paymentStatus,
        o.subtotal,
        o.discount,
        o.total,
        o.notes,
        o.created_at AS createdAt
      FROM customer_orders o
      LEFT JOIN restaurant_tables rt
        ON rt.id = o.table_id
      WHERE
        o.status = 'completed'
        OR o.payment_status IN ('paid', 'refunded')
      ORDER BY o.created_at DESC, o.id DESC`
    ) as OrderHistoryRow[];

    if (orderRows.length === 0) {
      response.status(200).json({
        success: true,
        orders: [],
        totalOrders: 0,
      });

      return;
    }

    const orderIds = orderRows.map((order) => order.id);
    const placeholders = orderIds.map(() => "?").join(", ");

    const itemRows = await connection.query(
      `SELECT
        CAST(oi.id AS CHAR) AS id,
        CAST(oi.order_id AS CHAR) AS orderId,
        oi.item_name_snapshot AS name,
        oi.unit_price AS price,
        oi.quantity,
        oi.line_total AS lineTotal,
        oi.notes
      FROM order_items oi
      WHERE oi.order_id IN (${placeholders})
      ORDER BY oi.order_id ASC, oi.id ASC`,
      orderIds
    ) as OrderItemHistoryRow[];

    const paymentRows = await connection.query(
      `SELECT
        CAST(p.id AS CHAR) AS id,
        CAST(p.order_id AS CHAR) AS orderId,
        p.payment_method AS paymentMethod,
        p.amount,
        p.amount_tendered AS amountTendered,
        p.change_amount AS changeAmount,
        p.reference_number AS referenceNumber,
        p.payment_status AS paymentStatus
      FROM payments p
      WHERE p.order_id IN (${placeholders})
      ORDER BY p.order_id ASC, p.id ASC`,
      orderIds
    ) as PaymentHistoryRow[];

    const itemsByOrder = new Map<string, object[]>();
    const paymentsByOrder = new Map<string, object[]>();

    for (const row of itemRows) {
      const parsedNotes = parseItemNotes(row.notes);

      const item = {
        id: row.id,
        name: row.name,
        price: Number(row.price),
        quantity: Number(row.quantity),
        lineTotal: Number(row.lineTotal),
        extras: parsedNotes.extras,
        notes: parsedNotes.notes,
      };

      const current = itemsByOrder.get(row.orderId) || [];

      current.push(item);
      itemsByOrder.set(row.orderId, current);
    }

    for (const row of paymentRows) {
      const payment = {
        id: row.id,
        method: formatPaymentMethod(row.paymentMethod),
        amount: Number(row.amount),
        amountTendered:
          row.amountTendered === null
            ? null
            : Number(row.amountTendered),
        changeAmount:
          row.changeAmount === null
            ? null
            : Number(row.changeAmount),
        referenceNumber: row.referenceNumber,
        status: row.paymentStatus,
      };

      const current = paymentsByOrder.get(row.orderId) || [];

      current.push(payment);
      paymentsByOrder.set(row.orderId, current);
    }

    const orders = orderRows.map((row) => {
      const payments = paymentsByOrder.get(row.id) || [];

      const paymentMethods = [
        ...new Set(
          payments.map(
            (payment) =>
              (payment as { method: string }).method
          )
        ),
      ];

      const payment =
        paymentMethods.length === 0
          ? "—"
          : paymentMethods.length === 1
            ? paymentMethods[0]
            : "Multiple";

      const status = formatPaymentStatus(row.paymentStatus);

      return {
        id: row.id,
        orderNumber: row.orderNumber,
        customerName: row.customerName,
        source:
          row.orderType === "dine_in"
            ? formatTableSource(row.tableNumber)
            : formatOrderType(row.orderType),
        type: formatOrderType(row.orderType),
        status,
        payment,
        subtotal: Number(row.subtotal),
        discount: Number(row.discount),
        total: Number(row.total),
        notes: row.notes,
        createdAt: row.createdAt,
        payments,
        items: itemsByOrder.get(row.id) || [],
      };
    });

    response.status(200).json({
      success: true,
      orders,
      totalOrders: orders.length,
    });
  } catch (error) {
    console.error("Failed to retrieve transaction history:", error);

    response.status(500).json({
      success: false,
      message: "Failed to retrieve transaction history.",
    });
  } finally {
    connection.release();
  }
});

export default router;
