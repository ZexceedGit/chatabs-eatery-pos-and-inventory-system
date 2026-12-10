
import { Router, type Request } from "express";
import jwt from "jsonwebtoken";
import { databasePool } from "../config/database";

const router = Router();

const SESSION_COOKIE = "chatabs_session";

type UserRole = "owner" | "admin" | "cashier";
type OrderType = "dine_in" | "takeout" | "delivery";

interface SessionUser {
  id: string;
  role: UserRole;
}

interface StoredExtra {
  name: string;
  price: number;
}

interface OpenOrderRow {
  id: string;
  orderNumber: string;
  orderType: OrderType;
  orderStatus: string;
  paymentStatus: string;
  subtotal: string | number;
  discount: string | number;
  total: string | number;
  paidAmount: string | number;
  createdAt: Date | string;
  tableNumber: string | null;
  itemId: string;
  itemName: string;
  unitPrice: string | number;
  quantity: string | number;
  itemNotes: string | null;
}

interface OrderItemDetails {
  id: string;
  name: string;
  price: number;
  quantity: number;
  extras: StoredExtra[];
  notes: string | null;
}

interface OpenOrderResponse {
  id: string;
  orderNumber: string;
  orderType: OrderType;
  source: string;
  tableNumber: string | null;
  status: string;
  paymentStatus: string;
  subtotal: number;
  discount: number;
  total: number;
  paidAmount: number;
  balanceDue: number;
  createdAt: Date | string;
  items: OrderItemDetails[];
}

const getSessionUser = async (
  request: Request
): Promise<SessionUser | null> => {
  const token = request.cookies?.[SESSION_COOKIE];
  const secret = process.env.JWT_SECRET;

  if (
    typeof token !== "string" ||
    !secret ||
    secret.length < 32
  ) {
    return null;
  }

  try {
    const decoded = jwt.verify(token, secret);

    if (
      typeof decoded === "string" ||
      typeof decoded.sub !== "string"
    ) {
      return null;
    }

    const connection = await databasePool.getConnection();

    try {
      const users = await connection.query(
        `SELECT
          CAST(id AS CHAR) AS id,
          role
        FROM users
        WHERE id = ?
          AND is_active = TRUE
        LIMIT 1`,
        [decoded.sub]
      ) as SessionUser[];

      return users[0] || null;
    } finally {
      connection.release();
    }
  } catch {
    return null;
  }
};

const roundMoney = (value: number): number => {
  return Math.round((value + Number.EPSILON) * 100) / 100;
};

const parseStoredItemNotes = (
  rawNotes: string | null
): { extras: StoredExtra[]; notes: string | null } => {
  if (!rawNotes) {
    return { extras: [], notes: null };
  }

  try {
    const parsed = JSON.parse(rawNotes) as {
      extras?: StoredExtra[];
      notes?: string | null;
    };

    return {
      extras: Array.isArray(parsed.extras)
        ? parsed.extras.map((extra) => ({
            name: String(extra.name || ""),
            price: Number(extra.price) || 0,
          }))
        : [],
      notes: typeof parsed.notes === "string"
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

router.get("/open-orders", async (request, response) => {
  const user = await getSessionUser(request);

  if (!user) {
    response.status(401).json({
      success: false,
      message: "Please log in to view outstanding orders.",
    });

    return;
  }

  const connection = await databasePool.getConnection();

  try {
    const rows = await connection.query(
      `SELECT
        CAST(co.id AS CHAR) AS id,
        co.order_number AS orderNumber,
        co.order_type AS orderType,
        co.status AS orderStatus,
        co.payment_status AS paymentStatus,
        co.subtotal AS subtotal,
        co.discount AS discount,
        co.total AS total,
        COALESCE(payment_totals.paidAmount, 0) AS paidAmount,
        co.created_at AS createdAt,
        rt.table_number AS tableNumber,
        CAST(oi.id AS CHAR) AS itemId,
        oi.item_name_snapshot AS itemName,
        oi.unit_price AS unitPrice,
        oi.quantity AS quantity,
        oi.notes AS itemNotes
      FROM customer_orders co
      INNER JOIN order_items oi
        ON oi.order_id = co.id
      LEFT JOIN restaurant_tables rt
        ON rt.id = co.table_id
      LEFT JOIN (
        SELECT
          order_id,
          SUM(amount) AS paidAmount
        FROM payments
        WHERE payment_status = 'completed'
        GROUP BY order_id
      ) payment_totals
        ON payment_totals.order_id = co.id
      WHERE co.status IN ('new', 'preparing', 'ready')
        AND co.payment_status IN ('unpaid', 'partially_paid')
      ORDER BY co.created_at ASC, oi.id ASC`
    ) as OpenOrderRow[];

    const groupedOrders = new Map<string, OpenOrderResponse>();

    for (const row of rows) {
      let order = groupedOrders.get(row.id);

      if (!order) {
        const total = roundMoney(Number(row.total));
        const paidAmount = roundMoney(Number(row.paidAmount));
        const balanceDue = Math.max(
          0,
          roundMoney(total - paidAmount)
        );

        let source = "Takeout";

        if (row.orderType === "dine_in") {
          source = row.tableNumber || "Dine-in";
        } else if (row.orderType === "delivery") {
          source = "Delivery";
        }

        order = {
          id: row.id,
          orderNumber: row.orderNumber,
          orderType: row.orderType,
          source,
          tableNumber: row.tableNumber,
          status: row.orderStatus,
          paymentStatus: row.paymentStatus,
          subtotal: roundMoney(Number(row.subtotal)),
          discount: roundMoney(Number(row.discount)),
          total,
          paidAmount,
          balanceDue,
          createdAt: row.createdAt,
          items: [],
        };

        groupedOrders.set(row.id, order);
      }

      const itemDetails = parseStoredItemNotes(row.itemNotes);

      order.items.push({
        id: row.itemId,
        name: row.itemName,
        price: roundMoney(Number(row.unitPrice)),
        quantity: Number(row.quantity),
        extras: itemDetails.extras,
        notes: itemDetails.notes,
      });
    }

    response.status(200).json({
      success: true,
      orders: Array.from(groupedOrders.values()).filter(
        (order) => order.balanceDue > 0
      ),
    });
  } catch (error) {
    console.error("Failed to retrieve outstanding orders:", error);

    response.status(500).json({
      success: false,
      message: "Failed to retrieve outstanding orders.",
    });
  } finally {
    connection.release();
  }
});

export default router;
