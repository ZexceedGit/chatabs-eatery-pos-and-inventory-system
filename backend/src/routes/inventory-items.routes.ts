import {
  Router,
  type Request,
  type Response,
  type RequestHandler,
} from "express";
import multer from "multer";
import jwt from "jsonwebtoken";
import { randomUUID } from "node:crypto";
import { mkdir, writeFile, unlink } from "node:fs/promises";
import path from "node:path";
import { databasePool } from "../config/database";
import { databaseQuery } from "../database/query";

const router = Router();

const SESSION_COOKIE = "chatabs_session";
const BCRYPT_IMAGE_LIMIT = 5 * 1024 * 1024;

interface DatabaseUserRow {
  id: string;
  username: string;
  fullName: string;
  passwordHash: string;
  pinHash: string;
  role: "owner" | "admin" | "cashier";
}

interface InventoryCategoryRow {
  id: string;
  name: string;
}

interface InventoryItemRow {
  id: string;
  sku: string | null;
  name: string;
  categoryId: string | null;
  categoryName: string | null;
  unit: string;
  currentStock: string | number;
  reorderLevel: string | number;
  costPerUnit: string | number;
  imagePath: string | null;
  isActive: boolean | number;
  createdAt: Date | string;
  updatedAt: Date | string;
}

interface StockRow {
  id: string;
  currentStock: string | number;
}

interface InsertResult {
  insertId: bigint | number | string;
}

interface ModifyResult {
  affectedRows: number;
}

interface InventoryItemInput {
  sku: string | null;
  name: string;
  categoryId: string | null;
  unit: string;
  openingStock: number;
  reorderLevel: number;
  costPerUnit: number;
}

type ValidationResult =
  | { success: true; data: InventoryItemInput }
  | { success: false; message: string };

const uploadDirectory = path.resolve(
  process.cwd(),
  "uploads",
  "inventory"
);

const imageUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: BCRYPT_IMAGE_LIMIT,
    files: 1,
  },
  fileFilter: (_request, file, callback) => {
    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "image/webp",
    ];

    if (!allowedTypes.includes(file.mimetype)) {
      callback(
        new Error("Only JPG, PNG, and WEBP images are allowed.")
      );
      return;
    }

    callback(null, true);
  },
});

const handleImageUpload: RequestHandler = (
  request,
  response,
  next
) => {
  imageUpload.single("image")(request, response, (error) => {
    if (!error) {
      next();
      return;
    }

    if (error instanceof multer.MulterError) {
      response.status(400).json({
        success: false,
        message:
          error.code === "LIMIT_FILE_SIZE"
            ? "Image must not exceed 5 MB."
            : "Invalid image upload.",
      });
      return;
    }

    response.status(400).json({
      success: false,
      message:
        error instanceof Error
          ? error.message
          : "Image upload failed.",
    });
  });
};

const getJwtSecret = (): string => {
  const secret = process.env.JWT_SECRET;

  if (!secret || secret.length < 32) {
    throw new Error("JWT_SECRET is missing or invalid.");
  }

  return secret;
};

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

const parseNonNegativeNumber = (
  value: unknown,
  defaultValue = 0
): number | null => {
  if (value === undefined || value === null || value === "") {
    return defaultValue;
  }

  if (
    typeof value !== "number" &&
    typeof value !== "string"
  ) {
    return null;
  }

  const parsed = Number(value);

  if (!Number.isFinite(parsed) || parsed < 0) {
    return null;
  }

  return parsed;
};

const parseInventoryItemInput = (
  input: unknown
): ValidationResult => {
  if (!isRecord(input)) {
    return {
      success: false,
      message: "Invalid request body.",
    };
  }

  if (
    typeof input.name !== "string" ||
    !input.name.trim()
  ) {
    return {
      success: false,
      message: "Inventory item name is required.",
    };
  }

  const name = input.name.trim();

  if (name.length > 150) {
    return {
      success: false,
      message: "Item name cannot exceed 150 characters.",
    };
  }

  if (
    typeof input.unit !== "string" ||
    !input.unit.trim()
  ) {
    return {
      success: false,
      message: "Measurement unit is required.",
    };
  }

  const unit = input.unit.trim();

  if (unit.length > 30) {
    return {
      success: false,
      message: "Measurement unit cannot exceed 30 characters.",
    };
  }

  let sku: string | null = null;

  if (
    input.sku !== undefined &&
    input.sku !== null &&
    input.sku !== ""
  ) {
    if (typeof input.sku !== "string") {
      return {
        success: false,
        message: "SKU must be text.",
      };
    }

    sku = input.sku.trim() || null;

    if (sku && sku.length > 50) {
      return {
        success: false,
        message: "SKU cannot exceed 50 characters.",
      };
    }
  }

  let categoryId: string | null = null;

  if (
    input.categoryId !== undefined &&
    input.categoryId !== null &&
    input.categoryId !== ""
  ) {
    if (!isValidDatabaseId(input.categoryId)) {
      return {
        success: false,
        message: "Invalid inventory category ID.",
      };
    }

    categoryId = input.categoryId;
  }

  const openingStock = parseNonNegativeNumber(input.openingStock);
  const reorderLevel = parseNonNegativeNumber(input.reorderLevel);
  const costPerUnit = parseNonNegativeNumber(input.costPerUnit);

  if (openingStock === null) {
    return {
      success: false,
      message: "Opening stock must be a valid non-negative number.",
    };
  }

  if (reorderLevel === null) {
    return {
      success: false,
      message: "Reorder level must be a valid non-negative number.",
    };
  }

  if (costPerUnit === null) {
    return {
      success: false,
      message: "Cost per unit must be a valid non-negative number.",
    };
  }

  return {
    success: true,
    data: {
      sku,
      name,
      categoryId,
      unit,
      openingStock,
      reorderLevel,
      costPerUnit,
    },
  };
};

const getImageExtension = (buffer: Buffer): string | null => {
  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return "png";
  }

  if (
    buffer.length >= 3 &&
    buffer[0] === 0xff &&
    buffer[1] === 0xd8 &&
    buffer[2] === 0xff
  ) {
    return "jpg";
  }

  if (
    buffer.length >= 12 &&
    buffer.toString("ascii", 0, 4) === "RIFF" &&
    buffer.toString("ascii", 8, 12) === "WEBP"
  ) {
    return "webp";
  }

  return null;
};

const saveInventoryImage = async (
  file: Express.Multer.File | undefined
): Promise<string | null> => {
  if (!file) {
    return null;
  }

  const extension = getImageExtension(file.buffer);

  if (!extension) {
    throw new Error("The uploaded file is not a valid JPG, PNG, or WEBP image.");
  }

  await mkdir(uploadDirectory, { recursive: true });

  const fileName = `${randomUUID()}.${extension}`;
  const absolutePath = path.join(uploadDirectory, fileName);

  await writeFile(absolutePath, file.buffer, {
    flag: "wx",
  });

  return `/uploads/inventory/${fileName}`;
};

const removeInventoryImage = async (
  imagePath: string | null
): Promise<void> => {
  if (!imagePath || !imagePath.startsWith("/uploads/inventory/")) {
    return;
  }

  const fileName = path.basename(imagePath);

  if (!fileName || fileName === "." || fileName === "..") {
    return;
  }

  await unlink(path.join(uploadDirectory, fileName)).catch(() => undefined);
};

const findInventoryCategory = async (
  categoryId: string
): Promise<InventoryCategoryRow | null> => {
  const categories = await databaseQuery<InventoryCategoryRow[]>(
    `SELECT
      CAST(id AS CHAR) AS id,
      name
    FROM categories
    WHERE id = ?
      AND category_type = 'inventory'
    LIMIT 1`,
    [categoryId]
  );

  return categories[0] || null;
};

const findInventoryItem = async (
  id: string
): Promise<InventoryItemRow | null> => {
  const items = await databaseQuery<InventoryItemRow[]>(
    `SELECT
      CAST(i.id AS CHAR) AS id,
      i.sku,
      i.name,
      CAST(i.category_id AS CHAR) AS categoryId,
      c.name AS categoryName,
      i.unit,
      i.current_stock AS currentStock,
      i.reorder_level AS reorderLevel,
      i.cost_per_unit AS costPerUnit,
      i.image_path AS imagePath,
      i.is_active AS isActive,
      i.created_at AS createdAt,
      i.updated_at AS updatedAt
    FROM inventory_items i
    LEFT JOIN categories c ON c.id = i.category_id
    WHERE i.id = ?
      AND i.is_active = TRUE
    LIMIT 1`,
    [id]
  );

  return items[0] || null;
};

const serializeInventoryItem = (item: InventoryItemRow) => ({
  ...item,
  isActive: Boolean(item.isActive),
});

const getSessionUser = async (
  request: Request
): Promise<DatabaseUserRow | null> => {
  const token = request.cookies?.[SESSION_COOKIE];

  if (typeof token !== "string") {
    return null;
  }

  try {
    const decoded = jwt.verify(token, getJwtSecret());

    if (
      typeof decoded === "string" ||
      typeof decoded.sub !== "string"
    ) {
      return null;
    }

    const users = await databaseQuery<DatabaseUserRow[]>(
      `SELECT
        CAST(id AS CHAR) AS id,
        username,
        full_name AS fullName,
        password_hash AS passwordHash,
        pin_hash AS pinHash,
        role
      FROM users
      WHERE id = ?
        AND is_active = TRUE
      LIMIT 1`,
      [decoded.sub]
    );

    return users[0] || null;
  } catch {
    return null;
  }
};

const requireManager = async (
  request: Request,
  response: Response
): Promise<DatabaseUserRow | null> => {
  const user = await getSessionUser(request);

  if (!user) {
    response.status(401).json({
      success: false,
      message: "Please log in to manage inventory.",
    });

    return null;
  }

  if (user.role !== "owner" && user.role !== "admin") {
    response.status(403).json({
      success: false,
      message: "Only an owner or admin can manage inventory.",
    });

    return null;
  }

  return user;
};

const isDuplicateEntry = (error: unknown): boolean => {
  return (
    isRecord(error) &&
    error.code === "ER_DUP_ENTRY"
  );
};

const sendDatabaseError = (
  response: Response,
  error: unknown,
  message: string
): void => {
  console.error(message, error);

  if (isDuplicateEntry(error)) {
    response.status(409).json({
      success: false,
      message: "An inventory item with this SKU already exists.",
    });

    return;
  }

  response.status(500).json({
    success: false,
    message,
  });
};

router.get("/categories", async (request, response) => {
  try {
    const manager = await requireManager(request, response);

    if (!manager) {
      return;
    }

    const categories = await databaseQuery<InventoryCategoryRow[]>(
      `SELECT
        CAST(id AS CHAR) AS id,
        name
      FROM categories
      WHERE category_type = 'inventory'
      ORDER BY name ASC`
    );

    response.status(200).json({
      success: true,
      categories,
    });
  } catch (error) {
    sendDatabaseError(
      response,
      error,
      "Failed to retrieve inventory categories."
    );
  }
});

router.get("/", async (request, response) => {
  try {
    const manager = await requireManager(request, response);

    if (!manager) {
      return;
    }

    const items = await databaseQuery<InventoryItemRow[]>(
      `SELECT
        CAST(i.id AS CHAR) AS id,
        i.sku,
        i.name,
        CAST(i.category_id AS CHAR) AS categoryId,
        c.name AS categoryName,
        i.unit,
        i.current_stock AS currentStock,
        i.reorder_level AS reorderLevel,
        i.cost_per_unit AS costPerUnit,
        i.image_path AS imagePath,
        i.is_active AS isActive,
        i.created_at AS createdAt,
        i.updated_at AS updatedAt
      FROM inventory_items i
      LEFT JOIN categories c ON c.id = i.category_id
      WHERE i.is_active = TRUE
      ORDER BY i.name ASC, i.id ASC`
    );

    response.status(200).json({
      success: true,
      items: items.map(serializeInventoryItem),
    });
  } catch (error) {
    sendDatabaseError(
      response,
      error,
      "Failed to retrieve inventory items."
    );
  }
});

router.get("/:id", async (request, response) => {
  try {
    const manager = await requireManager(request, response);

    if (!manager) {
      return;
    }

    const id = request.params.id;

    if (!isValidDatabaseId(id)) {
      response.status(400).json({
        success: false,
        message: "Invalid inventory item ID.",
      });

      return;
    }

    const item = await findInventoryItem(id);

    if (!item) {
      response.status(404).json({
        success: false,
        message: "Inventory item not found.",
      });

      return;
    }

    response.status(200).json({
      success: true,
      item: serializeInventoryItem(item),
    });
  } catch (error) {
    sendDatabaseError(
      response,
      error,
      "Failed to retrieve inventory item."
    );
  }
});

router.post(
  "/",
  handleImageUpload,
  async (request, response) => {
    let savedImagePath: string | null = null;

    try {
      const manager = await requireManager(request, response);

      if (!manager) {
        return;
      }

      const validation = parseInventoryItemInput(request.body);

      if (!validation.success) {
        response.status(400).json({
          success: false,
          message: validation.message,
        });

        return;
      }

      const {
        sku,
        name,
        categoryId,
        unit,
        openingStock,
        reorderLevel,
        costPerUnit,
      } = validation.data;

      let categoryName: string | null = null;

      if (categoryId) {
        const category = await findInventoryCategory(categoryId);

        if (!category) {
          response.status(400).json({
            success: false,
            message: "The selected inventory category does not exist.",
          });

          return;
        }

        categoryName = category.name;
      }

      savedImagePath = await saveInventoryImage(request.file);

      const connection = await databasePool.getConnection();

      let itemId = "";

      try {
        await connection.beginTransaction();

        const result = await connection.query(
          `INSERT INTO inventory_items (
            sku,
            name,
            category_id,
            unit,
            current_stock,
            reorder_level,
            cost_per_unit,
            image_path
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            sku,
            name,
            categoryId,
            unit,
            openingStock,
            reorderLevel,
            costPerUnit,
            savedImagePath,
          ]
        ) as unknown as InsertResult;

        itemId = String(result.insertId);

        if (openingStock > 0) {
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
            ) VALUES (?, 'stock_in', ?, ?, 'initial_stock', ?, ?, ?)`,
            [
              itemId,
              openingStock,
              costPerUnit,
              itemId,
              "Initial stock entry",
              manager.id,
            ]
          );
        }

        await connection.commit();
      } catch (error) {
        await connection.rollback();
        throw error;
      } finally {
        connection.release();
      }

      response.status(201).json({
        success: true,
        message: "Inventory item created successfully.",
        item: {
          id: itemId,
          sku,
          name,
          categoryId,
          categoryName,
          unit,
          currentStock: String(openingStock),
          reorderLevel: String(reorderLevel),
          costPerUnit: String(costPerUnit),
          imagePath: savedImagePath,
          isActive: true,
        },
      });
    } catch (error) {
      await removeInventoryImage(savedImagePath);

      sendDatabaseError(
        response,
        error,
        "Failed to create inventory item."
      );
    }
  }
);

router.put(
  "/:id",
  handleImageUpload,
  async (request, response) => {
    let savedImagePath: string | null = null;

    try {
      const manager = await requireManager(request, response);

      if (!manager) {
        return;
      }

      const id = request.params.id;

      if (!isValidDatabaseId(id)) {
        response.status(400).json({
          success: false,
          message: "Invalid inventory item ID.",
        });

        return;
      }

      const existingItem = await findInventoryItem(id);

      if (!existingItem) {
        response.status(404).json({
          success: false,
          message: "Inventory item not found.",
        });

        return;
      }

      const validation = parseInventoryItemInput(request.body);

      if (!validation.success) {
        response.status(400).json({
          success: false,
          message: validation.message,
        });

        return;
      }

      const {
        sku,
        name,
        categoryId,
        unit,
        reorderLevel,
        costPerUnit,
      } = validation.data;

      let categoryName: string | null = null;

      if (categoryId) {
        const category = await findInventoryCategory(categoryId);

        if (!category) {
          response.status(400).json({
            success: false,
            message: "The selected inventory category does not exist.",
          });

          return;
        }

        categoryName = category.name;
      }

      savedImagePath = await saveInventoryImage(request.file);

      await databaseQuery<ModifyResult>(
        `UPDATE inventory_items
        SET
          sku = ?,
          name = ?,
          category_id = ?,
          unit = ?,
          reorder_level = ?,
          cost_per_unit = ?,
          image_path = COALESCE(?, image_path)
        WHERE id = ?
          AND is_active = TRUE`,
        [
          sku,
          name,
          categoryId,
          unit,
          reorderLevel,
          costPerUnit,
          savedImagePath,
          id,
        ]
      );

      if (savedImagePath && existingItem.imagePath) {
        await removeInventoryImage(existingItem.imagePath);
      }

      const updatedItem = await findInventoryItem(id);

      if (!updatedItem) {
        response.status(404).json({
          success: false,
          message: "Inventory item could not be retrieved after updating.",
        });

        return;
      }

      response.status(200).json({
        success: true,
        message: "Inventory item updated successfully.",
        item: {
          ...serializeInventoryItem(updatedItem),
          categoryName,
        },
      });
    } catch (error) {
      await removeInventoryImage(savedImagePath);

      sendDatabaseError(
        response,
        error,
        "Failed to update inventory item."
      );
    }
  }
);

router.post("/:id/adjustments", async (request, response) => {
  try {
    const manager = await requireManager(request, response);

    if (!manager) {
      return;
    }

    const id = request.params.id;

    if (!isValidDatabaseId(id)) {
      response.status(400).json({
        success: false,
        message: "Invalid inventory item ID.",
      });

      return;
    }

    if (!isRecord(request.body)) {
      response.status(400).json({
        success: false,
        message: "Invalid request body.",
      });

      return;
    }

    const { type, quantity, reason } = request.body;

    if (type !== "stock_in" && type !== "stock_out") {
      response.status(400).json({
        success: false,
        message: "Adjustment type must be stock_in or stock_out.",
      });

      return;
    }

    const amount = parseNonNegativeNumber(quantity, -1);

    if (amount === null || amount <= 0) {
      response.status(400).json({
        success: false,
        message: "Adjustment quantity must be greater than zero.",
      });

      return;
    }

    if (
      reason !== undefined &&
      reason !== null &&
      typeof reason !== "string"
    ) {
      response.status(400).json({
        success: false,
        message: "Adjustment reason must be text.",
      });

      return;
    }

    const notes =
      typeof reason === "string" && reason.trim()
        ? reason.trim().slice(0, 500)
        : "Manual stock adjustment";

    const connection = await databasePool.getConnection();

    let newStock = 0;

    try {
      await connection.beginTransaction();

      const rows = await connection.query(
        `SELECT
          CAST(id AS CHAR) AS id,
          current_stock AS currentStock
        FROM inventory_items
        WHERE id = ?
          AND is_active = TRUE
        FOR UPDATE`,
        [id]
      ) as unknown as StockRow[];

      const item = rows[0];

      if (!item) {
        await connection.rollback();

        response.status(404).json({
          success: false,
          message: "Inventory item not found.",
        });

        return;
      }

      const currentStock = Number(item.currentStock);

      newStock =
        type === "stock_in"
          ? currentStock + amount
          : currentStock - amount;

      if (newStock < 0) {
        await connection.rollback();

        response.status(400).json({
          success: false,
          message: "Insufficient stock. Quantity cannot go below zero.",
        });

        return;
      }

      const movementType =
        type === "stock_in" ? "stock_in" : "adjustment_out";

      await connection.query(
        `UPDATE inventory_items
        SET current_stock = ?
        WHERE id = ?`,
        [newStock, id]
      );

      await connection.query(
        `INSERT INTO stock_movements (
          inventory_item_id,
          movement_type,
          quantity,
          reference_type,
          notes,
          created_by
        ) VALUES (?, ?, ?, 'manual_adjustment', ?, ?)`,
        [
          id,
          movementType,
          amount,
          notes,
          manager.id,
        ]
      );

      await connection.commit();
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }

    const updatedItem = await findInventoryItem(id);

    response.status(200).json({
      success: true,
      message: "Stock adjustment recorded successfully.",
      item: updatedItem
        ? serializeInventoryItem(updatedItem)
        : null,
    });
  } catch (error) {
    sendDatabaseError(
      response,
      error,
      "Failed to adjust inventory stock."
    );
  }
});

router.delete("/:id", async (request, response) => {
  try {
    const manager = await requireManager(request, response);

    if (!manager) {
      return;
    }

    const id = request.params.id;

    if (!isValidDatabaseId(id)) {
      response.status(400).json({
        success: false,
        message: "Invalid inventory item ID.",
      });

      return;
    }

    const result = await databaseQuery<ModifyResult>(
      `UPDATE inventory_items
      SET is_active = FALSE
      WHERE id = ?
        AND is_active = TRUE`,
      [id]
    );

    if (result.affectedRows === 0) {
      response.status(404).json({
        success: false,
        message: "Inventory item not found.",
      });

      return;
    }

    response.status(200).json({
      success: true,
      message: "Inventory item deactivated successfully.",
    });
  } catch (error) {
    sendDatabaseError(
      response,
      error,
      "Failed to deactivate inventory item."
    );
  }
});

export default router;