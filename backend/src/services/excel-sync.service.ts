
import ExcelJS = require("exceljs");
import { randomUUID } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";
import { databasePool } from "../config/database";

interface SyncQueueRow {
  id: string;
  orderId: string;
  attempts: number | string;
}

interface ExportOrderRow {
  id: string;
  orderNumber: string;
  createdAt: Date | string;
  customerName: string | null;
  orderType: string;
  tableNumber: string | null;
  orderStatus: string;
  paymentStatus: string;
  subtotal: string | number;
  discount: string | number;
  total: string | number;
  amountPaid: string | number;
  balanceDue: string | number;
  notes: string | null;
  createdBy: string | null;
}

interface ExportItemRow {
  itemId: string;
  menuItemId: string | null;
  itemName: string;
  unitPrice: string | number;
  quantity: string | number;
  lineTotal: string | number;
  kitchenStatus: string;
  itemNotes: string | null;
}

interface ExportPaymentRow {
  paymentId: string;
  paymentMethod: string;
  amount: string | number;
  amountTendered: string | number | null;
  changeAmount: string | number;
  referenceNumber: string | null;
  paymentStatus: string;
  receivedBy: string | null;
  createdAt: Date | string;
}

interface ExportRefundRow {
  refundId: string;
  refundAmount: string | number;
  reason: string | null;
  refundedBy: string | null;
  createdAt: Date | string;
}

interface SheetColumn {
  header: string;
  key: string;
  width: number;
  numFmt?: string;
}

type SheetRecord = Record<string, ExcelJS.CellValue>;

const ledgerFilePath = path.resolve(
  process.env.EXCEL_LEDGER_PATH ||
    path.resolve(__dirname, "../../data", "Chatabs-Records.xlsx")
);

const ordersColumns: SheetColumn[] = [
  { header: "Order ID", key: "orderId", width: 16 },
  { header: "Order Number", key: "orderNumber", width: 25 },
  {
    header: "Date Created",
    key: "createdAt",
    width: 22,
    numFmt: "dd-mmm-yyyy hh:mm AM/PM",
  },
  { header: "Customer", key: "customerName", width: 24 },
  { header: "Order Type", key: "orderType", width: 16 },
  { header: "Table", key: "tableNumber", width: 14 },
  { header: "Order Status", key: "orderStatus", width: 17 },
  { header: "Payment Status", key: "paymentStatus", width: 18 },
  {
    header: "Subtotal",
    key: "subtotal",
    width: 14,
    numFmt: '"₱"#,##0.00',
  },
  {
    header: "Discount",
    key: "discount",
    width: 14,
    numFmt: '"₱"#,##0.00',
  },
  {
    header: "Total",
    key: "total",
    width: 14,
    numFmt: '"₱"#,##0.00',
  },
  {
    header: "Amount Paid",
    key: "amountPaid",
    width: 15,
    numFmt: '"₱"#,##0.00',
  },
  {
    header: "Balance Due",
    key: "balanceDue",
    width: 15,
    numFmt: '"₱"#,##0.00',
  },
  { header: "Order Notes", key: "notes", width: 34 },
  { header: "Created By User ID", key: "createdBy", width: 20 },
];

const itemsColumns: SheetColumn[] = [
  { header: "Order Item ID", key: "itemId", width: 17 },
  { header: "Order ID", key: "orderId", width: 16 },
  { header: "Order Number", key: "orderNumber", width: 25 },
  { header: "Menu Item ID", key: "menuItemId", width: 17 },
  { header: "Item Name", key: "itemName", width: 28 },
  {
    header: "Unit Price",
    key: "unitPrice",
    width: 14,
    numFmt: '"₱"#,##0.00',
  },
  {
    header: "Quantity",
    key: "quantity",
    width: 12,
    numFmt: "#,##0.###",
  },
  { header: "Add-ons", key: "extras", width: 34 },
  { header: "Item Notes", key: "itemNotes", width: 34 },
  {
    header: "Line Total",
    key: "lineTotal",
    width: 14,
    numFmt: '"₱"#,##0.00',
  },
  { header: "Kitchen Status", key: "kitchenStatus", width: 17 },
];

const paymentsColumns: SheetColumn[] = [
  { header: "Payment ID", key: "paymentId", width: 16 },
  { header: "Order ID", key: "orderId", width: 16 },
  { header: "Order Number", key: "orderNumber", width: 25 },
  {
    header: "Payment Date",
    key: "createdAt",
    width: 22,
    numFmt: "dd-mmm-yyyy hh:mm AM/PM",
  },
  { header: "Payment Method", key: "paymentMethod", width: 18 },
  {
    header: "Amount",
    key: "amount",
    width: 14,
    numFmt: '"₱"#,##0.00',
  },
  {
    header: "Cash Received",
    key: "amountTendered",
    width: 16,
    numFmt: '"₱"#,##0.00',
  },
  {
    header: "Change",
    key: "changeAmount",
    width: 14,
    numFmt: '"₱"#,##0.00',
  },
  { header: "Reference Number", key: "referenceNumber", width: 24 },
  { header: "Payment Status", key: "paymentStatus", width: 18 },
  { header: "Received By User ID", key: "receivedBy", width: 21 },
];

const refundsColumns: SheetColumn[] = [
  { header: "Refund ID", key: "refundId", width: 16 },
  { header: "Order ID", key: "orderId", width: 16 },
  { header: "Order Number", key: "orderNumber", width: 25 },
  {
    header: "Refund Date",
    key: "createdAt",
    width: 22,
    numFmt: "dd-mmm-yyyy hh:mm AM/PM",
  },
  {
    header: "Refund Amount",
    key: "refundAmount",
    width: 17,
    numFmt: '"₱"#,##0.00',
  },
  { header: "Reason", key: "reason", width: 40 },
  { header: "Refunded By User ID", key: "refundedBy", width: 23 },
];

const toNumber = (
  value: string | number | null | undefined
): number => {
  return Number(value) || 0;
};

const toExcelDate = (
  value: Date | string | null | undefined
): Date | null => {
  if (!value) return null;

  const date = value instanceof Date ? value : new Date(value);

  return Number.isNaN(date.getTime()) ? null : date;
};

const parseItemNotes = (
  rawNotes: string | null
): { extras: string; notes: string } => {
  if (!rawNotes) {
    return { extras: "", notes: "" };
  }

  try {
    const parsed = JSON.parse(rawNotes) as {
      extras?: { name?: string; price?: string | number }[];
      notes?: string | null;
    };

    const extras = Array.isArray(parsed.extras)
      ? parsed.extras
          .map((extra) => {
            const name = String(extra.name || "Extra");
            const price = toNumber(extra.price);

            return price > 0
              ? `${name} (+PHP ${price.toFixed(2)})`
              : name;
          })
          .join(", ")
      : "";

    return {
      extras,
      notes: typeof parsed.notes === "string" ? parsed.notes : "",
    };
  } catch {
    return { extras: "", notes: rawNotes };
  }
};

const formatMoney = (value: string | number): number => {
  return Math.round((toNumber(value) + Number.EPSILON) * 100) / 100;
};

const styleWorksheet = (
  worksheet: ExcelJS.Worksheet,
  columns: SheetColumn[]
): void => {
  worksheet.columns = columns;

  columns.forEach((column, index) => {
    if (column.numFmt) {
      worksheet.getColumn(index + 1).numFmt = column.numFmt;
    }
  });

  worksheet.views = [{ state: "frozen", ySplit: 1 }];

  worksheet.autoFilter = {
    from: { row: 1, column: 1 },
    to: {
      row: Math.max(1, worksheet.rowCount),
      column: columns.length,
    },
  };

  const header = worksheet.getRow(1);

  header.height = 24;
  header.font = {
    bold: true,
    color: { argb: "FF252525" },
    size: 10,
  };

  header.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FFFFD65A" },
  };

  header.alignment = {
    vertical: "middle",
    wrapText: true,
  };

  header.border = {
    bottom: {
      style: "thin",
      color: { argb: "FFE4C04E" },
    },
  };
};

const upsertWorksheetRow = (
  worksheet: ExcelJS.Worksheet,
  columns: SheetColumn[],
  key: string,
  record: SheetRecord
): void => {
  const keyColumnIndex =
    columns.findIndex((column) => column.key === key) + 1;

  if (keyColumnIndex < 1) {
    throw new Error(`Excel column key "${key}" was not found.`);
  }

  let targetRow: ExcelJS.Row | undefined;

  worksheet.eachRow((row, rowNumber) => {
    if (
      rowNumber > 1 &&
      String(row.getCell(keyColumnIndex).value) ===
        String(record[key])
    ) {
      targetRow = row;
    }
  });

  if (!targetRow) {
    targetRow = worksheet.addRow({});
  }

  columns.forEach((column, index) => {
    targetRow!.getCell(index + 1).value =
      record[column.key] ?? null;
  });
};

const getOrCreateWorksheet = (
  workbook: ExcelJS.Workbook,
  name: string,
  columns: SheetColumn[]
): ExcelJS.Worksheet => {
  const worksheet =
    workbook.getWorksheet(name) || workbook.addWorksheet(name);

  styleWorksheet(worksheet, columns);

  return worksheet;
};

const isMissingFileError = (error: unknown): boolean => {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    String(error.code) === "ENOENT"
  );
};

const loadWorkbook = async (): Promise<ExcelJS.Workbook> => {
  const workbook = new ExcelJS.Workbook();

  let initializeNewWorkbook = false;

  try {
    const stats = await fs.stat(ledgerFilePath);

    if (stats.size === 0) {
      initializeNewWorkbook = true;
    } else {
      await workbook.xlsx.readFile(ledgerFilePath);
    }
  } catch (error) {
    if (isMissingFileError(error)) {
      initializeNewWorkbook = true;
    } else {
      throw error;
    }
  }

  if (initializeNewWorkbook) {
    console.log("Initializing new Chatabs Excel ledger...");

    workbook.creator = "Chatabs POS";
    workbook.created = new Date();
    workbook.modified = new Date();
  }

  return workbook;
};

const readOrderSnapshot = async (
  orderId: string
): Promise<void> => {
  const connection = await databasePool.getConnection();

  try {
    const orderRows = await connection.query(
      `SELECT
        CAST(co.id AS CHAR) AS id,
        co.order_number AS orderNumber,
        co.created_at AS createdAt,
        co.customer_name AS customerName,
        co.order_type AS orderType,
        rt.table_number AS tableNumber,
        co.status AS orderStatus,
        co.payment_status AS paymentStatus,
        co.subtotal AS subtotal,
        co.discount AS discount,
        co.total AS total,
        COALESCE((
          SELECT SUM(p.amount)
          FROM payments p
          WHERE p.order_id = co.id
            AND p.payment_status = 'completed'
        ), 0) AS amountPaid,
        GREATEST(
          0,
          co.total - COALESCE((
            SELECT SUM(p.amount)
            FROM payments p
            WHERE p.order_id = co.id
              AND p.payment_status = 'completed'
          ), 0)
        ) AS balanceDue,
        co.notes AS notes,
        CAST(co.created_by AS CHAR) AS createdBy
      FROM customer_orders co
      LEFT JOIN restaurant_tables rt
        ON rt.id = co.table_id
      WHERE co.id = ?
      LIMIT 1`,
      [orderId]
    ) as ExportOrderRow[];

    const order = orderRows[0];

    if (!order) {
      throw new Error(
        `Order ${orderId} was not found while exporting to Excel.`
      );
    }

    const itemRows = await connection.query(
      `SELECT
        CAST(id AS CHAR) AS itemId,
        CAST(menu_item_id AS CHAR) AS menuItemId,
        item_name_snapshot AS itemName,
        unit_price AS unitPrice,
        quantity,
        line_total AS lineTotal,
        kitchen_status AS kitchenStatus,
        notes AS itemNotes
      FROM order_items
      WHERE order_id = ?
      ORDER BY id ASC`,
      [orderId]
    ) as ExportItemRow[];

    const paymentRows = await connection.query(
      `SELECT
        CAST(id AS CHAR) AS paymentId,
        payment_method AS paymentMethod,
        amount,
        amount_tendered AS amountTendered,
        change_amount AS changeAmount,
        reference_number AS referenceNumber,
        payment_status AS paymentStatus,
        CAST(received_by AS CHAR) AS receivedBy,
        created_at AS createdAt
      FROM payments
      WHERE order_id = ?
      ORDER BY id ASC`,
      [orderId]
    ) as ExportPaymentRow[];

    const refundRows = await connection.query(
      `SELECT
        CAST(id AS CHAR) AS refundId,
        refund_amount AS refundAmount,
        reason,
        CAST(refunded_by AS CHAR) AS refundedBy,
        created_at AS createdAt
      FROM order_refunds
      WHERE order_id = ?
      ORDER BY id ASC`,
      [orderId]
    ) as ExportRefundRow[];

    const workbook = await loadWorkbook();

    const ordersSheet = getOrCreateWorksheet(
      workbook,
      "Orders",
      ordersColumns
    );

    upsertWorksheetRow(ordersSheet, ordersColumns, "orderId", {
      orderId: String(order.id),
      orderNumber: order.orderNumber,
      createdAt: toExcelDate(order.createdAt),
      customerName: order.customerName || "Walk-in Customer",
      orderType: order.orderType,
      tableNumber: order.tableNumber || "",
      orderStatus: order.orderStatus,
      paymentStatus: order.paymentStatus,
      subtotal: formatMoney(order.subtotal),
      discount: formatMoney(order.discount),
      total: formatMoney(order.total),
      amountPaid: formatMoney(order.amountPaid),
      balanceDue: formatMoney(order.balanceDue),
      notes: order.notes || "",
      createdBy: order.createdBy || "",
    });

    const itemsSheet = getOrCreateWorksheet(
      workbook,
      "Order Items",
      itemsColumns
    );

    itemRows.forEach((item) => {
      const details = parseItemNotes(item.itemNotes);

      upsertWorksheetRow(itemsSheet, itemsColumns, "itemId", {
        itemId: String(item.itemId),
        orderId: String(order.id),
        orderNumber: order.orderNumber,
        menuItemId: item.menuItemId || "",
        itemName: item.itemName,
        unitPrice: formatMoney(item.unitPrice),
        quantity: toNumber(item.quantity),
        extras: details.extras,
        itemNotes: details.notes,
        lineTotal: formatMoney(item.lineTotal),
        kitchenStatus: item.kitchenStatus,
      });
    });

    const paymentsSheet = getOrCreateWorksheet(
      workbook,
      "Payments",
      paymentsColumns
    );

    paymentRows.forEach((payment) => {
      upsertWorksheetRow(paymentsSheet, paymentsColumns, "paymentId", {
        paymentId: String(payment.paymentId),
        orderId: String(order.id),
        orderNumber: order.orderNumber,
        createdAt: toExcelDate(payment.createdAt),
        paymentMethod: payment.paymentMethod,
        amount: formatMoney(payment.amount),
        amountTendered:
          payment.amountTendered === null
            ? null
            : formatMoney(payment.amountTendered),
        changeAmount: formatMoney(payment.changeAmount),
        referenceNumber: payment.referenceNumber || "",
        paymentStatus: payment.paymentStatus,
        receivedBy: payment.receivedBy || "",
      });
    });

    const refundsSheet = getOrCreateWorksheet(
      workbook,
      "Refunds",
      refundsColumns
    );

    refundRows.forEach((refund) => {
      upsertWorksheetRow(refundsSheet, refundsColumns, "refundId", {
        refundId: String(refund.refundId),
        orderId: String(order.id),
        orderNumber: order.orderNumber,
        createdAt: toExcelDate(refund.createdAt),
        refundAmount: formatMoney(refund.refundAmount),
        reason: refund.reason || "",
        refundedBy: refund.refundedBy || "",
      });
    });

    [
      ordersSheet,
      itemsSheet,
      paymentsSheet,
      refundsSheet,
    ].forEach((sheet) => {
      const filter = sheet.autoFilter;

      if (filter && typeof filter !== "string") {
        sheet.autoFilter = {
          from: { row: 1, column: 1 },
          to: {
            row: Math.max(1, sheet.rowCount),
            column: sheet.columnCount,
          },
        };
      }
    });

    await fs.mkdir(path.dirname(ledgerFilePath), {
      recursive: true,
    });

    const temporaryPath = `${ledgerFilePath}.${randomUUID()}.tmp`;

    try {
      await workbook.xlsx.writeFile(temporaryPath);
      await fs.rename(temporaryPath, ledgerFilePath);
    } finally {
      await fs.rm(temporaryPath, { force: true }).catch(
        () => undefined
      );
    }
  } finally {
    connection.release();
  }
};

const claimNextJob = async (): Promise<{
  id: string;
  orderId: string;
  attempts: number;
  lockToken: string;
} | null> => {
  const connection = await databasePool.getConnection();

  try {
    await connection.beginTransaction();

    const rows = await connection.query(
      `SELECT
        CAST(id AS CHAR) AS id,
        CAST(order_id AS CHAR) AS orderId,
        attempts
      FROM excel_sync_queue
      WHERE (
        status = 'pending'
        AND next_attempt_at <= CURRENT_TIMESTAMP
      ) OR (
        status = 'processing'
        AND locked_at < DATE_SUB(CURRENT_TIMESTAMP, INTERVAL 5 MINUTE)
      )
      ORDER BY id ASC
      LIMIT 1
      FOR UPDATE`
    ) as SyncQueueRow[];

    const row = rows[0];

    if (!row) {
      await connection.commit();
      return null;
    }

    const lockToken = randomUUID();
    const attempts = Number(row.attempts) + 1;

    await connection.query(
      `UPDATE excel_sync_queue
      SET
        status = 'processing',
        attempts = ?,
        locked_at = CURRENT_TIMESTAMP,
        lock_token = ?,
        updated_at = CURRENT_TIMESTAMP
      WHERE id = ?`,
      [attempts, lockToken, row.id]
    );

    await connection.commit();

    return {
      id: String(row.id),
      orderId: String(row.orderId),
      attempts,
      lockToken,
    };
  } catch (error) {
    await connection.rollback().catch(() => undefined);
    throw error;
  } finally {
    connection.release();
  }
};

const markJobSynced = async (
  job: { id: string; lockToken: string }
): Promise<void> => {
  const connection = await databasePool.getConnection();

  try {
    await connection.query(
      `UPDATE excel_sync_queue
      SET
        status = 'synced',
        synced_at = CURRENT_TIMESTAMP,
        locked_at = NULL,
        lock_token = NULL,
        last_error = NULL,
        updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
        AND status = 'processing'
        AND lock_token = ?`,
      [job.id, job.lockToken]
    );
  } finally {
    connection.release();
  }
};

const markJobForRetry = async (
  job: {
    id: string;
    attempts: number;
    lockToken: string;
  },
  error: unknown
): Promise<void> => {
  const retryDelay = Math.min(
    300,
    Math.max(2, 2 ** Math.min(job.attempts, 8))
  );

  const message =
    error instanceof Error
      ? error.message
      : "Unknown Excel synchronization error.";

  const connection = await databasePool.getConnection();

  try {
    await connection.query(
      `UPDATE excel_sync_queue
      SET
        status = 'pending',
        next_attempt_at = DATE_ADD(CURRENT_TIMESTAMP, INTERVAL ? SECOND),
        locked_at = NULL,
        lock_token = NULL,
        last_error = ?,
        updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
        AND status = 'processing'
        AND lock_token = ?`,
      [retryDelay, message.slice(0, 2000), job.id, job.lockToken]
    );
  } finally {
    connection.release();
  }
};

const backfillExistingOrders = async (): Promise<void> => {
  let workbookExists = true;

  try {
    const stats = await fs.stat(ledgerFilePath);
    workbookExists = stats.size > 0;
  } catch (error) {
    if (!isMissingFileError(error)) {
      throw error;
    }

    workbookExists = false;
  }

  if (workbookExists) return;

  console.log(
    "Excel ledger is missing or empty. Queuing existing orders for backfill..."
  );

  const connection = await databasePool.getConnection();

  try {
    await connection.beginTransaction();

    await connection.query("DELETE FROM excel_sync_queue");

    await connection.query(
      `INSERT INTO excel_sync_queue (order_id)
      SELECT id
      FROM customer_orders`
    );

    await connection.commit();

    console.log("Existing orders queued for Excel synchronization.");
  } catch (error) {
    await connection.rollback().catch(() => undefined);
    throw error;
  } finally {
    connection.release();
  }
};

let workerStarted = false;
let workerRunning = false;
let workerTimer: NodeJS.Timeout | undefined;
let initialBackfillCompleted = false;

const scheduleWorker = (): void => {
  if (workerTimer) {
    clearTimeout(workerTimer);
  }

  workerTimer = setTimeout(() => {
    void runWorker();
  }, 5000);

  workerTimer.unref();
};

const runWorker = async (): Promise<void> => {
  if (workerRunning) return;

  workerRunning = true;

  try {
    if (!initialBackfillCompleted) {
      await backfillExistingOrders();
      initialBackfillCompleted = true;
    }

    while (true) {
      const job = await claimNextJob();

      if (!job) break;

      try {
        await readOrderSnapshot(job.orderId);
        await markJobSynced(job);

        console.log(
          `Excel synchronization completed for order ${job.orderId}.`
        );
      } catch (error) {
        console.error(
          `Excel synchronization failed for order ${job.orderId}:`,
          error
        );

        await markJobForRetry(job, error);
      }
    }
  } catch (error) {
    console.error("Excel synchronization worker failed:", error);
  } finally {
    workerRunning = false;
    scheduleWorker();
  }
};

export const enqueueOrderExcelSync = async (
  connection: {
    query: (
      sql: string,
      values?: Array<string | number | null>
    ) => Promise<unknown>;
  },
  orderId: string
): Promise<void> => {
  await connection.query(
    `INSERT INTO excel_sync_queue (
      order_id,
      status,
      attempts,
      next_attempt_at,
      locked_at,
      lock_token,
      last_error,
      synced_at
    ) VALUES (?, 'pending', 0, CURRENT_TIMESTAMP, NULL, NULL, NULL, NULL)
    ON DUPLICATE KEY UPDATE
      status = 'pending',
      attempts = 0,
      next_attempt_at = CURRENT_TIMESTAMP,
      locked_at = NULL,
      lock_token = NULL,
      last_error = NULL,
      synced_at = NULL,
      updated_at = CURRENT_TIMESTAMP`,
    [orderId]
  );
};

export const startExcelSyncWorker = (): void => {
  if (
    workerStarted ||
    process.env.EXCEL_SYNC_ENABLED === "false"
  ) {
    return;
  }

  workerStarted = true;
  void runWorker();
};
