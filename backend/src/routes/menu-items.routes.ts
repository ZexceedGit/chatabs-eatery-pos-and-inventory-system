
import {
  Router,
  type Request,
  type Response,
  type RequestHandler,
} from "express";
import multer from "multer";
import jwt from "jsonwebtoken";
import { randomUUID } from "node:crypto";
import path from "node:path";
import { mkdir, writeFile, unlink } from "node:fs/promises";
import { databasePool } from "../config/database";
import { databaseQuery } from "../database/query";

const router = Router();

const SESSION_COOKIE = "chatabs_session";
const IMAGE_MAX_SIZE = 5 * 1024 * 1024;

interface DatabaseUserRow {
  id: string;
  username: string;
  fullName: string;
  passwordHash: string;
  pinHash: string;
  role: "owner" | "admin" | "cashier";
}

interface MenuCategoryRow {
  id: string;
  name: string;
}

interface MenuItemRow {
  id: string;
  sku: string | null;
  name: string;
  categoryId: string;
  categoryName: string;
  description: string | null;
  price: string | number;
  imagePath: string | null;
  isAvailable: boolean | number;
  createdAt: Date | string;
  updatedAt: Date | string;
}

interface PublicMenuItemRow {
  id: string;
  sku: string | null;
  name: string;
  categoryId: string;
  categoryName: string;
  description: string | null;
  price: string | number;
  imagePath: string | null;
  isAvailable: boolean | number;
}

interface MenuItemExtraRow {
  id: string;
  name: string;
  price: string | number;
  isActive: boolean | number;
  sortOrder: number | string;
}

interface RecipeRow {
  inventoryItemId: string;
  ingredientName: string;
  unit: string;
  quantity: string | number;
  currentStock: string | number | null;
  isActive: boolean | number;
}

interface InsertResult {
  insertId: bigint | number | string;
}

interface ModifyResult {
  affectedRows: number;
}

interface RecipeInput {
  inventoryItemId: string;
  quantity: number;
}

interface MenuItemInput {
  sku: string | null;
  name: string;
  categoryId: string;
  description: string | null;
  price: number;
  available: boolean;
  recipe: RecipeInput[];
  removeImage: boolean;
}

type ValidationResult =
  | { success: true; data: MenuItemInput }
  | { success: false; message: string };

const uploadDirectory = path.resolve(
  process.cwd(),
  "uploads",
  "menu"
);

const imageUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: IMAGE_MAX_SIZE,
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

const parseBoolean = (
  value: unknown,
  defaultValue: boolean
): boolean | null => {
  if (value === undefined || value === null || value === "") {
    return defaultValue;
  }

  if (typeof value === "boolean") {
    return value;
  }

  if (value === "true") return true;
  if (value === "false") return false;

  return null;
};

const parseRecipe = (value: unknown): unknown[] | null => {
  if (value === undefined || value === null || value === "") {
    return [];
  }

  if (Array.isArray(value)) {
    return value;
  }

  if (typeof value !== "string") {
    return null;
  }

  try {
    const parsed: unknown = JSON.parse(value);

    return Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
};

const parseMenuItemInput = (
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
      message: "Food name is required.",
    };
  }

  const name = input.name.trim();

  if (name.length > 150) {
    return {
      success: false,
      message: "Food name cannot exceed 150 characters.",
    };
  }

  if (
    typeof input.categoryId !== "string" ||
    !isValidDatabaseId(input.categoryId)
  ) {
    return {
      success: false,
      message: "A valid menu category is required.",
    };
  }

  if (
    input.description !== undefined &&
    input.description !== null &&
    typeof input.description !== "string"
  ) {
    return {
      success: false,
      message: "Description must be text.",
    };
  }

  const description =
    typeof input.description === "string" &&
    input.description.trim()
      ? input.description.trim()
      : null;

  const price =
    typeof input.price === "number" ||
    typeof input.price === "string"
      ? Number(input.price)
      : NaN;

  if (
    !Number.isFinite(price) ||
    price < 0 ||
    price > 99999999.99
  ) {
    return {
      success: false,
      message: "Enter a valid selling price.",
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

  const available = parseBoolean(input.available, true);

  if (available === null) {
    return {
      success: false,
      message: "Availability must be true or false.",
    };
  }

  const rawRecipe = parseRecipe(input.recipe);

  if (!rawRecipe) {
    return {
      success: false,
      message: "Invalid recipe data.",
    };
  }

  const recipe: RecipeInput[] = [];

  for (const line of rawRecipe) {
    if (!isRecord(line)) {
      return {
        success: false,
        message: "Invalid recipe ingredient.",
      };
    }

    const inventoryItemId =
      line.inventoryItemId ?? line.ingredientId;

    if (!isValidDatabaseId(inventoryItemId)) {
      return {
        success: false,
        message: "Select a valid inventory ingredient.",
      };
    }

    const quantity =
      typeof line.quantity === "number" ||
      typeof line.quantity === "string"
        ? Number(line.quantity)
        : NaN;

    if (
      !Number.isFinite(quantity) ||
      quantity <= 0 ||
      quantity > 999999999
    ) {
      return {
        success: false,
        message: "Each ingredient needs a quantity greater than zero.",
      };
    }

    recipe.push({
      inventoryItemId,
      quantity,
    });
  }

  const ingredientIds = recipe.map(
    (line) => line.inventoryItemId
  );

  if (new Set(ingredientIds).size !== ingredientIds.length) {
    return {
      success: false,
      message: "Each ingredient can only appear once in a recipe.",
    };
  }

  const removeImage = parseBoolean(input.removeImage, false);

  if (removeImage === null) {
    return {
      success: false,
      message: "Invalid image removal value.",
    };
  }

  return {
    success: true,
    data: {
      sku,
      name,
      categoryId: input.categoryId,
      description,
      price,
      available,
      recipe,
      removeImage,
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

const saveMenuImage = async (
  file: Express.Multer.File | undefined
): Promise<string | null> => {
  if (!file) {
    return null;
  }

  const extension = getImageExtension(file.buffer);

  if (!extension) {
    throw new Error(
      "The uploaded file is not a valid JPG, PNG, or WEBP image."
    );
  }

  await mkdir(uploadDirectory, { recursive: true });

  const fileName = `${randomUUID()}.${extension}`;

  await writeFile(
    path.join(uploadDirectory, fileName),
    file.buffer,
    { flag: "wx" }
  );

  return `/uploads/menu/${fileName}`;
};

const removeMenuImage = async (
  imagePath: string | null
): Promise<void> => {
  if (!imagePath || !imagePath.startsWith("/uploads/menu/")) {
    return;
  }

  const fileName = path.basename(imagePath);

  if (!fileName || fileName === "." || fileName === "..") {
    return;
  }

  await unlink(
    path.join(uploadDirectory, fileName)
  ).catch(() => undefined);
};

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

const requireAuthenticated = async (
  request: Request,
  response: Response
): Promise<DatabaseUserRow | null> => {
  const user = await getSessionUser(request);

  if (!user) {
    response.status(401).json({
      success: false,
      message: "Please log in to view menu items.",
    });

    return null;
  }

  return user;
};

const requireManager = async (
  request: Request,
  response: Response
): Promise<DatabaseUserRow | null> => {
  const user = await requireAuthenticated(request, response);

  if (!user) {
    return null;
  }

  if (user.role !== "owner" && user.role !== "admin") {
    response.status(403).json({
      success: false,
      message: "Only an owner or admin can manage menu items.",
    });

    return null;
  }

  return user;
};

const findMenuCategory = async (
  categoryId: string
): Promise<MenuCategoryRow | null> => {
  const categories = await databaseQuery<MenuCategoryRow[]>(
    `SELECT
      CAST(id AS CHAR) AS id,
      name
    FROM categories
    WHERE id = ?
      AND category_type = 'menu'
    LIMIT 1`,
    [categoryId]
  );

  return categories[0] || null;
};

const validateRecipeIngredients = async (
  recipe: RecipeInput[]
): Promise<string | null> => {
  if (recipe.length === 0) {
    return null;
  }

  const placeholders = recipe.map(() => "?").join(", ");
  const ids = recipe.map((line) => line.inventoryItemId);

  const ingredients = await databaseQuery<
    { id: string }[]
  >(
    `SELECT CAST(id AS CHAR) AS id
    FROM inventory_items
    WHERE is_active = TRUE
      AND id IN (${placeholders})`,
    ids
  );

  const availableIds = new Set(
    ingredients.map((ingredient) => ingredient.id)
  );

  const missingIngredient = ids.find(
    (id) => !availableIds.has(id)
  );

  return missingIngredient
    ? "One or more selected ingredients no longer exist or are inactive."
    : null;
};

const getMenuItem = async (
  id: string
): Promise<
  (MenuItemRow & {
    recipe: RecipeRow[];
    extras: MenuItemExtraRow[];
  }) | null
> => {
  const items = await databaseQuery<MenuItemRow[]>(
    `SELECT
      CAST(mi.id AS CHAR) AS id,
      mi.sku,
      mi.name,
      CAST(mi.category_id AS CHAR) AS categoryId,
      c.name AS categoryName,
      mi.description,
      mi.price,
      mi.image_path AS imagePath,
      CAST(mi.is_available AS UNSIGNED) AS isAvailable,
      mi.created_at AS createdAt,
      mi.updated_at AS updatedAt
    FROM menu_items mi
    INNER JOIN categories c ON c.id = mi.category_id
    WHERE mi.id = ?
      AND mi.is_active = TRUE
    LIMIT 1`,
    [id]
  );

  const item = items[0];

  if (!item) {
    return null;
  }

  const recipe = await databaseQuery<RecipeRow[]>(
    `SELECT
      CAST(ri.inventory_item_id AS CHAR) AS inventoryItemId,
      i.name AS ingredientName,
      i.unit,
      ri.quantity_required AS quantity,
      i.current_stock AS currentStock,
      CAST(i.is_active AS UNSIGNED) AS isActive
    FROM recipe_ingredients ri
    INNER JOIN inventory_items i
      ON i.id = ri.inventory_item_id
    WHERE ri.menu_item_id = ?
    ORDER BY i.name ASC`,
    [id]
  );

  const extras = await databaseQuery<MenuItemExtraRow[]>(
    `SELECT
      CAST(id AS CHAR) AS id,
      name,
      price,
      CAST(is_active AS UNSIGNED) AS isActive,
      CAST(sort_order AS UNSIGNED) AS sortOrder
    FROM menu_item_extras
    WHERE menu_item_id = ?
      AND is_active = TRUE
    ORDER BY sort_order ASC, name ASC, id ASC`,
    [id]
  );

  return {
    ...item,
    recipe,
    extras,
  };
};

const getPublicMenuItems = async (): Promise<PublicMenuItemRow[]> => {
  return databaseQuery<PublicMenuItemRow[]>(
    `SELECT
      CAST(mi.id AS CHAR) AS id,
      mi.sku,
      mi.name,
      CAST(mi.category_id AS CHAR) AS categoryId,
      c.name AS categoryName,
      mi.description,
      mi.price,
      mi.image_path AS imagePath,
      CAST(mi.is_available AS UNSIGNED) AS isAvailable
    FROM menu_items mi
    INNER JOIN categories c ON c.id = mi.category_id
    WHERE mi.is_active = TRUE
      AND c.category_type = 'menu'
    ORDER BY c.name ASC, mi.name ASC, mi.id ASC`
  );
};

const getAllMenuItems = async (): Promise<
  (MenuItemRow & {
    recipe: RecipeRow[];
    extras: MenuItemExtraRow[];
  })[]
> => {
  const items = await databaseQuery<MenuItemRow[]>(
    `SELECT
      CAST(mi.id AS CHAR) AS id,
      mi.sku,
      mi.name,
      CAST(mi.category_id AS CHAR) AS categoryId,
      c.name AS categoryName,
      mi.description,
      mi.price,
      mi.image_path AS imagePath,
      CAST(mi.is_available AS UNSIGNED) AS isAvailable,
      mi.created_at AS createdAt,
      mi.updated_at AS updatedAt
    FROM menu_items mi
    INNER JOIN categories c ON c.id = mi.category_id
    WHERE mi.is_active = TRUE
      AND c.category_type = 'menu'
    ORDER BY c.name ASC, mi.name ASC, mi.id ASC`
  );

  if (items.length === 0) {
    return [];
  }

  const placeholders = items.map(() => "?").join(", ");
  const ids = items.map((item) => item.id);

  const recipes = await databaseQuery<
    (RecipeRow & { menuItemId: string })[]
  >(
    `SELECT
      CAST(ri.menu_item_id AS CHAR) AS menuItemId,
      CAST(ri.inventory_item_id AS CHAR) AS inventoryItemId,
      i.name AS ingredientName,
      i.unit,
      ri.quantity_required AS quantity,
      i.current_stock AS currentStock,
      CAST(i.is_active AS UNSIGNED) AS isActive
    FROM recipe_ingredients ri
    INNER JOIN inventory_items i
      ON i.id = ri.inventory_item_id
    WHERE ri.menu_item_id IN (${placeholders})
    ORDER BY i.name ASC`,
    ids
  );

  const recipeMap = new Map<string, RecipeRow[]>();

  for (const recipe of recipes) {
    const current = recipeMap.get(recipe.menuItemId) || [];

    current.push({
      inventoryItemId: recipe.inventoryItemId,
      ingredientName: recipe.ingredientName,
      unit: recipe.unit,
      quantity: recipe.quantity,
      currentStock: recipe.currentStock,
      isActive: recipe.isActive,
    });

    recipeMap.set(recipe.menuItemId, current);
  }

  const extras = await databaseQuery<
    (MenuItemExtraRow & { menuItemId: string })[]
  >(
    `SELECT
      CAST(menu_item_id AS CHAR) AS menuItemId,
      CAST(id AS CHAR) AS id,
      name,
      price,
      CAST(is_active AS UNSIGNED) AS isActive,
      CAST(sort_order AS UNSIGNED) AS sortOrder
    FROM menu_item_extras
    WHERE menu_item_id IN (${placeholders})
      AND is_active = TRUE
    ORDER BY sort_order ASC, name ASC, id ASC`,
    ids
  );

  const extrasMap = new Map<string, MenuItemExtraRow[]>();

  for (const extra of extras) {
    const current = extrasMap.get(extra.menuItemId) || [];

    current.push({
      id: extra.id,
      name: extra.name,
      price: extra.price,
      isActive: extra.isActive,
      sortOrder: extra.sortOrder,
    });

    extrasMap.set(extra.menuItemId, current);
  }

  return items.map((item) => ({
    ...item,
    recipe: recipeMap.get(item.id) || [],
    extras: extrasMap.get(item.id) || [],
  }));
};

const formatMenuItem = (
  item: MenuItemRow & {
    recipe: RecipeRow[];
    extras: MenuItemExtraRow[];
  }
) => ({
  ...item,
  price: Number(item.price),
  isAvailable: Boolean(item.isAvailable),
  recipe: item.recipe.map((ingredient) => ({
    ...ingredient,
    quantity: Number(ingredient.quantity),
    currentStock:
      ingredient.currentStock === null ||
      ingredient.currentStock === undefined
        ? null
        : Number(ingredient.currentStock),
    isActive: Boolean(ingredient.isActive),
  })),
  extras: item.extras.map((extra) => ({
    ...extra,
    price: Number(extra.price),
    isActive: Boolean(extra.isActive),
    sortOrder: Number(extra.sortOrder),
  })),
});

const formatPublicMenuItem = (item: PublicMenuItemRow) => ({
  id: item.id,
  sku: item.sku,
  name: item.name,
  categoryId: item.categoryId,
  categoryName: item.categoryName,
  description: item.description,
  price: Number(item.price),
  imagePath: item.imagePath,
  isAvailable: Boolean(item.isAvailable),
});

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
      message: "An item with this SKU already exists.",
    });

    return;
  }

  if (
    isRecord(error) &&
    error.code === "ER_NO_REFERENCED_ROW_2"
  ) {
    response.status(400).json({
      success: false,
      message: "The selected category or ingredient does not exist.",
    });

    return;
  }

  response.status(500).json({
    success: false,
    message,
  });
};

router.get("/", async (request, response) => {
  try {
    const user = await getSessionUser(request);

    if (!user) {
      const items = await getPublicMenuItems();

      response.status(200).json({
        success: true,
        items: items.map(formatPublicMenuItem),
      });

      return;
    }

    const items = await getAllMenuItems();

    response.status(200).json({
      success: true,
      items: items.map(formatMenuItem),
    });
  } catch (error) {
    sendDatabaseError(
      response,
      error,
      "Failed to retrieve menu items."
    );
  }
});

router.get("/:id", async (request, response) => {
  try {
    const user = await requireAuthenticated(request, response);

    if (!user) {
      return;
    }

    const id = request.params.id;

    if (!isValidDatabaseId(id)) {
      response.status(400).json({
        success: false,
        message: "Invalid menu item ID.",
      });

      return;
    }

    const item = await getMenuItem(id);

    if (!item) {
      response.status(404).json({
        success: false,
        message: "Menu item not found.",
      });

      return;
    }

    response.status(200).json({
      success: true,
      item: formatMenuItem(item),
    });
  } catch (error) {
    sendDatabaseError(
      response,
      error,
      "Failed to retrieve menu item."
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

      const validation = parseMenuItemInput(request.body);

      if (!validation.success) {
        response.status(400).json({
          success: false,
          message: validation.message,
        });

        return;
      }

      const data = validation.data;

      const category = await findMenuCategory(data.categoryId);

      if (!category) {
        response.status(400).json({
          success: false,
          message: "The selected menu category does not exist.",
        });

        return;
      }

      const ingredientError = await validateRecipeIngredients(
        data.recipe
      );

      if (ingredientError) {
        response.status(400).json({
          success: false,
          message: ingredientError,
        });

        return;
      }

      savedImagePath = await saveMenuImage(request.file);

      const connection = await databasePool.getConnection();

      let itemId = "";

      try {
        await connection.beginTransaction();

        const result = await connection.query(
          `INSERT INTO menu_items (
            sku,
            name,
            category_id,
            description,
            price,
            image_path,
            is_available,
            is_active
          ) VALUES (?, ?, ?, ?, ?, ?, ?, TRUE)`,
          [
            data.sku,
            data.name,
            data.categoryId,
            data.description,
            data.price,
            savedImagePath,
            data.available,
          ]
        ) as unknown as InsertResult;

        itemId = String(result.insertId);

        for (const line of data.recipe) {
          await connection.query(
            `INSERT INTO recipe_ingredients (
              menu_item_id,
              inventory_item_id,
              quantity_required
            ) VALUES (?, ?, ?)`,
            [
              itemId,
              line.inventoryItemId,
              line.quantity,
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

      const savedItem = await getMenuItem(itemId);

      response.status(201).json({
        success: true,
        message: "Menu item created successfully.",
        item: savedItem ? formatMenuItem(savedItem) : null,
      });
    } catch (error) {
      await removeMenuImage(savedImagePath);

      sendDatabaseError(
        response,
        error,
        "Failed to create menu item."
      );
    }
  }
);

router.put(
  "/:id",
  handleImageUpload,
  async (request, response) => {
    let savedImagePath: string | null = null;
    let databaseCommitted = false;

    try {
      const manager = await requireManager(request, response);

      if (!manager) {
        return;
      }

      const id = request.params.id;

      if (!isValidDatabaseId(id)) {
        response.status(400).json({
          success: false,
          message: "Invalid menu item ID.",
        });

        return;
      }

      const existingItem = await getMenuItem(id);

      if (!existingItem) {
        response.status(404).json({
          success: false,
          message: "Menu item not found.",
        });

        return;
      }

      const validation = parseMenuItemInput(request.body);

      if (!validation.success) {
        response.status(400).json({
          success: false,
          message: validation.message,
        });

        return;
      }

      const data = validation.data;

      const category = await findMenuCategory(data.categoryId);

      if (!category) {
        response.status(400).json({
          success: false,
          message: "The selected menu category does not exist.",
        });

        return;
      }

      const ingredientError = await validateRecipeIngredients(
        data.recipe
      );

      if (ingredientError) {
        response.status(400).json({
          success: false,
          message: ingredientError,
        });

        return;
      }

      savedImagePath = await saveMenuImage(request.file);

      let nextImagePath = existingItem.imagePath;

      if (data.removeImage) {
        nextImagePath = null;
      }

      if (savedImagePath) {
        nextImagePath = savedImagePath;
      }

      const connection = await databasePool.getConnection();

      try {
        await connection.beginTransaction();

        await connection.query(
          `UPDATE menu_items
          SET
            sku = ?,
            name = ?,
            category_id = ?,
            description = ?,
            price = ?,
            image_path = ?,
            is_available = ?
          WHERE id = ?
            AND is_active = TRUE`,
          [
            data.sku,
            data.name,
            data.categoryId,
            data.description,
            data.price,
            nextImagePath,
            data.available,
            id,
          ]
        );

        await connection.query(
          `DELETE FROM recipe_ingredients
          WHERE menu_item_id = ?`,
          [id]
        );

        for (const line of data.recipe) {
          await connection.query(
            `INSERT INTO recipe_ingredients (
              menu_item_id,
              inventory_item_id,
              quantity_required
            ) VALUES (?, ?, ?)`,
            [
              id,
              line.inventoryItemId,
              line.quantity,
            ]
          );
        }

        await connection.commit();
        databaseCommitted = true;
      } catch (error) {
        await connection.rollback();
        throw error;
      } finally {
        connection.release();
      }

      if (
        databaseCommitted &&
        (savedImagePath || data.removeImage) &&
        existingItem.imagePath
      ) {
        await removeMenuImage(existingItem.imagePath);
      }

      const updatedItem = await getMenuItem(id);

      response.status(200).json({
        success: true,
        message: "Menu item updated successfully.",
        item: updatedItem ? formatMenuItem(updatedItem) : null,
      });
    } catch (error) {
      if (!databaseCommitted) {
        await removeMenuImage(savedImagePath);
      }

      sendDatabaseError(
        response,
        error,
        "Failed to update menu item."
      );
    }
  }
);

router.patch("/:id/availability", async (request, response) => {
  try {
    const manager = await requireManager(request, response);

    if (!manager) {
      return;
    }

    const id = request.params.id;

    if (!isValidDatabaseId(id)) {
      response.status(400).json({
        success: false,
        message: "Invalid menu item ID.",
      });

      return;
    }

    if (
      !isRecord(request.body) ||
      typeof request.body.available !== "boolean"
    ) {
      response.status(400).json({
        success: false,
        message: "Availability must be true or false.",
      });

      return;
    }

    const result = await databaseQuery<ModifyResult>(
      `UPDATE menu_items
      SET is_available = ?
      WHERE id = ?
        AND is_active = TRUE`,
      [
        request.body.available,
        id,
      ]
    );

    if (result.affectedRows === 0) {
      const item = await getMenuItem(id);

      if (!item) {
        response.status(404).json({
          success: false,
          message: "Menu item not found.",
        });

        return;
      }
    }

    response.status(200).json({
      success: true,
      message: "Menu item availability updated.",
    });
  } catch (error) {
    sendDatabaseError(
      response,
      error,
      "Failed to update menu item availability."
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
        message: "Invalid menu item ID.",
      });

      return;
    }

    const result = await databaseQuery<ModifyResult>(
      `UPDATE menu_items
      SET is_active = FALSE
      WHERE id = ?
        AND is_active = TRUE`,
      [id]
    );

    if (result.affectedRows === 0) {
      response.status(404).json({
        success: false,
        message: "Menu item not found.",
      });

      return;
    }

    response.status(200).json({
      success: true,
      message: "Menu item deactivated successfully.",
    });
  } catch (error) {
    sendDatabaseError(
      response,
      error,
      "Failed to deactivate menu item."
    );
  }
});

export default router;
