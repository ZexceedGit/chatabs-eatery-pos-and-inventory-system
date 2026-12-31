import { Router, type Request } from "express";
import jwt from "jsonwebtoken";
import { databasePool } from "../config/database";
import { enqueueOrderExcelSync } from "../services/excel-sync.service";

const router = Router();

const SESSION_COOKIE = "chatabs_session";

type UserRole = "owner" | "admin" | "cashier";
type OrderStatus = "new" | "preparing" | "ready" | "completed" | "cancelled";
type PaymentStatus = "unpaid" | "partially_paid" | "paid" | "refunded";

interface SessionUser {
  id: string;
  role: UserRole;
}

interface RefundOrderRow {
  id: string;
  orderNumber: string;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  total: string | number;
}

interface PaidAmountRow {
  paidAmount: string | number;
}

interface StockMovementRow {
  inventoryItemId: string;
  quantity: string | number;
  unitCost: string | number | null;
  notes: string | null;
}

interface InsertResult {
  insertId: bigint | number | string;
}

class RefundError extends Error {
  statusCode: number;

  constructor(message: string, statusCode: number) {
    super(message);
    this.name = "RefundError";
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

const parseRefundReason = (input: unknown): string | null => {
  if (!isRecord(input) || input.reason === undefined || input.reason === null) {
    return null;
  }

  if (typeof input.reason !== "string") {
    throw new RefundError("Refund reason must be text.", 400);
  }

  const reason = input.reason.trim();

  if (reason.length > 500) {
    throw new RefundError("Refund reason cannot exceed 500 characters.", 400);
  }

  return reason || null;
};

router.post("/:id", async (request, response) => {
  const user = await getSessionUser(request);

  if (!user) {
    response.status(401).json({
      success: false,
      message: "Please log in to refund a transaction.",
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

  let reason: string | null;

  try {
    reason = parseRefundReason(request.body);
  } catch (error) {
    response.status(error instanceof RefundError ? error.statusCode : 400).json({
      success: false,
      message: error instanceof Error ? error.message : "Invalid refund request.",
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
        payment_status AS paymentStatus,
        total
      FROM customer_orders
      WHERE id = ?
      LIMIT 1
      FOR UPDATE`,
      [orderId]
    ) as RefundOrderRow[];

    const order = orderRows[0];

    if (!order) {
      throw new RefundError("Order not found.", 404);
    }

    if (order.paymentStatus === "refunded") {
      throw new RefundError("This order has already been refunded.", 409);
    }

    if (order.paymentStatus !== "paid") {
      throw new RefundError("Only fully paid orders can be refunded.", 409);
    }

    if (order.status === "cancelled") {
      throw new RefundError("This order was already cancelled and cannot be refunded through this action.", 409);
    }

    const total = roundMoney(Number(order.total));

    const paidRows = await connection.query(
      `SELECT COALESCE(SUM(amount), 0) AS paidAmount
      FROM payments
      WHERE order_id = ?
        AND payment_status = 'completed'`,
      [orderId]
    ) as PaidAmountRow[];

    const paidAmount = roundMoney(Number(paidRows[0]?.paidAmount ?? 0));

    if (total <= 0 || paidAmount < total) {
      throw new RefundError(
        "The recorded payments do not cover the full order total. The refund was not processed.",
        409
      );
    }

    const existingRefunds = await connection.query(
      `SELECT id
      FROM order_refunds
      WHERE order_id = ?
      LIMIT 1
      FOR UPDATE`,
      [orderId]
    ) as { id: string }[];

    if (existingRefunds.length > 0) {
      throw new RefundError("A refund record already exists for this order.", 409);
    }

    let restoredIngredientMovements = 0;
    let wastedIngredientMovements = 0;

    if (order.status === "new" || order.status === "preparing" || order.status === "ready") {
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
          throw new RefundError(
            "One or more recipe ingredients could not be found. The refund was not completed.",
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
            ) VALUES (?, 'return', ?, ?, 'customer_order_refund', ?, ?, ?)`,
            [
              movement.inventoryItemId,
              roundQuantity(Number(movement.quantity)).toFixed(3),
              movement.unitCost === null
                ? null
                : roundMoney(Number(movement.unitCost)),
              orderId,
              `Restored because paid order ${order.orderNumber} was refunded before preparation. Original movement: ${movement.notes || "Recipe stock usage."}`,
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
              ' | Recorded as waste because paid order ',
              ?,
              ' was refunded after preparation started.'
            )
          WHERE movement_type = 'sale_usage'
            AND reference_type = 'customer_order'
            AND reference_id = ?`,
          [order.orderNumber, orderId]
        );

        wastedIngredientMovements = saleMovements.length;
      }

      await connection.query(
        `UPDATE order_items
        SET kitchen_status = 'cancelled'
        WHERE order_id = ?
          AND kitchen_status <> 'cancelled'`,
        [orderId]
      );
    }

    await connection.query(
      `INSERT INTO order_refunds (
        order_id,
        order_number,
        refund_amount,
        reason,
        refunded_by
      ) VALUES (?, ?, ?, ?, ?)`,
      [orderId, order.orderNumber, total, reason, user.id]
    ) as unknown as InsertResult;

    await connection.query(
      `UPDATE customer_orders
      SET
        payment_status = 'refunded',
        status = CASE
          WHEN status IN ('new', 'preparing', 'ready') THEN 'cancelled'
          ELSE status
        END
      WHERE id = ?
        AND payment_status = 'paid'`,
      [orderId]
    );

    await enqueueOrderExcelSync(connection, orderId);
    await connection.commit();

    response.status(200).json({
      success: true,
      message: "Order refunded successfully.",
      refund: {
        orderId,
        orderNumber: order.orderNumber,
        amount: total,
        reason,
        paymentStatus: "refunded",
        restoredIngredientMovements,
        wastedIngredientMovements,
      },
    });
  } catch (error) {
    try {
      await connection.rollback();
    } catch (rollbackError) {
      console.error("Refund rollback failed:", rollbackError);
    }

    if (error instanceof RefundError) {
      response.status(error.statusCode).json({
        success: false,
        message: error.message,
      });

      return;
    }

    console.error("Failed to refund order:", error);

    response.status(500).json({
      success: false,
      message: "Failed to refund the order.",
    });
  } finally {
    connection.release();
  }
});

export default router;
