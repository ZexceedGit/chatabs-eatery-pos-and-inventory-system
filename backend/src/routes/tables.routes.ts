
import { Router, type Request, type Response } from "express";
import jwt from "jsonwebtoken";
import { databaseQuery } from "../database/query";

const router = Router();

const SESSION_COOKIE = "chatabs_session";

type UserRole = "owner" | "admin" | "cashier";
type OrderType = "dine_in" | "takeout" | "delivery";
type OrderStatus = "new" | "preparing" | "ready";
type PaymentStatus = "unpaid" | "partially_paid" | "paid" | "refunded";

interface TableRow {
  id: string;
  tableNumber: string;
  capacity: number | string;
  status: "available" | "occupied" | "reserved";
}

interface ActiveOrderRow {
  id: string;
  orderNumber: string;
  orderType: OrderType;
  tableId: string | null;
  orderStatus: OrderStatus;
  paymentStatus: PaymentStatus;
  subtotal: string | number;
  total: string | number;
  notes: string | null;
  createdAt: Date | string;
  itemId: string | null;
  itemName: string | null;
  quantity: string | number | null;
  unitPrice: string | number | null;
  lineTotal: string | number | null;
}

interface OrderItemResponse {
  id: string;
  name: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
}

interface ActiveOrderResponse {
  id: string;
  orderNumber: string;
  type: OrderType;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  subtotal: number;
  total: number;
  notes: string | null;
  createdAt: Date | string;
  items: OrderItemResponse[];
}

const getSessionRole = async (
  request: Request
): Promise<UserRole | null> => {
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

    const users = await databaseQuery<{ role: UserRole }[]>(
      `SELECT role
      FROM users
      WHERE id = ?
        AND is_active = TRUE
      LIMIT 1`,
      [decoded.sub]
    );

    return users[0]?.role ?? null;
  } catch {
    return null;
  }
};

const requireAuthenticated = async (
  request: Request,
  response: Response
): Promise<boolean> => {
  const role = await getSessionRole(request);

  if (!role) {
    response.status(401).json({
      success: false,
      message: "Please log in to view restaurant tables.",
    });

    return false;
  }

  return true;
};

const formatOrder = (
  row: ActiveOrderRow,
  items: OrderItemResponse[]
): ActiveOrderResponse => ({
  id: row.id,
  orderNumber: row.orderNumber,
  type: row.orderType,
  status: row.orderStatus,
  paymentStatus: row.paymentStatus,
  subtotal: Number(row.subtotal),
  total: Number(row.total),
  notes: row.notes,
  createdAt: row.createdAt,
  items,
});

router.get("/", async (request, response) => {
  if (!(await requireAuthenticated(request, response))) {
    return;
  }

  try {
    const tables = await databaseQuery<TableRow[]>(
      `SELECT
        CAST(id AS CHAR) AS id,
        table_number AS tableNumber,
        capacity,
        status
      FROM restaurant_tables
      ORDER BY table_number ASC, id ASC`
    );

    const activeOrderRows = await databaseQuery<ActiveOrderRow[]>(
      `SELECT
        CAST(o.id AS CHAR) AS id,
        o.order_number AS orderNumber,
        o.order_type AS orderType,
        CAST(o.table_id AS CHAR) AS tableId,
        o.status AS orderStatus,
        o.payment_status AS paymentStatus,
        o.subtotal,
        o.total,
        o.notes,
        o.created_at AS createdAt,
        CAST(oi.id AS CHAR) AS itemId,
        oi.item_name_snapshot AS itemName,
        oi.quantity,
        oi.unit_price AS unitPrice,
        oi.line_total AS lineTotal
      FROM customer_orders o
      LEFT JOIN order_items oi
        ON oi.order_id = o.id
        AND oi.kitchen_status <> 'cancelled'
      WHERE o.status IN ('new', 'preparing', 'ready')
      ORDER BY o.created_at ASC, o.id ASC, oi.id ASC`
    );

    const orderMap = new Map<
      string,
      {
        row: ActiveOrderRow;
        items: OrderItemResponse[];
      }
    >();

    for (const row of activeOrderRows) {
      let order = orderMap.get(row.id);

      if (!order) {
        order = {
          row,
          items: [],
        };

        orderMap.set(row.id, order);
      }

      if (
        row.itemId &&
        row.itemName !== null &&
        row.quantity !== null &&
        row.unitPrice !== null &&
        row.lineTotal !== null
      ) {
        order.items.push({
          id: row.itemId,
          name: row.itemName,
          quantity: Number(row.quantity),
          unitPrice: Number(row.unitPrice),
          lineTotal: Number(row.lineTotal),
        });
      }
    }

    const activeOrders = Array.from(orderMap.values()).map(
      ({ row, items }) => formatOrder(row, items)
    );

    const dineInOrders = activeOrders.filter(
      (order) => order.type === "dine_in"
    );

    const offsiteOrders = activeOrders.filter(
      (order) => order.type === "takeout" || order.type === "delivery"
    );

    const ordersByTable = new Map<string, ActiveOrderResponse[]>();

    for (const orderRow of orderMap.values()) {
      const tableId = orderRow.row.tableId;

      if (!tableId) {
        continue;
      }

      const order = formatOrder(orderRow.row, orderRow.items);
      const currentOrders = ordersByTable.get(tableId) || [];

      currentOrders.push(order);
      ordersByTable.set(tableId, currentOrders);
    }

    const tableResponses = tables.map((table) => {
      const orders = ordersByTable.get(table.id) || [];

      const status =
        orders.length > 0
          ? "occupied"
          : table.status === "reserved"
            ? "reserved"
            : "available";

      return {
        id: table.id,
        tableNumber: table.tableNumber,
        name: table.tableNumber,
        capacity: Number(table.capacity),
        seats: `${Number(table.capacity)} ${
          Number(table.capacity) === 1 ? "seat" : "seats"
        }`,
        status,
        orders,
      };
    });

    response.status(200).json({
      success: true,
      tables: tableResponses,
      offsiteOrders,
      summary: {
        totalTables: tableResponses.length,
        availableTables: tableResponses.filter(
          (table) => table.status === "available"
        ).length,
        occupiedTables: tableResponses.filter(
          (table) => table.status === "occupied"
        ).length,
        reservedTables: tableResponses.filter(
          (table) => table.status === "reserved"
        ).length,
        activeDineInOrders: dineInOrders.length,
        activeOffsiteOrders: offsiteOrders.length,
      },
    });
  } catch (error) {
    console.error("Failed to retrieve restaurant tables:", error);

    response.status(500).json({
      success: false,
      message: "Failed to retrieve restaurant tables and active orders.",
    });
  }
});

export default router;
