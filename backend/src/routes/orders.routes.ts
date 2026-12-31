
import { Router, type Request } from "express";
import jwt from "jsonwebtoken";
import { randomUUID } from "node:crypto";
import { databasePool } from "../config/database";
import {
  enqueueOrderExcelSync,
  startExcelSyncWorker,
} from "../services/excel-sync.service";

const router = Router();

startExcelSyncWorker();

const SESSION_COOKIE = "chatabs_session";

type UserRole = "owner" | "admin" | "cashier";
type OrderType = "dine_in" | "takeout" | "delivery";
type OrderStatus = "new" | "preparing" | "ready" | "completed" | "cancelled";
type PaymentStatus = "unpaid" | "partially_paid" | "paid" | "refunded";
type KitchenItemStatus = "new" | "cooking" | "ready" | "served" | "cancelled";
type KitchenAction = "start" | "ready" | "served";
type PaymentMethod = "cash" | "gcash" | "card" | "other";

interface SessionUser {
  id: string;
  role: UserRole;
}

interface MenuItemRow {
  id: string;
  name: string;
  price: string | number;
}

interface AddOnRow {
  id: string;
  name: string;
  price: string | number;
}

interface RecipeUsageRow {
  menuItemId: string;
  menuItemName: string;
  inventoryItemId: string;
  ingredientName: string;
  unit: string;
  quantityRequired: string | number;
}

interface AddOnRecipeUsageRow {
  addOnId: string;
  addOnName: string;
  inventoryItemId: string;
  ingredientName: string;
  unit: string;
  quantityRequired: string | number;
}

interface InventoryStockRow {
  id: string;
  name: string;
  unit: string;
  currentStock: string | number;
  costPerUnit: string | number;
  isActive: boolean | number;
}

interface StockMovementRow {
  inventoryItemId: string;
  quantity: string | number;
  unitCost: string | number | null;
  notes: string | null;
}

interface TableRow {
  id: string;
  status: "available" | "occupied" | "reserved";
}

interface InsertResult {
  insertId: bigint | number | string;
}

interface ModifyResult {
  affectedRows: number;
}

interface OrderItemInput {
  menuItemId: string;
  quantity: number;
  extraIds: string[];
  notes: string | null;
}

interface CreateOrderInput {
  orderType: OrderType;
  customerName: string | null;
  tableId: string | null;
  notes: string | null;
  items: OrderItemInput[];
}

interface OrderStatusRow {
  id: string;
  status: OrderStatus;
  payment_status: PaymentStatus;
}

interface KitchenItemStatusRow {
  kitchen_status: KitchenItemStatus;
}

interface KitchenOrderRow {
  id: string;
  orderNumber: string;
  orderType: OrderType;
  customerName: string | null;
  status: OrderStatus;
  createdAt: Date | string;
  tableNumber: string | null;
  itemId: string;
  itemName: string;
  quantity: number | string;
  itemNotes: string | null;
  itemStatus: KitchenItemStatus;
}

interface KitchenOrderItemResponse {
  id: string;
  name: string;
  quantity: number;
  notes: string | null;
}

interface KitchenOrderResponse {
  id: string;
  orderNumber: string;
  orderType: OrderType;
  customerName: string | null;
  source: string;
  status: OrderStatus;
  createdAt: Date | string;
  items: KitchenOrderItemResponse[];
}

interface PaymentInput {
  paymentMethod: PaymentMethod;
  amount: number;
  amountTendered: number | null;
  referenceNumber: string | null;
}

interface PaymentTotalsRow {
  paidTotal: string | number;
}

interface PendingItemsRow {
  pendingItems: number | string;
}

interface OrderPaymentRow {
  id: string;
  status: OrderStatus;
  payment_status: PaymentStatus;
  total: string | number;
}

interface CancellationOrderRow {
  id: string;
  orderNumber: string;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
}

class OrderError extends Error {
  statusCode: number;

  constructor(message: string, statusCode: number) {
    super(message);
    this.name = "OrderError";
    this.statusCode = statusCode;
  }
}

const isRecord = (value: unknown): value is Record<string, unknown> => {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value)
  );
};

const isValidDatabaseId = (value: unknown): value is string => {
  if (typeof value !== "string" || !/^[1-9]\d*$/.test(value)) {
    return false;
  }

  try {
    return BigInt(value) <= 18446744073709551615n;
  } catch {
    return false;
  }
};

const roundMoney = (value: number): number => {
  return Math.round((value + Number.EPSILON) * 100) / 100;
};

const roundQuantity = (value: number): number => {
  return Math.round((value + Number.EPSILON) * 1000) / 1000;
};

const formatQuantity = (value: number): string => {
  return value.toFixed(3).replace(/\.?0+$/, "");
};

const isValidMoney = (value: unknown): boolean => {
  if (
    (typeof value !== "number" && typeof value !== "string") ||
    String(value).trim() === ""
  ) {
    return false;
  }

  const amount = Number(value);

  return (
    Number.isFinite(amount) &&
    amount >= 0 &&
    amount <= 9999999999.99 &&
    Math.abs(amount * 100 - Math.round(amount * 100)) < 0.000001
  );
};

const parseOrderInput = (
  input: unknown
):
  | { success: true; data: CreateOrderInput }
  | { success: false; message: string } => {
  if (!isRecord(input)) {
    return { success: false, message: "Invalid order request." };
  }

  if (
    input.orderType !== "dine_in" &&
    input.orderType !== "takeout" &&
    input.orderType !== "delivery"
  ) {
    return { success: false, message: "Invalid order type." };
  }

  let customerName: string | null = null;

  if (input.customerName !== undefined && input.customerName !== null) {
    if (typeof input.customerName !== "string") {
      return {
        success: false,
        message: "Customer name must be text.",
      };
    }

    customerName = input.customerName.trim() || null;

    if (customerName && customerName.length > 100) {
      return {
        success: false,
        message: "Customer name cannot exceed 100 characters.",
      };
    }
  }

  let tableId: string | null = null;

  if (input.orderType === "dine_in") {
    if (!isValidDatabaseId(input.tableId)) {
      return {
        success: false,
        message: "Select a valid table for dine-in orders.",
      };
    }

    tableId = input.tableId;
  } else if (
    input.tableId !== undefined &&
    input.tableId !== null &&
    input.tableId !== ""
  ) {
    return {
      success: false,
      message: "Takeout and delivery orders cannot have a table assignment.",
    };
  }

  let notes: string | null = null;

  if (input.notes !== undefined && input.notes !== null) {
    if (typeof input.notes !== "string") {
      return { success: false, message: "Order notes must be text." };
    }

    notes = input.notes.trim() || null;

    if (notes && notes.length > 2000) {
      return {
        success: false,
        message: "Order notes cannot exceed 2,000 characters.",
      };
    }
  }

  if (!Array.isArray(input.items) || input.items.length === 0) {
    return {
      success: false,
      message: "Add at least one item to the order.",
    };
  }

  if (input.items.length > 50) {
    return {
      success: false,
      message: "An order cannot contain more than 50 different items.",
    };
  }

  const items: OrderItemInput[] = [];

  for (const item of input.items) {
    if (!isRecord(item) || !isValidDatabaseId(item.menuItemId)) {
      return {
        success: false,
        message: "An order contains an invalid menu item.",
      };
    }

    const quantity =
      typeof item.quantity === "number" ||
      typeof item.quantity === "string"
        ? Number(item.quantity)
        : NaN;

    if (
      !Number.isFinite(quantity) ||
      quantity <= 0 ||
      quantity > 9999999.999 ||
      Math.round(quantity * 1000) !== quantity * 1000
    ) {
      return {
        success: false,
        message: "Each item must have a valid quantity.",
      };
    }

    if (
      item.extraIds !== undefined &&
      (!Array.isArray(item.extraIds) || item.extraIds.length > 10)
    ) {
      return {
        success: false,
        message: "Each item can have at most 10 extras.",
      };
    }

    if (
      item.extraIds === undefined &&
      Array.isArray(item.extras) &&
      item.extras.length > 0
    ) {
      return {
        success: false,
        message: "The POS must send extra IDs instead of extra names and prices. Refresh the menu and try again.",
      };
    }

    const extraIds: string[] = [];

    for (const extraId of (item.extraIds as unknown[] | undefined) || []) {
      if (!isValidDatabaseId(extraId)) {
        return {
          success: false,
          message: "An item contains an invalid extra selection.",
        };
      }

      extraIds.push(extraId);
    }

    if (new Set(extraIds).size !== extraIds.length) {
      return {
        success: false,
        message: "The same extra cannot be selected more than once for one item.",
      };
    }

    let itemNotes: string | null = null;

    if (item.notes !== undefined && item.notes !== null) {
      if (typeof item.notes !== "string") {
        return {
          success: false,
          message: "Item notes must be text.",
        };
      }

      itemNotes = item.notes.trim() || null;

      if (itemNotes && itemNotes.length > 200) {
        return {
          success: false,
          message: "Item notes cannot exceed 200 characters.",
        };
      }
    }

    items.push({
      menuItemId: item.menuItemId,
      quantity,
      extraIds,
      notes: itemNotes,
    });
  }

  return {
    success: true,
    data: {
      orderType: input.orderType,
      customerName,
      tableId,
      notes,
      items,
    },
  };
};

const parsePaymentInput = (
  input: unknown
):
  | { success: true; data: PaymentInput }
  | { success: false; message: string } => {
  if (!isRecord(input)) {
    return {
      success: false,
      message: "Invalid payment request.",
    };
  }

  if (
    input.paymentMethod !== "cash" &&
    input.paymentMethod !== "gcash" &&
    input.paymentMethod !== "card" &&
    input.paymentMethod !== "other"
  ) {
    return {
      success: false,
      message: "Select a valid payment method.",
    };
  }

  if (
    !isValidMoney(input.amount) ||
    Number(input.amount) <= 0
  ) {
    return {
      success: false,
      message: "Enter a valid payment amount.",
    };
  }

  const amount = roundMoney(Number(input.amount));

  let amountTendered: number | null = null;

  if (input.paymentMethod === "cash") {
    if (
      !isValidMoney(input.amountTendered) ||
      Number(input.amountTendered) < amount
    ) {
      return {
        success: false,
        message: "Cash received must be equal to or greater than the payment amount.",
      };
    }

    amountTendered = roundMoney(Number(input.amountTendered));
  }

  let referenceNumber: string | null = null;

  if (
    input.referenceNumber !== undefined &&
    input.referenceNumber !== null
  ) {
    if (typeof input.referenceNumber !== "string") {
      return {
        success: false,
        message: "Reference number must be text.",
      };
    }

    referenceNumber = input.referenceNumber.trim() || null;

    if (referenceNumber && referenceNumber.length > 100) {
      return {
        success: false,
        message: "Reference number cannot exceed 100 characters.",
      };
    }
  }

  return {
    success: true,
    data: {
      paymentMethod: input.paymentMethod,
      amount,
      amountTendered,
      referenceNumber,
    },
  };
};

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

const generateOrderNumber = (): string => {
  const timestamp = new Date()
    .toISOString()
    .replace(/[-:.TZ]/g, "")
    .slice(0, 14);

  return `CH-${timestamp}-${randomUUID().slice(0, 6).toUpperCase()}`;
};

const parseKitchenAction = (input: unknown): KitchenAction | null => {
  if (!isRecord(input)) return null;

  if (
    input.action === "start" ||
    input.action === "ready" ||
    input.action === "served"
  ) {
    return input.action;
  }

  return null;
};

const formatKitchenNotes = (rawNotes: string | null): string | null => {
  if (!rawNotes) return null;

  try {
    const parsed = JSON.parse(rawNotes) as {
      extras?: { name: string; price: string | number }[];
      notes?: string | null;
    };

    const parts: string[] = [];

    if (Array.isArray(parsed.extras) && parsed.extras.length > 0) {
      parts.push(
        `Extras: ${parsed.extras
          .map((extra) =>
            Number(extra.price) > 0
              ? `${extra.name} (+₱${Number(extra.price).toFixed(2)})`
              : extra.name
          )
          .join(", ")}`
      );
    }

    if (parsed.notes) {
      parts.push(`Kitchen note: ${parsed.notes}`);
    }

    return parts.length > 0 ? parts.join("\n") : null;
  } catch {
    return rawNotes;
  }
};

router.get("/kitchen", async (request, response) => {
  const user = await getSessionUser(request);

  if (!user) {
    response.status(401).json({
      success: false,
      message: "Please log in to view kitchen orders.",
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
        co.customer_name AS customerName,
        co.status AS status,
        co.created_at AS createdAt,
        rt.table_number AS tableNumber,
        CAST(oi.id AS CHAR) AS itemId,
        oi.item_name_snapshot AS itemName,
        oi.quantity AS quantity,
        oi.notes AS itemNotes,
        oi.kitchen_status AS itemStatus
      FROM customer_orders co
      INNER JOIN order_items oi
        ON oi.order_id = co.id
      LEFT JOIN restaurant_tables rt
        ON rt.id = co.table_id
      WHERE co.status IN ('new', 'preparing', 'ready')
        AND oi.kitchen_status IN ('new', 'cooking', 'ready')
      ORDER BY co.created_at ASC, oi.id ASC`
    ) as KitchenOrderRow[];

    const groupedOrders = new Map<string, KitchenOrderResponse>();

    for (const row of rows) {
      let order = groupedOrders.get(row.id);

      if (!order) {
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
          customerName: row.customerName,
          source,
          status: row.status,
          createdAt: row.createdAt,
          items: [],
        };

        groupedOrders.set(row.id, order);
      }

      order.items.push({
        id: row.itemId,
        name: row.itemName,
        quantity: Number(row.quantity),
        notes: formatKitchenNotes(row.itemNotes),
      });
    }

    response.status(200).json({
      success: true,
      orders: Array.from(groupedOrders.values()),
    });
  } catch (error) {
    console.error("Failed to retrieve kitchen orders:", error);

    response.status(500).json({
      success: false,
      message: "Failed to retrieve kitchen orders.",
    });
  } finally {
    connection.release();
  }
});

router.patch("/:id/kitchen-status", async (request, response) => {
  const user = await getSessionUser(request);

  if (!user) {
    response.status(401).json({
      success: false,
      message: "Please log in to update kitchen orders.",
    });

    return;
  }

  const orderId = request.params.id;

  if (!isValidDatabaseId(orderId)) {
    response.status(400).json({
      success: false,
      message: "Invalid order ID.",
    });

    return;
  }

  const action = parseKitchenAction(request.body);

  if (!action) {
    response.status(400).json({
      success: false,
      message: "Invalid kitchen action.",
    });

    return;
  }

  const expectedOrderStatus: Record<KitchenAction, OrderStatus> = {
    start: "new",
    ready: "preparing",
    served: "ready",
  };

  const expectedItemStatus: Record<KitchenAction, KitchenItemStatus> = {
    start: "new",
    ready: "cooking",
    served: "ready",
  };

  const connection = await databasePool.getConnection();

  try {
    await connection.beginTransaction();

    const orders = await connection.query(
      `SELECT
        CAST(id AS CHAR) AS id,
        status,
        payment_status
      FROM customer_orders
      WHERE id = ?
      LIMIT 1
      FOR UPDATE`,
      [orderId]
    ) as OrderStatusRow[];

    const order = orders[0];

    if (!order) {
      throw new OrderError("Order not found.", 404);
    }

    if (order.status !== expectedOrderStatus[action]) {
      throw new OrderError(
        "This order has already changed or cannot perform that action. Refresh the kitchen board.",
        409
      );
    }

    const items = await connection.query(
      `SELECT kitchen_status
      FROM order_items
      WHERE order_id = ?
      FOR UPDATE`,
      [orderId]
    ) as KitchenItemStatusRow[];

    if (
      items.length === 0 ||
      items.some(
        (item) => item.kitchen_status !== expectedItemStatus[action]
      )
    ) {
      throw new OrderError(
        "The order items are not in the expected kitchen stage. Refresh the kitchen board.",
        409
      );
    }

    if (action === "start") {
      await connection.query(
        `UPDATE customer_orders
        SET status = 'preparing'
        WHERE id = ?
          AND status = 'new'`,
        [orderId]
      );

      await connection.query(
        `UPDATE order_items
        SET kitchen_status = 'cooking'
        WHERE order_id = ?
          AND kitchen_status = 'new'`,
        [orderId]
      );
    }

    if (action === "ready") {
      await connection.query(
        `UPDATE customer_orders
        SET status = 'ready'
        WHERE id = ?
          AND status = 'preparing'`,
        [orderId]
      );

      await connection.query(
        `UPDATE order_items
        SET kitchen_status = 'ready'
        WHERE order_id = ?
          AND kitchen_status = 'cooking'`,
        [orderId]
      );
    }

    let updatedOrderStatus: OrderStatus = order.status;

    if (action === "served") {
      await connection.query(
        `UPDATE order_items
        SET kitchen_status = 'served'
        WHERE order_id = ?
          AND kitchen_status = 'ready'`,
        [orderId]
      );

      const pendingRows = await connection.query(
        `SELECT COUNT(*) AS pendingItems
        FROM order_items
        WHERE order_id = ?
          AND kitchen_status NOT IN ('served', 'cancelled')`,
        [orderId]
      ) as PendingItemsRow[];

      const pendingItems = Number(pendingRows[0]?.pendingItems ?? 0);

      if (pendingItems === 0 && order.payment_status === "paid") {
        await connection.query(
          `UPDATE customer_orders
          SET status = 'completed'
          WHERE id = ?
            AND payment_status = 'paid'`,
          [orderId]
        );

        updatedOrderStatus = "completed";
      } else {
        updatedOrderStatus = "ready";
      }
    }

    if (action === "start") updatedOrderStatus = "preparing";
    if (action === "ready") updatedOrderStatus = "ready";

    await enqueueOrderExcelSync(connection, orderId);
    await connection.commit();

    const messages: Record<KitchenAction, string> = {
      start: "Order moved to Cooking.",
      ready: "Order marked as Ready.",
      served: updatedOrderStatus === "completed"
        ? "Order served and completed."
        : "Order marked as Served.",
    };

    response.status(200).json({
      success: true,
      message: messages[action],
      order: {
        id: orderId,
        action,
        status: updatedOrderStatus,
        kitchenStatus:
          action === "served"
            ? "served"
            : action === "start"
              ? "cooking"
              : "ready",
      },
    });
  } catch (error) {
    try {
      await connection.rollback();
    } catch (rollbackError) {
      console.error("Kitchen update rollback failed:", rollbackError);
    }

    if (error instanceof OrderError) {
      response.status(error.statusCode).json({
        success: false,
        message: error.message,
      });

      return;
    }

    console.error("Failed to update kitchen order:", error);

    response.status(500).json({
      success: false,
      message: "Failed to update the kitchen order.",
    });
  } finally {
    connection.release();
  }
});

router.patch("/:id/cancel", async (request, response) => {
  const user = await getSessionUser(request);

  if (!user) {
    response.status(401).json({
      success: false,
      message: "Please log in to cancel orders.",
    });

    return;
  }

  const orderId = request.params.id;

  if (!isValidDatabaseId(orderId)) {
    response.status(400).json({
      success: false,
      message: "Invalid order ID.",
    });

    return;
  }

  const connection = await databasePool.getConnection();

  try {
    await connection.beginTransaction();

    const orderRows = await connection.query(
      `SELECT
        CAST(id AS CHAR) AS id,
        order_number AS orderNumber,
        status,
        payment_status AS paymentStatus
      FROM customer_orders
      WHERE id = ?
      LIMIT 1
      FOR UPDATE`,
      [orderId]
    ) as CancellationOrderRow[];

    const order = orderRows[0];

    if (!order) {
      throw new OrderError("Order not found.", 404);
    }

    if (order.status === "cancelled" || order.status === "completed") {
      throw new OrderError(
        "This order has already been closed and cannot be cancelled.",
        409
      );
    }

    if (order.paymentStatus !== "unpaid") {
      throw new OrderError(
        "Only unpaid orders can be cancelled. Orders with recorded payments need a refund workflow first.",
        409
      );
    }

    const saleMovements = await connection.query(
      `SELECT
        CAST(inventory_item_id AS CHAR) AS inventoryItemId,
        quantity,
        unit_cost AS unitCost,
        notes
      FROM stock_movements
      WHERE movement_type = 'sale_usage'
        AND reference_type = 'customer_order'
        AND reference_id = ?
      ORDER BY inventory_item_id ASC, id ASC
      FOR UPDATE`,
      [orderId]
    ) as StockMovementRow[];

    let restoredIngredientMovements = 0;

    if (order.status === "new" && saleMovements.length > 0) {
      const inventoryItemIds = [
        ...new Set(saleMovements.map((movement) => movement.inventoryItemId)),
      ].sort((a, b) => {
        const first = BigInt(a);
        const second = BigInt(b);
        return first < second ? -1 : first > second ? 1 : 0;
      });

      const placeholders = inventoryItemIds.map(() => "?").join(", ");

      const lockedInventory = await connection.query(
        `SELECT CAST(id AS CHAR) AS id
        FROM inventory_items
        WHERE id IN (${placeholders})
        ORDER BY id ASC
        FOR UPDATE`,
        inventoryItemIds
      ) as { id: string }[];

      if (lockedInventory.length !== inventoryItemIds.length) {
        throw new OrderError(
          "One or more inventory ingredients could not be found. The cancellation was not completed.",
          409
        );
      }

      const restoreTotals = new Map<string, number>();

      for (const movement of saleMovements) {
        const current = restoreTotals.get(movement.inventoryItemId) || 0;
        restoreTotals.set(
          movement.inventoryItemId,
          roundQuantity(current + Number(movement.quantity))
        );
      }

      for (const [inventoryItemId, quantity] of restoreTotals) {
        await connection.query(
          `UPDATE inventory_items
          SET current_stock = current_stock + ?
          WHERE id = ?`,
          [quantity.toFixed(3), inventoryItemId]
        );
      }

      for (const movement of saleMovements) {
        await connection.query(
          `INSERT INTO stock_movements (
            inventory_item_id,
            movement_type,
            quantity,
            unit_cost,
            reference_type,
            reference_id,
            notes,
            created_by
          ) VALUES (?, 'return', ?, ?, 'customer_order_cancel', ?, ?, ?)`,
          [
            movement.inventoryItemId,
            roundQuantity(Number(movement.quantity)).toFixed(3),
            movement.unitCost === null
              ? null
              : roundMoney(Number(movement.unitCost)),
            orderId,
            `Restored because unpaid order ${order.orderNumber} was cancelled before preparation. Original movement: ${movement.notes || "Recipe stock usage."}`,
            user.id,
          ]
        );

        restoredIngredientMovements += 1;
      }
    } else if (saleMovements.length > 0) {
      await connection.query(
        `UPDATE stock_movements
        SET
          movement_type = 'waste',
          notes = CONCAT(
            COALESCE(notes, ''),
            ' | Reclassified as waste because order ',
            ?,
            ' was cancelled after preparation started.'
          )
        WHERE movement_type = 'sale_usage'
          AND reference_type = 'customer_order'
          AND reference_id = ?`,
        [order.orderNumber, orderId]
      );
    }

    await connection.query(
      `UPDATE customer_orders
      SET status = 'cancelled'
      WHERE id = ?
        AND status NOT IN ('completed', 'cancelled')`,
      [orderId]
    );

    await enqueueOrderExcelSync(connection, orderId);
    await connection.commit();

    response.status(200).json({
      success: true,
      message: order.status === "new"
        ? saleMovements.length > 0
          ? "Order cancelled. Recipe ingredients were returned to inventory."
          : "Order cancelled. No recipe stock was deducted for this order."
        : saleMovements.length > 0
          ? "Order cancelled. Ingredients consumed during preparation remain deducted and were recorded as waste."
          : "Order cancelled.",
      order: {
        id: orderId,
        status: "cancelled",
        restoredIngredientMovements,
      },
    });
  } catch (error) {
    try {
      await connection.rollback();
    } catch (rollbackError) {
      console.error("Order cancellation rollback failed:", rollbackError);
    }

    if (error instanceof OrderError) {
      response.status(error.statusCode).json({
        success: false,
        message: error.message,
      });

      return;
    }

    console.error("Failed to cancel order:", error);

    response.status(500).json({
      success: false,
      message: "Failed to cancel the order.",
    });
  } finally {
    connection.release();
  }
});

router.post("/:id/payments", async (request, response) => {
  const user = await getSessionUser(request);

  if (!user) {
    response.status(401).json({
      success: false,
      message: "Please log in to process a payment.",
    });

    return;
  }

  const orderId = request.params.id;

  if (!isValidDatabaseId(orderId)) {
    response.status(400).json({
      success: false,
      message: "Invalid order ID.",
    });

    return;
  }

  const validation = parsePaymentInput(request.body);

  if (!validation.success) {
    response.status(400).json({
      success: false,
      message: validation.message,
    });

    return;
  }

  const payment = validation.data;
  const connection = await databasePool.getConnection();

  try {
    await connection.beginTransaction();

    const orderRows = await connection.query(
      `SELECT
        CAST(id AS CHAR) AS id,
        status,
        payment_status,
        total
      FROM customer_orders
      WHERE id = ?
      LIMIT 1
      FOR UPDATE`,
      [orderId]
    ) as OrderPaymentRow[];

    const order = orderRows[0];

    if (!order) {
      throw new OrderError("Order not found.", 404);
    }

    if (order.status === "cancelled" || order.status === "completed") {
      throw new OrderError(
        "This order can no longer receive payments.",
        409
      );
    }

    if (
      order.payment_status === "paid" ||
      order.payment_status === "refunded"
    ) {
      throw new OrderError(
        "This order is already fully paid or refunded.",
        409
      );
    }

    const total = roundMoney(Number(order.total));

    const paymentTotals = await connection.query(
      `SELECT
        COALESCE(SUM(amount), 0) AS paidTotal
      FROM payments
      WHERE order_id = ?
        AND payment_status = 'completed'`,
      [orderId]
    ) as PaymentTotalsRow[];

    const paidSoFar = roundMoney(
      Number(paymentTotals[0]?.paidTotal ?? 0)
    );

    const balanceDue = roundMoney(total - paidSoFar);

    if (balanceDue <= 0) {
      throw new OrderError(
        "This order has no remaining balance.",
        409
      );
    }

    if (payment.amount > balanceDue) {
      throw new OrderError(
        `Payment amount exceeds the remaining balance of PHP ${balanceDue.toFixed(2)}.`,
        400
      );
    }

    const changeAmount =
      payment.paymentMethod === "cash" && payment.amountTendered !== null
        ? roundMoney(payment.amountTendered - payment.amount)
        : 0;

    const paymentResult = await connection.query(
      `INSERT INTO payments (
        order_id,
        payment_method,
        amount,
        amount_tendered,
        change_amount,
        reference_number,
        payment_status,
        received_by
      ) VALUES (?, ?, ?, ?, ?, ?, 'completed', ?)`,
      [
        orderId,
        payment.paymentMethod,
        payment.amount,
        payment.amountTendered,
        changeAmount,
        payment.referenceNumber,
        user.id,
      ]
    ) as unknown as InsertResult;

    const newPaidTotal = roundMoney(paidSoFar + payment.amount);
    const fullyPaid = newPaidTotal >= total;
    const newPaymentStatus: PaymentStatus = fullyPaid
      ? "paid"
      : "partially_paid";

    const pendingRows = await connection.query(
      `SELECT COUNT(*) AS pendingItems
      FROM order_items
      WHERE order_id = ?
        AND kitchen_status NOT IN ('served', 'cancelled')`,
      [orderId]
    ) as PendingItemsRow[];

    const pendingItems = Number(pendingRows[0]?.pendingItems ?? 0);
    const canCompleteOrder = fullyPaid && pendingItems === 0;

    await connection.query(
      `UPDATE customer_orders
      SET
        payment_status = ?,
        status = ?
      WHERE id = ?`,
      [
        newPaymentStatus,
        canCompleteOrder ? "completed" : order.status,
        orderId,
      ]
    );

    await enqueueOrderExcelSync(connection, orderId);
    await connection.commit();

    response.status(201).json({
      success: true,
      message: fullyPaid
        ? canCompleteOrder
          ? "Payment completed. Order is now closed."
          : "Payment completed. The order will close after all items are served."
        : "Partial payment recorded successfully.",
      payment: {
        id: String(paymentResult.insertId),
        orderId,
        paymentMethod: payment.paymentMethod,
        amount: payment.amount,
        amountTendered: payment.amountTendered,
        changeAmount,
        referenceNumber: payment.referenceNumber,
        paymentStatus: "completed",
      },
      order: {
        id: orderId,
        total,
        paidAmount: newPaidTotal,
        balanceDue: roundMoney(total - newPaidTotal),
        paymentStatus: newPaymentStatus,
        status: canCompleteOrder ? "completed" : order.status,
      },
    });
  } catch (error) {
    try {
      await connection.rollback();
    } catch (rollbackError) {
      console.error("Payment rollback failed:", rollbackError);
    }

    if (error instanceof OrderError) {
      response.status(error.statusCode).json({
        success: false,
        message: error.message,
      });

      return;
    }

    console.error("Failed to process payment:", error);

    response.status(500).json({
      success: false,
      message: "Failed to process payment.",
    });
  } finally {
    connection.release();
  }
});

router.post("/", async (request, response) => {
  const user = await getSessionUser(request);

  if (!user) {
    response.status(401).json({
      success: false,
      message: "Please log in to create an order.",
    });

    return;
  }

  const validation = parseOrderInput(request.body);

  if (!validation.success) {
    response.status(400).json({
      success: false,
      message: validation.message,
    });

    return;
  }

  const data = validation.data;
  const connection = await databasePool.getConnection();

  try {
    await connection.beginTransaction();

    if (data.tableId) {
      const tables = await connection.query(
        `SELECT
          CAST(id AS CHAR) AS id,
          status
        FROM restaurant_tables
        WHERE id = ?
        LIMIT 1
        FOR UPDATE`,
        [data.tableId]
      ) as TableRow[];

      if (!tables[0]) {
        throw new OrderError("The selected table does not exist.", 404);
      }

      if (tables[0].status === "reserved") {
        throw new OrderError(
          "The selected table is reserved. Choose another table.",
          409
        );
      }
    }

    const uniqueMenuItemIds = [
      ...new Set(data.items.map((item) => item.menuItemId)),
    ];

    const menuPlaceholders = uniqueMenuItemIds.map(() => "?").join(", ");

    const menuItems = await connection.query(
      `SELECT
        CAST(id AS CHAR) AS id,
        name,
        price
      FROM menu_items
      WHERE id IN (${menuPlaceholders})
        AND is_active = TRUE
        AND is_available = TRUE
      FOR UPDATE`,
      uniqueMenuItemIds
    ) as MenuItemRow[];

    const menuItemMap = new Map(
      menuItems.map((item) => [item.id, item])
    );

    if (menuItemMap.size !== uniqueMenuItemIds.length) {
      throw new OrderError(
        "One or more products are unavailable or no longer exist. Refresh the menu and try again.",
        409
      );
    }

    const selectedAddOnIds = [
      ...new Set(data.items.flatMap((item) => item.extraIds)),
    ].sort((a, b) => {
      const first = BigInt(a);
      const second = BigInt(b);
      return first < second ? -1 : first > second ? 1 : 0;
    });

    let selectedAddOns: AddOnRow[] = [];

    if (selectedAddOnIds.length > 0) {
      const addOnPlaceholders = selectedAddOnIds
        .map(() => "?")
        .join(", ");

      selectedAddOns = await connection.query(
        `SELECT
          CAST(id AS CHAR) AS id,
          name,
          price
        FROM add_ons
        WHERE id IN (${addOnPlaceholders})
          AND is_active = TRUE
        ORDER BY id ASC
        FOR UPDATE`,
        selectedAddOnIds
      ) as AddOnRow[];
    }

    const selectedAddOnMap = new Map(
      selectedAddOns.map((addOn) => [addOn.id, addOn])
    );

    if (selectedAddOnMap.size !== selectedAddOnIds.length) {
      throw new OrderError(
        "One or more selected add-ons are unavailable. Refresh the add-ons list and try again.",
        409
      );
    }

    const orderLines = data.items.map((item) => {
      const menuItem = menuItemMap.get(item.menuItemId);

      if (!menuItem) {
        throw new OrderError(
          "One or more products are unavailable.",
          409
        );
      }

      const extras = item.extraIds.map((addOnId) => {
        const addOn = selectedAddOnMap.get(addOnId);

        if (!addOn) {
          throw new OrderError(
            `One or more add-ons selected for ${menuItem.name} are unavailable. Refresh the add-ons list and try again.`,
            409
          );
        }

        return {
          id: addOn.id,
          name: addOn.name,
          price: roundMoney(Number(addOn.price)),
        };
      });

      const unitPrice = roundMoney(Number(menuItem.price));
      const extrasTotal = roundMoney(
        extras.reduce((total, extra) => total + extra.price, 0)
      );

      const lineTotal = roundMoney(
        (unitPrice + extrasTotal) * item.quantity
      );

      const storedNotes =
        extras.length > 0 || item.notes
          ? JSON.stringify({
              extras,
              notes: item.notes,
            })
          : null;

      if (storedNotes && storedNotes.length > 500) {
        throw new OrderError(
          `Extras or notes for ${menuItem.name} are too long.`,
          400
        );
      }

      return {
        menuItemId: item.menuItemId,
        name: menuItem.name,
        unitPrice,
        extras,
        extrasTotal,
        quantity: item.quantity,
        lineTotal,
        storedNotes,
        notes: item.notes,
      };
    });

    const subtotal = roundMoney(
      orderLines.reduce((total, item) => total + item.lineTotal, 0)
    );

    const discount = 0;
    const total = roundMoney(subtotal - discount);
    const orderNumber = generateOrderNumber();

    const orderResult = await connection.query(
      `INSERT INTO customer_orders (
        order_number,
        order_type,
        customer_name,
        table_id,
        status,
        payment_status,
        subtotal,
        discount,
        total,
        notes,
        created_by
      ) VALUES (?, ?, ?, ?, 'new', 'unpaid', ?, ?, ?, ?, ?)`,
      [
        orderNumber,
        data.orderType,
        data.customerName,
        data.tableId,
        subtotal,
        discount,
        total,
        data.notes,
        user.id,
      ]
    ) as unknown as InsertResult;

    const orderId = String(orderResult.insertId);

    for (const item of orderLines) {
      await connection.query(
        `INSERT INTO order_items (
          order_id,
          menu_item_id,
          item_name_snapshot,
          unit_price,
          quantity,
          line_total,
          kitchen_status,
          notes
        ) VALUES (?, ?, ?, ?, ?, ?, 'new', ?)`,
        [
          orderId,
          item.menuItemId,
          item.name,
          item.unitPrice,
          item.quantity,
          item.lineTotal,
          item.storedNotes,
        ]
      );
    }

    const orderedQuantityByMenuItem = new Map<string, number>();

    for (const item of data.items) {
      const currentQuantity =
        orderedQuantityByMenuItem.get(item.menuItemId) || 0;

      orderedQuantityByMenuItem.set(
        item.menuItemId,
        roundQuantity(currentQuantity + item.quantity)
      );
    }

    const recipeRows = await connection.query(
      `SELECT
        CAST(ri.menu_item_id AS CHAR) AS menuItemId,
        mi.name AS menuItemName,
        CAST(ri.inventory_item_id AS CHAR) AS inventoryItemId,
        ii.name AS ingredientName,
        ii.unit,
        ri.quantity_required AS quantityRequired
      FROM recipe_ingredients ri
      INNER JOIN menu_items mi
        ON mi.id = ri.menu_item_id
      INNER JOIN inventory_items ii
        ON ii.id = ri.inventory_item_id
      WHERE ri.menu_item_id IN (${menuPlaceholders})
      ORDER BY ri.inventory_item_id ASC, ri.menu_item_id ASC
      FOR UPDATE`,
      uniqueMenuItemIds
    ) as RecipeUsageRow[];

    const stockUsageMap = new Map<
      string,
      {
        ingredientName: string;
        unit: string;
        requiredQuantity: number;
        breakdown: string[];
      }
    >();

    for (const recipe of recipeRows) {
      const orderedQuantity =
        orderedQuantityByMenuItem.get(recipe.menuItemId) || 0;

      if (orderedQuantity <= 0) {
        continue;
      }

      const ingredientQuantity = roundQuantity(
        Number(recipe.quantityRequired) * orderedQuantity
      );

      if (
        !Number.isFinite(ingredientQuantity) ||
        ingredientQuantity <= 0 ||
        ingredientQuantity > 999999999.999
      ) {
        throw new OrderError(
          `The recipe quantity for ${recipe.ingredientName} is invalid or too large. Check the menu item's recipe.`,
          400
        );
      }

      const current = stockUsageMap.get(recipe.inventoryItemId) || {
        ingredientName: recipe.ingredientName,
        unit: recipe.unit,
        requiredQuantity: 0,
        breakdown: [],
      };

      current.requiredQuantity = roundQuantity(
        current.requiredQuantity + ingredientQuantity
      );

      current.breakdown.push(
        `${recipe.menuItemName} x ${formatQuantity(orderedQuantity)} (${formatQuantity(ingredientQuantity)} ${recipe.unit})`
      );

      stockUsageMap.set(recipe.inventoryItemId, current);
    }

    if (selectedAddOnIds.length > 0) {
      const addOnPlaceholders = selectedAddOnIds
        .map(() => "?")
        .join(", ");

      const addOnRecipeRows = await connection.query(
        `SELECT
          CAST(ai.add_on_id AS CHAR) AS addOnId,
          ao.name AS addOnName,
          CAST(ai.inventory_item_id AS CHAR) AS inventoryItemId,
          ii.name AS ingredientName,
          ii.unit,
          ai.quantity_required AS quantityRequired
        FROM add_on_ingredients ai
        INNER JOIN add_ons ao
          ON ao.id = ai.add_on_id
        INNER JOIN inventory_items ii
          ON ii.id = ai.inventory_item_id
        WHERE ai.add_on_id IN (${addOnPlaceholders})
        ORDER BY ai.inventory_item_id ASC, ai.add_on_id ASC
        FOR UPDATE`,
        selectedAddOnIds
      ) as AddOnRecipeUsageRow[];

      const addOnRecipesById = new Map<string, AddOnRecipeUsageRow[]>();

      for (const recipe of addOnRecipeRows) {
        const current = addOnRecipesById.get(recipe.addOnId) || [];
        current.push(recipe);
        addOnRecipesById.set(recipe.addOnId, current);
      }

      for (const item of data.items) {
        const menuItem = menuItemMap.get(item.menuItemId);

        if (!menuItem) {
          throw new OrderError(
            "One or more products are unavailable.",
            409
          );
        }

        for (const addOnId of item.extraIds) {
          const recipes = addOnRecipesById.get(addOnId) || [];

          for (const recipe of recipes) {
            const ingredientQuantity = roundQuantity(
              Number(recipe.quantityRequired) * item.quantity
            );

            if (
              !Number.isFinite(ingredientQuantity) ||
              ingredientQuantity <= 0 ||
              ingredientQuantity > 999999999.999
            ) {
              throw new OrderError(
                `The ingredient quantity for ${recipe.addOnName} is invalid or too large. Check its ingredient recipe.`,
                400
              );
            }

            const current = stockUsageMap.get(recipe.inventoryItemId) || {
              ingredientName: recipe.ingredientName,
              unit: recipe.unit,
              requiredQuantity: 0,
              breakdown: [],
            };

            current.requiredQuantity = roundQuantity(
              current.requiredQuantity + ingredientQuantity
            );

            if (
              !Number.isFinite(current.requiredQuantity) ||
              current.requiredQuantity > 999999999.999
            ) {
              throw new OrderError(
                `The combined ingredient quantity for ${recipe.ingredientName} is too large. Check the menu and add-on recipes.`,
                400
              );
            }

            current.breakdown.push(
              `${menuItem.name} + ${recipe.addOnName} x ${formatQuantity(item.quantity)} (${formatQuantity(ingredientQuantity)} ${recipe.unit})`
            );

            stockUsageMap.set(recipe.inventoryItemId, current);
          }
        }
      }
    }

    if (stockUsageMap.size > 0) {
      const inventoryItemIds = Array.from(stockUsageMap.keys()).sort(
        (a, b) => {
          const first = BigInt(a);
          const second = BigInt(b);
          return first < second ? -1 : first > second ? 1 : 0;
        }
      );

      const inventoryPlaceholders = inventoryItemIds
        .map(() => "?")
        .join(", ");

      const inventoryRows = await connection.query(
        `SELECT
          CAST(id AS CHAR) AS id,
          name,
          unit,
          current_stock AS currentStock,
          cost_per_unit AS costPerUnit,
          CAST(is_active AS UNSIGNED) AS isActive
        FROM inventory_items
        WHERE id IN (${inventoryPlaceholders})
        ORDER BY id ASC
        FOR UPDATE`,
        inventoryItemIds
      ) as InventoryStockRow[];

      const inventoryMap = new Map(
        inventoryRows.map((item) => [item.id, item])
      );

      if (inventoryMap.size !== inventoryItemIds.length) {
        throw new OrderError(
          "One or more recipe ingredients no longer exist. Update the menu recipe before placing this order.",
          409
        );
      }

      for (const inventoryItemId of inventoryItemIds) {
        const usage = stockUsageMap.get(inventoryItemId);
        const inventoryItem = inventoryMap.get(inventoryItemId);

        if (!usage || !inventoryItem) {
          throw new OrderError(
            "Unable to verify recipe ingredient stock.",
            409
          );
        }

        if (!Boolean(inventoryItem.isActive)) {
          throw new OrderError(
            `${inventoryItem.name} is inactive. Activate it or update the menu recipe before placing this order.`,
            409
          );
        }

        const availableStock = roundQuantity(
          Number(inventoryItem.currentStock)
        );

        if (availableStock + 0.0000001 < usage.requiredQuantity) {
          throw new OrderError(
            `Insufficient stock for ${inventoryItem.name}. Required: ${formatQuantity(usage.requiredQuantity)} ${inventoryItem.unit}; available: ${formatQuantity(availableStock)} ${inventoryItem.unit}.`,
            409
          );
        }
      }

      for (const inventoryItemId of inventoryItemIds) {
        const usage = stockUsageMap.get(inventoryItemId);
        const inventoryItem = inventoryMap.get(inventoryItemId);

        if (!usage || !inventoryItem) {
          throw new OrderError(
            "Unable to verify recipe ingredient stock.",
            409
          );
        }

        const updateResult = await connection.query(
          `UPDATE inventory_items
          SET current_stock = current_stock - ?
          WHERE id = ?
            AND is_active = TRUE
            AND current_stock >= ?`,
          [
            usage.requiredQuantity.toFixed(3),
            inventoryItemId,
            usage.requiredQuantity.toFixed(3),
          ]
        ) as unknown as ModifyResult;

        if (Number(updateResult.affectedRows) !== 1) {
          throw new OrderError(
            `Stock for ${inventoryItem.name} changed while this order was being processed. Refresh inventory and try again.`,
            409
          );
        }

        const movementNotes =
          `Automatic menu and extra recipe deduction for order ${orderNumber}. ${usage.breakdown.join("; ")}`;

        await connection.query(
          `INSERT INTO stock_movements (
            inventory_item_id,
            movement_type,
            quantity,
            unit_cost,
            reference_type,
            reference_id,
            notes,
            created_by
          ) VALUES (?, 'sale_usage', ?, ?, 'customer_order', ?, ?, ?)`,
          [
            inventoryItemId,
            usage.requiredQuantity.toFixed(3),
            roundMoney(Number(inventoryItem.costPerUnit)),
            orderId,
            movementNotes,
            user.id,
          ]
        );
      }
    }

    await enqueueOrderExcelSync(connection, orderId);
    await connection.commit();

    response.status(201).json({
      success: true,
      message: "Order created, recipe stock deducted, and order sent to the kitchen queue.",
      order: {
        id: orderId,
        orderNumber,
        orderType: data.orderType,
        customerName: data.customerName,
        tableId: data.tableId,
        status: "new",
        paymentStatus: "unpaid",
        subtotal,
        discount,
        total,
        notes: data.notes,
        items: orderLines.map((item) => ({
          menuItemId: item.menuItemId,
          name: item.name,
          unitPrice: item.unitPrice,
          quantity: item.quantity,
          extras: item.extras,
          notes: item.notes,
          lineTotal: item.lineTotal,
        })),
      },
    });
  } catch (error) {
    try {
      await connection.rollback();
    } catch (rollbackError) {
      console.error("Order creation rollback failed:", rollbackError);
    }

    if (error instanceof OrderError) {
      response.status(error.statusCode).json({
        success: false,
        message: error.message,
      });

      return;
    }

    console.error("Failed to create order:", error);

    response.status(500).json({
      success: false,
      message: "Failed to save the order.",
    });
  } finally {
    connection.release();
  }
});

export default router;
