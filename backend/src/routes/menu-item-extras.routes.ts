import {
  Router,
  type Request,
  type Response,
} from "express";
import jwt from "jsonwebtoken";
import { databasePool } from "../config/database";
import { databaseQuery } from "../database/query";

const router = Router();

const SESSION_COOKIE = "chatabs_session";

interface DatabaseUserRow {
  id: string;
  username: string;
  fullName: string;
  passwordHash: string;
  pinHash: string;
  role: "owner" | "admin" | "cashier";
}

interface ExtraIngredientRow {
  id: string;
  inventoryItemId: string;
  ingredientName: string;
  unit: string;
  quantity: string | number;
  isActive: boolean | number;
}

interface ExtraRow {
  id: string;
  menuItemId: string;
  name: string;
  price: string | number;
  isActive: boolean | number;
  sortOrder: number | string;
  createdAt: Date | string;
  updatedAt: Date | string;
  ingredients?: ExtraIngredientRow[];
}

interface MenuItemRow {
  id: string;
}

interface ExtraLookupRow {
  id: string;
  menuItemId: string;
}

interface InventoryLookupRow {
  id: string;
}

interface InsertResult {
  insertId: bigint | number | string;
}

interface ModifyResult {
  affectedRows: number;
}

interface ExtraInput {
  name: string;
  price: number;
  sortOrder: number;
}

interface ExtraRecipeInput {
  inventoryItemId: string;
  quantity: number;
}

class ExtraError extends Error {
  statusCode: number;

  constructor(message: string, statusCode: number) {
    super(message);
    this.name = "ExtraError";
    this.statusCode = statusCode;
  }
}

const isRecord = (
  value: unknown
): value is Record<string, unknown> => {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value)
  );
};

const isValidDatabaseId = (
  value: unknown
): value is string => {
  if (
    typeof value !== "string" ||
    !/^[1-9]\d*$/.test(value)
  ) {
    return false;
  }

  try {
    return BigInt(value) <= 18446744073709551615n;
  } catch {
    return false;
  }
};

const isValidPrice = (value: unknown): boolean => {
  if (
    typeof value !== "number" &&
    typeof value !== "string"
  ) {
    return false;
  }

  if (String(value).trim() === "") {
    return false;
  }

  const price = Number(value);

  return (
    Number.isFinite(price) &&
    price >= 0 &&
    price <= 99999999.99 &&
    Math.abs(price * 100 - Math.round(price * 100)) < 0.000001
  );
};

const parseExtraInput = (
  input: unknown
):
  | { success: true; data: ExtraInput }
  | { success: false; message: string } => {
  if (!isRecord(input)) {
    return {
      success: false,
      message: "Invalid extra request.",
    };
  }

  if (
    typeof input.name !== "string" ||
    !input.name.trim()
  ) {
    return {
      success: false,
      message: "Extra name is required.",
    };
  }

  const name = input.name.trim();

  if (name.length > 100) {
    return {
      success: false,
      message: "Extra name cannot exceed 100 characters.",
    };
  }

  if (!isValidPrice(input.price)) {
    return {
      success: false,
      message: "Enter a valid extra price.",
    };
  }

  const sortOrder =
    input.sortOrder === undefined
      ? 0
      : Number(input.sortOrder);

  if (
    !Number.isInteger(sortOrder) ||
    sortOrder < 0 ||
    sortOrder > 65535
  ) {
    return {
      success: false,
      message: "Invalid extra display order.",
    };
  }

  return {
    success: true,
    data: {
      name,
      price: Number(input.price),
      sortOrder,
    },
  };
};

const parseExtraRecipe = (
  input: unknown
):
  | { success: true; data: ExtraRecipeInput[] }
  | { success: false; message: string } => {
  if (!isRecord(input) || !Array.isArray(input.recipe)) {
    return {
      success: false,
      message: "An ingredient recipe array is required.",
    };
  }

  if (input.recipe.length > 50) {
    return {
      success: false,
      message: "An extra recipe cannot contain more than 50 ingredients.",
    };
  }

  const recipe: ExtraRecipeInput[] = [];

  for (const line of input.recipe) {
    if (!isRecord(line) || !isValidDatabaseId(line.inventoryItemId)) {
      return {
        success: false,
        message: "Select a valid inventory ingredient for every recipe line.",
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
      quantity > 999999999.999 ||
      Math.abs(quantity * 1000 - Math.round(quantity * 1000)) >= 0.000001
    ) {
      return {
        success: false,
        message: "Each ingredient quantity must be greater than zero and have at most three decimal places.",
      };
    }

    recipe.push({
      inventoryItemId: line.inventoryItemId,
      quantity,
    });
  }

  const ingredientIds = recipe.map((line) => line.inventoryItemId);

  if (new Set(ingredientIds).size !== ingredientIds.length) {
    return {
      success: false,
      message: "Each ingredient can only appear once in an extra recipe.",
    };
  }

  return {
    success: true,
    data: recipe,
  };
};

const getSessionUser = async (
  request: Request
): Promise<DatabaseUserRow | null> => {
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
      message: "Please log in to manage menu item extras.",
    });

    return null;
  }

  if (user.role !== "owner" && user.role !== "admin") {
    response.status(403).json({
      success: false,
      message: "Only an owner or admin can manage menu item extras.",
    });

    return null;
  }

  return user;
};

const formatExtra = (extra: ExtraRow) => ({
  ...extra,
  id: String(extra.id),
  menuItemId: String(extra.menuItemId),
  price: Number(extra.price),
  isActive: Boolean(extra.isActive),
  sortOrder: Number(extra.sortOrder),
  ingredients: (extra.ingredients || []).map((ingredient) => ({
    ...ingredient,
    id: String(ingredient.id),
    inventoryItemId: String(ingredient.inventoryItemId),
    quantity: Number(ingredient.quantity),
    isActive: Boolean(ingredient.isActive),
  })),
});

const getExtraById = async (
  id: string
): Promise<ExtraRow | null> => {
  const extras = await databaseQuery<ExtraRow[]>(
    `SELECT
      CAST(id AS CHAR) AS id,
      CAST(menu_item_id AS CHAR) AS menuItemId,
      name,
      price,
      CAST(is_active AS UNSIGNED) AS isActive,
      CAST(sort_order AS UNSIGNED) AS sortOrder,
      created_at AS createdAt,
      updated_at AS updatedAt
    FROM menu_item_extras
    WHERE id = ?
    LIMIT 1`,
    [id]
  );

  return extras[0] || null;
};

const getExtraIngredients = async (
  extraIds: string[]
): Promise<Map<string, ExtraIngredientRow[]>> => {
  if (extraIds.length === 0) {
    return new Map();
  }

  const placeholders = extraIds.map(() => "?").join(", ");
  const ingredients = await databaseQuery<
    (ExtraIngredientRow & { extraId: string })[]
  >(
    `SELECT
      CAST(ei.menu_item_extra_id AS CHAR) AS extraId,
      CAST(ei.id AS CHAR) AS id,
      CAST(ei.inventory_item_id AS CHAR) AS inventoryItemId,
      ii.name AS ingredientName,
      ii.unit,
      ei.quantity_required AS quantity,
      CAST(ii.is_active AS UNSIGNED) AS isActive
    FROM menu_item_extra_ingredients ei
    INNER JOIN inventory_items ii
      ON ii.id = ei.inventory_item_id
    WHERE ei.menu_item_extra_id IN (${placeholders})
    ORDER BY ii.name ASC, ei.id ASC`,
    extraIds
  );

  const ingredientMap = new Map<string, ExtraIngredientRow[]>();

  for (const ingredient of ingredients) {
    const current = ingredientMap.get(ingredient.extraId) || [];
    current.push({
      id: ingredient.id,
      inventoryItemId: ingredient.inventoryItemId,
      ingredientName: ingredient.ingredientName,
      unit: ingredient.unit,
      quantity: ingredient.quantity,
      isActive: ingredient.isActive,
    });
    ingredientMap.set(ingredient.extraId, current);
  }

  return ingredientMap;
};

const isDuplicateEntry = (error: unknown): boolean => {
  return isRecord(error) && error.code === "ER_DUP_ENTRY";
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
      message: "This extra already exists for the selected menu item.",
    });

    return;
  }

  if (
    isRecord(error) &&
    error.code === "ER_NO_REFERENCED_ROW_2"
  ) {
    response.status(400).json({
      success: false,
      message: "The selected menu item or inventory ingredient does not exist.",
    });

    return;
  }

  response.status(500).json({
    success: false,
    message,
  });
};

router.get("/:menuItemId", async (request, response) => {
  try {
    const manager = await requireManager(request, response);

    if (!manager) {
      return;
    }

    const menuItemId = request.params.menuItemId;

    if (!isValidDatabaseId(menuItemId)) {
      response.status(400).json({
        success: false,
        message: "Invalid menu item ID.",
      });

      return;
    }

    const menuItems = await databaseQuery<MenuItemRow[]>(
      `SELECT CAST(id AS CHAR) AS id
      FROM menu_items
      WHERE id = ?
        AND is_active = TRUE
      LIMIT 1`,
      [menuItemId]
    );

    if (!menuItems[0]) {
      response.status(404).json({
        success: false,
        message: "Menu item not found.",
      });

      return;
    }

    const extras = await databaseQuery<ExtraRow[]>(
      `SELECT
        CAST(id AS CHAR) AS id,
        CAST(menu_item_id AS CHAR) AS menuItemId,
        name,
        price,
        CAST(is_active AS UNSIGNED) AS isActive,
        CAST(sort_order AS UNSIGNED) AS sortOrder,
        created_at AS createdAt,
        updated_at AS updatedAt
      FROM menu_item_extras
      WHERE menu_item_id = ?
      ORDER BY sort_order ASC, name ASC, id ASC`,
      [menuItemId]
    );

    const ingredientMap = await getExtraIngredients(
      extras.map((extra) => extra.id)
    );

    response.status(200).json({
      success: true,
      menuItemId,
      extras: extras.map((extra) => formatExtra({
        ...extra,
        ingredients: ingredientMap.get(extra.id) || [],
      })),
    });
  } catch (error) {
    sendDatabaseError(
      response,
      error,
      "Failed to retrieve menu item extras."
    );
  }
});

router.post("/", async (request, response) => {
  try {
    const manager = await requireManager(request, response);

    if (!manager) {
      return;
    }

    if (
      !isRecord(request.body) ||
      !isValidDatabaseId(request.body.menuItemId)
    ) {
      response.status(400).json({
        success: false,
        message: "A valid menu item ID is required.",
      });

      return;
    }

    const menuItemId = request.body.menuItemId;
    const validation = parseExtraInput(request.body);

    if (!validation.success) {
      response.status(400).json({
        success: false,
        message: validation.message,
      });

      return;
    }

    const menuItems = await databaseQuery<MenuItemRow[]>(
      `SELECT CAST(id AS CHAR) AS id
      FROM menu_items
      WHERE id = ?
        AND is_active = TRUE
      LIMIT 1`,
      [menuItemId]
    );

    if (!menuItems[0]) {
      response.status(404).json({
        success: false,
        message: "Menu item not found.",
      });

      return;
    }

    const data = validation.data;

    const result = await databaseQuery<InsertResult>(
      `INSERT INTO menu_item_extras (
        menu_item_id,
        name,
        price,
        is_active,
        sort_order
      ) VALUES (?, ?, ?, TRUE, ?)`,
      [
        menuItemId,
        data.name,
        data.price,
        data.sortOrder,
      ]
    );

    const savedExtra = await getExtraById(
      String(result.insertId)
    );

    response.status(201).json({
      success: true,
      message: "Extra added to the menu item successfully.",
      extra: savedExtra ? formatExtra(savedExtra) : null,
    });
  } catch (error) {
    if (isDuplicateEntry(error)) {
      response.status(409).json({
        success: false,
        message: "An extra with this name already exists for this item.",
      });

      return;
    }

    sendDatabaseError(
      response,
      error,
      "Failed to add menu item extra."
    );
  }
});

router.post("/bulk", async (request, response) => {
  const manager = await requireManager(request, response);

  if (!manager) {
    return;
  }

  if (
    !isRecord(request.body) ||
    !Array.isArray(request.body.menuItemIds) ||
    request.body.menuItemIds.length === 0 ||
    request.body.menuItemIds.length > 50
  ) {
    response.status(400).json({
      success: false,
      message: "Select between 1 and 50 menu items.",
    });

    return;
  }

  const menuItemIds = request.body.menuItemIds;

  if (!menuItemIds.every(isValidDatabaseId)) {
    response.status(400).json({
      success: false,
      message: "One or more menu item IDs are invalid.",
    });

    return;
  }

  if (new Set(menuItemIds).size !== menuItemIds.length) {
    response.status(400).json({
      success: false,
      message: "The same menu item cannot be selected more than once.",
    });

    return;
  }

  const validation = parseExtraInput(request.body);

  if (!validation.success) {
    response.status(400).json({
      success: false,
      message: validation.message,
    });

    return;
  }

  const placeholders = menuItemIds.map(() => "?").join(", ");
  const data = validation.data;
  const connection = await databasePool.getConnection();

  try {
    await connection.beginTransaction();

    const menuItems = await connection.query(
      `SELECT CAST(id AS CHAR) AS id
      FROM menu_items
      WHERE id IN (${placeholders})
        AND is_active = TRUE
      FOR UPDATE`,
      menuItemIds
    ) as MenuItemRow[];

    if (menuItems.length !== menuItemIds.length) {
      throw new ExtraError(
        "One or more selected menu items do not exist or are inactive.",
        404
      );
    }

    for (const menuItemId of menuItemIds) {
      await connection.query(
        `INSERT INTO menu_item_extras (
          menu_item_id,
          name,
          price,
          is_active,
          sort_order
        ) VALUES (?, ?, ?, TRUE, ?)`,
        [
          menuItemId,
          data.name,
          data.price,
          data.sortOrder,
        ]
      );
    }

    await connection.commit();

    const extras = await databaseQuery<
      (ExtraRow & { menuItemId: string })[]
    >(
      `SELECT
        CAST(id AS CHAR) AS id,
        CAST(menu_item_id AS CHAR) AS menuItemId,
        name,
        price,
        CAST(is_active AS UNSIGNED) AS isActive,
        CAST(sort_order AS UNSIGNED) AS sortOrder,
        created_at AS createdAt,
        updated_at AS updatedAt
      FROM menu_item_extras
      WHERE menu_item_id IN (${placeholders})
        AND name = ?
      ORDER BY menu_item_id ASC, id ASC`,
      [...menuItemIds, data.name]
    );

    const ingredientMap = await getExtraIngredients(
      extras.map((extra) => extra.id)
    );

    response.status(201).json({
      success: true,
      message: `Extra assigned to ${menuItemIds.length} menu items successfully.`,
      extras: extras.map((extra) => formatExtra({
        ...extra,
        ingredients: ingredientMap.get(extra.id) || [],
      })),
    });
  } catch (error) {
    try {
      await connection.rollback();
    } catch (rollbackError) {
      console.error("Bulk extras rollback failed:", rollbackError);
    }

    if (error instanceof ExtraError) {
      response.status(error.statusCode).json({
        success: false,
        message: error.message,
      });

      return;
    }

    if (isDuplicateEntry(error)) {
      response.status(409).json({
        success: false,
        message: "This extra already exists for at least one selected menu item. No assignments were made.",
      });

      return;
    }

    sendDatabaseError(
      response,
      error,
      "Failed to assign extra to menu items."
    );
  } finally {
    connection.release();
  }
});

router.put("/:id/recipe", async (request, response) => {
  const manager = await requireManager(request, response);

  if (!manager) {
    return;
  }

  const id = request.params.id;

  if (!isValidDatabaseId(id)) {
    response.status(400).json({
      success: false,
      message: "Invalid extra ID.",
    });

    return;
  }

  const validation = parseExtraRecipe(request.body);

  if (!validation.success) {
    response.status(400).json({
      success: false,
      message: validation.message,
    });

    return;
  }

  const recipe = validation.data;
  const connection = await databasePool.getConnection();

  try {
    await connection.beginTransaction();

    const extras = await connection.query(
      `SELECT
        CAST(id AS CHAR) AS id,
        CAST(menu_item_id AS CHAR) AS menuItemId
      FROM menu_item_extras
      WHERE id = ?
      LIMIT 1
      FOR UPDATE`,
      [id]
    ) as ExtraLookupRow[];

    if (!extras[0]) {
      throw new ExtraError("Extra not found.", 404);
    }

    if (recipe.length > 0) {
      const inventoryIds = recipe.map((line) => line.inventoryItemId);
      const placeholders = inventoryIds.map(() => "?").join(", ");

      const inventoryItems = await connection.query(
        `SELECT CAST(id AS CHAR) AS id
        FROM inventory_items
        WHERE id IN (${placeholders})
          AND is_active = TRUE
        ORDER BY id ASC
        FOR UPDATE`,
        inventoryIds
      ) as InventoryLookupRow[];

      if (inventoryItems.length !== inventoryIds.length) {
        throw new ExtraError(
          "One or more selected ingredients do not exist or are inactive. Refresh inventory and try again.",
          409
        );
      }
    }

    await connection.query(
      `DELETE FROM menu_item_extra_ingredients
      WHERE menu_item_extra_id = ?`,
      [id]
    );

    for (const line of recipe) {
      await connection.query(
        `INSERT INTO menu_item_extra_ingredients (
          menu_item_extra_id,
          inventory_item_id,
          quantity_required
        ) VALUES (?, ?, ?)`,
        [
          id,
          line.inventoryItemId,
          line.quantity.toFixed(3),
        ]
      );
    }

    await connection.commit();

    response.status(200).json({
      success: true,
      message: recipe.length > 0
        ? "Extra ingredient recipe saved successfully."
        : "Extra ingredient recipe cleared. This extra will not deduct inventory.",
    });
  } catch (error) {
    try {
      await connection.rollback();
    } catch (rollbackError) {
      console.error("Extra recipe rollback failed:", rollbackError);
    }

    if (error instanceof ExtraError) {
      response.status(error.statusCode).json({
        success: false,
        message: error.message,
      });

      return;
    }

    sendDatabaseError(
      response,
      error,
      "Failed to save extra ingredient recipe."
    );
  } finally {
    connection.release();
  }
});

router.put("/:id", async (request, response) => {
  try {
    const manager = await requireManager(request, response);

    if (!manager) {
      return;
    }

    const id = request.params.id;

    if (!isValidDatabaseId(id)) {
      response.status(400).json({
        success: false,
        message: "Invalid extra ID.",
      });

      return;
    }

    const validation = parseExtraInput(request.body);

    if (!validation.success) {
      response.status(400).json({
        success: false,
        message: validation.message,
      });

      return;
    }

    const existingExtra = await getExtraById(id);

    if (!existingExtra) {
      response.status(404).json({
        success: false,
        message: "Extra not found.",
      });

      return;
    }

    const data = validation.data;

    await databaseQuery<ModifyResult>(
      `UPDATE menu_item_extras
      SET
        name = ?,
        price = ?,
        sort_order = ?
      WHERE id = ?`,
      [
        data.name,
        data.price,
        data.sortOrder,
        id,
      ]
    );

    const updatedExtra = await getExtraById(id);

    response.status(200).json({
      success: true,
      message: "Menu item extra updated successfully.",
      extra: updatedExtra ? formatExtra(updatedExtra) : null,
    });
  } catch (error) {
    if (isDuplicateEntry(error)) {
      response.status(409).json({
        success: false,
        message: "An extra with this name already exists for this item.",
      });

      return;
    }

    sendDatabaseError(
      response,
      error,
      "Failed to update menu item extra."
    );
  }
});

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
        message: "Invalid extra ID.",
      });

      return;
    }

    if (
      !isRecord(request.body) ||
      typeof request.body.active !== "boolean"
    ) {
      response.status(400).json({
        success: false,
        message: "Extra availability must be true or false.",
      });

      return;
    }

    const result = await databaseQuery<ModifyResult>(
      `UPDATE menu_item_extras
      SET is_active = ?
      WHERE id = ?`,
      [
        request.body.active,
        id,
      ]
    );

    if (result.affectedRows === 0) {
      const existingExtra = await getExtraById(id);

      if (!existingExtra) {
        response.status(404).json({
          success: false,
          message: "Extra not found.",
        });

        return;
      }
    }

    const updatedExtra = await getExtraById(id);

    response.status(200).json({
      success: true,
      message: "Extra availability updated successfully.",
      extra: updatedExtra ? formatExtra(updatedExtra) : null,
    });
  } catch (error) {
    sendDatabaseError(
      response,
      error,
      "Failed to update extra availability."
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
        message: "Invalid extra ID.",
      });

      return;
    }

    const result = await databaseQuery<ModifyResult>(
      `UPDATE menu_item_extras
      SET is_active = FALSE
      WHERE id = ?
        AND is_active = TRUE`,
      [id]
    );

    if (result.affectedRows === 0) {
      const existingExtra = await getExtraById(id);

      if (!existingExtra) {
        response.status(404).json({
          success: false,
          message: "Extra not found.",
        });

        return;
      }
    }

    response.status(200).json({
      success: true,
      message: "Extra removed from the menu item.",
    });
  } catch (error) {
    sendDatabaseError(
      response,
      error,
      "Failed to remove menu item extra."
    );
  }
});

export default router;
