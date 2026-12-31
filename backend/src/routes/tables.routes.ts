
import { Router, type Request, type Response } from "express";
import jwt from "jsonwebtoken";
import { databaseQuery } from "../database/query";

const router = Router();

const SESSION_COOKIE = "chatabs_session";
const DEFAULT_CAPACITY = 4;
const MIN_CAPACITY = 1;
const MAX_CAPACITY = 100;
const MAX_DESCRIPTION_LENGTH = 255;

type UserRole = "owner" | "admin" | "cashier";
type OrderType = "dine_in" | "takeout" | "delivery";
type OrderStatus = "new" | "preparing" | "ready";
type PaymentStatus = "unpaid" | "partially_paid" | "paid" | "refunded";

interface TableRow {
  id: string;
  tableNumber: string;
  capacity: number | string;
  description: string | null;
  status: "available" | "occupied" | "reserved";
}

interface ActiveOrderRow {
  id: string;
  orderNumber: string;
  orderType: OrderType;
  customerName: string | null;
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
  customerName: string | null;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  subtotal: number;
  total: number;
  notes: string | null;
  createdAt: Date | string;
  items: OrderItemResponse[];
}

interface MutationResult {
  affectedRows: number;
  insertId: number | string;
}

interface ExistingTableRow {
  id: string;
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

const requireManager = async (
  request: Request,
  response: Response
): Promise<boolean> => {
  const role = await getSessionRole(request);

  if (!role) {
    response.status(401).json({
      success: false,
      message: "Please log in to manage restaurant tables.",
    });

    return false;
  }

  if (role !== "owner" && role !== "admin") {
    response.status(403).json({
      success: false,
      message: "You do not have permission to manage restaurant tables.",
    });

    return false;
  }

  return true;
};

const getTableNumber = (request: Request): string | null => {
  const value =
    request.body?.tableNumber ??
    request.body?.table_number;

  if (typeof value !== "string") {
    return null;
  }

  const tableNumber = value.trim();

  if (!tableNumber || tableNumber.length > 30) {
    return null;
  }

  return tableNumber;
};

const getCapacity = (value: unknown): number | null => {
  const capacity =
    typeof value === "number"
      ? value
      : typeof value === "string" && value.trim()
        ? Number(value)
        : NaN;

  if (
    !Number.isInteger(capacity) ||
    capacity < MIN_CAPACITY ||
    capacity > MAX_CAPACITY
  ) {
    return null;
  }

  return capacity;
};

const parseDescription = (
  value: unknown
): { valid: boolean; description: string | null } => {
  if (value === undefined || value === null) {
    return {
      valid: true,
      description: null,
    };
  }

  if (typeof value !== "string") {
    return {
      valid: false,
      description: null,
    };
  }

  const description = value.trim();

  if (description.length > MAX_DESCRIPTION_LENGTH) {
    return {
      valid: false,
      description: null,
    };
  }

  return {
    valid: true,
    description: description || null,
  };
};

const isDuplicateKeyError = (error: unknown): boolean => {
  if (typeof error !== "object" || error === null) {
    return false;
  }

  const databaseError = error as {
    code?: string;
    errno?: number;
  };

  return (
    databaseError.code === "ER_DUP_ENTRY" ||
    databaseError.errno === 1062
  );
};

const isValidTableId = (id: string): boolean => {
  return /^[1-9]\d*$/.test(id);
};

const formatOrder = (
  row: ActiveOrderRow,
  items: OrderItemResponse[]
): ActiveOrderResponse => ({
  id: row.id,
  orderNumber: row.orderNumber,
  type: row.orderType,
  customerName: row.customerName,
  status: row.orderStatus,
  paymentStatus: row.paymentStatus,
  subtotal: Number(row.subtotal),
  total: Number(row.total),
  notes: row.notes,
  createdAt: row.createdAt,
  items,
});

const getTableSelectQuery = `
  SELECT
    CAST(id AS CHAR) AS id,
    table_number AS tableNumber,
    capacity,
    description,
    status
  FROM restaurant_tables
`;

router.post("/", async (request, response) => {
  if (!(await requireManager(request, response))) {
    return;
  }

  const tableNumber = getTableNumber(request);

  if (!tableNumber) {
    response.status(400).json({
      success: false,
      message: "Please provide a valid table number or name.",
    });

    return;
  }

  const capacity = getCapacity(
    request.body?.capacity === undefined
      ? DEFAULT_CAPACITY
      : request.body.capacity
  );

  if (capacity === null) {
    response.status(400).json({
      success: false,
      message: `Seat count must be a whole number between ${MIN_CAPACITY} and ${MAX_CAPACITY}.`,
    });

    return;
  }

  const parsedDescription = parseDescription(
    request.body?.description
  );

  if (!parsedDescription.valid) {
    response.status(400).json({
      success: false,
      message: `Description cannot exceed ${MAX_DESCRIPTION_LENGTH} characters.`,
    });

    return;
  }

  try {
    const result = await databaseQuery<MutationResult>(
      `INSERT INTO restaurant_tables
        (table_number, capacity, description, status)
      VALUES (?, ?, ?, 'available')`,
      [
        tableNumber,
        capacity,
        parsedDescription.description,
      ]
    );

    const tables = await databaseQuery<TableRow[]>(
      `${getTableSelectQuery}
      WHERE id = ?
      LIMIT 1`,
      [result.insertId]
    );

    response.status(201).json({
      success: true,
      message: "Table created successfully.",
      table: tables[0],
    });
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      response.status(409).json({
        success: false,
        message: "A table with that number already exists.",
      });

      return;
    }

    console.error("Failed to create restaurant table:", error);

    response.status(500).json({
      success: false,
      message: "Failed to create restaurant table.",
    });
  }
});

router.put("/:id", async (request, response) => {
  if (!(await requireManager(request, response))) {
    return;
  }

  const id = String(request.params.id ?? "");
  const tableNumber = getTableNumber(request);
  const body = request.body ?? {};

  if (!isValidTableId(id)) {
    response.status(400).json({
      success: false,
      message: "Invalid table ID.",
    });

    return;
  }

  if (!tableNumber) {
    response.status(400).json({
      success: false,
      message: "Please provide a valid table number or name.",
    });

    return;
  }

  const hasCapacity =
    Object.prototype.hasOwnProperty.call(body, "capacity") ||
    Object.prototype.hasOwnProperty.call(body, "seats");

  const capacityValue =
    Object.prototype.hasOwnProperty.call(body, "capacity")
      ? body.capacity
      : body.seats;

  const capacity = hasCapacity
    ? getCapacity(capacityValue)
    : null;

  if (hasCapacity && capacity === null) {
    response.status(400).json({
      success: false,
      message: `Seat count must be a whole number between ${MIN_CAPACITY} and ${MAX_CAPACITY}.`,
    });

    return;
  }

  const hasDescription =
    Object.prototype.hasOwnProperty.call(body, "description");

  const parsedDescription = hasDescription
    ? parseDescription(body.description)
    : null;

  if (parsedDescription && !parsedDescription.valid) {
    response.status(400).json({
      success: false,
      message: `Description cannot exceed ${MAX_DESCRIPTION_LENGTH} characters.`,
    });

    return;
  }

  const updates = ["table_number = ?"];
  const values: Array<string | number | null> = [tableNumber];

  if (hasCapacity) {
    updates.push("capacity = ?");
    values.push(capacity);
  }

  if (hasDescription && parsedDescription) {
    updates.push("description = ?");
    values.push(parsedDescription.description);
  }

  values.push(id);

  try {
    await databaseQuery<MutationResult>(
      `UPDATE restaurant_tables
      SET ${updates.join(", ")}
      WHERE id = ?`,
      values
    );

    const tables = await databaseQuery<TableRow[]>(
      `${getTableSelectQuery}
      WHERE id = ?
      LIMIT 1`,
      [id]
    );

    if (!tables[0]) {
      response.status(404).json({
        success: false,
        message: "Table not found.",
      });

      return;
    }

    response.status(200).json({
      success: true,
      message: "Table updated successfully.",
      table: tables[0],
    });
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      response.status(409).json({
        success: false,
        message: "A table with that number already exists.",
      });

      return;
    }

    console.error("Failed to update restaurant table:", error);

    response.status(500).json({
      success: false,
      message: "Failed to update restaurant table.",
    });
  }
});

router.delete("/:id", async (request, response) => {
  if (!(await requireManager(request, response))) {
    return;
  }

  const id = String(request.params.id ?? "");

  if (!isValidTableId(id)) {
    response.status(400).json({
      success: false,
      message: "Invalid table ID.",
    });

    return;
  }

  try {
    const result = await databaseQuery<MutationResult>(
      `DELETE FROM restaurant_tables
      WHERE id = ?
        AND NOT EXISTS (
          SELECT 1
          FROM customer_orders
          WHERE table_id = ?
        )`,
      [id, id]
    );

    if (result.affectedRows === 0) {
      const existingTables = await databaseQuery<ExistingTableRow[]>(
        `SELECT id
        FROM restaurant_tables
        WHERE id = ?
        LIMIT 1`,
        [id]
      );

      if (!existingTables[0]) {
        response.status(404).json({
          success: false,
          message: "Table not found.",
        });

        return;
      }

      response.status(409).json({
        success: false,
        message:
          "This table is linked to existing orders and cannot be deleted. Rename it or keep it to preserve order history.",
      });

      return;
    }

    response.status(200).json({
      success: true,
      message: "Table deleted successfully.",
    });
  } catch (error) {
    console.error("Failed to delete restaurant table:", error);

    response.status(500).json({
      success: false,
      message: "Failed to delete restaurant table.",
    });
  }
});

router.get("/", async (request, response) => {
  if (!(await requireAuthenticated(request, response))) {
    return;
  }

  try {
    const tables = await databaseQuery<TableRow[]>(
      `${getTableSelectQuery}
      ORDER BY table_number ASC, id ASC`
    );

    const activeOrderRows = await databaseQuery<ActiveOrderRow[]>(
      `SELECT
        CAST(o.id AS CHAR) AS id,
        o.order_number AS orderNumber,
        o.order_type AS orderType,
        o.customer_name AS customerName,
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
      (order) =>
        order.type === "takeout" ||
        order.type === "delivery"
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
        description: table.description || "",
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
