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
  role: "owner" | "admin" | "cashier";
}

interface AddOnIngredientRow {
  id: string;
  inventoryItemId: string;
  ingredientName: string;
  unit: string;
  quantity: string | number;
  isActive: boolean | number;
  currentStock: string | number;
}

interface AddOnRow {
  id: string;
  name: string;
  price: string | number;
  isActive: boolean | number;
  sortOrder: number | string;
  createdAt: Date | string;
  updatedAt: Date | string;
  ingredients?: AddOnIngredientRow[];
}

interface InventoryLookupRow {
  id: string;
}

interface InsertResult {
  insertId: bigint | number | string;
}

interface AddOnInput {
  name: string;
  price: number;
  sortOrder: number;
}

interface AddOnRecipeInput {
  inventoryItemId: string;
  quantity: number;
}

class AddOnError extends Error {
  statusCode: number;

  constructor(message: string, statusCode: number) {
    super(message);
    this.name = "AddOnError";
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

const isValidPrice = (value: unknown): boolean => {
  if (
    (typeof value !== "number" && typeof value !== "string") ||
    String(value).trim() === ""
  ) {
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

const parseAddOnInput = (
  input: unknown
):
  | { success: true; data: AddOnInput }
  | { success: false; message: string } => {
  if (!isRecord(input)) {
    return { success: false, message: "Invalid add-on request." };
  }

  if (typeof input.name !== "string" || !input.name.trim()) {
    return { success: false, message: "Add-on name is required." };
  }

  const name = input.name.trim();

  if (name.length > 100) {
    return { success: false, message: "Add-on name cannot exceed 100 characters." };
  }

  if (!isValidPrice(input.price)) {
    return {
      success: false,
      message: "Enter a valid add-on price with up to two decimal places.",
    };
  }

  const sortOrder = input.sortOrder === undefined ? 0 : Number(input.sortOrder);

  if (
    !Number.isInteger(sortOrder) ||
    sortOrder < 0 ||
    sortOrder > 65535
  ) {
    return {
      success: false,
      message: "Display order must be a whole number between 0 and 65535.",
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

const parseAddOnRecipe = (
  input: unknown
):
  | { success: true; data: AddOnRecipeInput[] }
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
      message: "An add-on recipe cannot contain more than 50 ingredients.",
    };
  }

  const recipe: AddOnRecipeInput[] = [];

  for (const line of input.recipe) {
    if (!isRecord(line) || !isValidDatabaseId(line.inventoryItemId)) {
      return {
        success: false,
        message: "Select a valid inventory ingredient for every recipe line.",
      };
    }

    const quantity =
      typeof line.quantity === "number" || typeof line.quantity === "string"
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
      message: "Each ingredient can only appear once in an add-on recipe.",
    };
  }

  return { success: true, data: recipe };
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
      message: "Please log in to manage add-ons.",
    });
    return null;
  }

  if (user.role !== "owner" && user.role !== "admin") {
    response.status(403).json({
      success: false,
      message: "Only an owner or admin can manage add-ons.",
    });
    return null;
  }

  return user;
};

const formatAddOn = (addOn: AddOnRow) => ({
  ...addOn,
  id: String(addOn.id),
  price: Number(addOn.price),
  isActive: Boolean(addOn.isActive),
  sortOrder: Number(addOn.sortOrder),
  ingredients: (addOn.ingredients || []).map((ingredient) => ({
    ...ingredient,
    id: String(ingredient.id),
    inventoryItemId: String(ingredient.inventoryItemId),
    quantity: Number(ingredient.quantity),
    isActive: Boolean(ingredient.isActive),
    currentStock: Number(ingredient.currentStock),
  })),
});

const getAddOnIngredients = async (
  addOnIds: string[]
): Promise<Map<string, AddOnIngredientRow[]>> => {
  if (addOnIds.length === 0) return new Map();

  const placeholders = addOnIds.map(() => "?").join(", ");
  const ingredients = await databaseQuery<
    (AddOnIngredientRow & { addOnId: string })[]
  >(
    `SELECT
      CAST(ai.add_on_id AS CHAR) AS addOnId,
      CAST(ai.id AS CHAR) AS id,
      CAST(ai.inventory_item_id AS CHAR) AS inventoryItemId,
      ii.name AS ingredientName,
      ii.unit,
      ai.quantity_required AS quantity,
      CAST(ii.is_active AS UNSIGNED) AS isActive,
      ii.current_stock AS currentStock
    FROM add_on_ingredients ai
    INNER JOIN inventory_items ii
      ON ii.id = ai.inventory_item_id
    WHERE ai.add_on_id IN (${placeholders})
    ORDER BY ii.name ASC, ai.id ASC`,
    addOnIds
  );

  const ingredientMap = new Map<string, AddOnIngredientRow[]>();

  for (const ingredient of ingredients) {
    const current = ingredientMap.get(ingredient.addOnId) || [];
    current.push({
      id: ingredient.id,
      inventoryItemId: ingredient.inventoryItemId,
      ingredientName: ingredient.ingredientName,
      unit: ingredient.unit,
      quantity: ingredient.quantity,
      isActive: ingredient.isActive,
      currentStock: ingredient.currentStock,
    });
    ingredientMap.set(ingredient.addOnId, current);
  }

  return ingredientMap;
};

const getAddOnById = async (id: string): Promise<AddOnRow | null> => {
  const addOns = await databaseQuery<AddOnRow[]>(
    `SELECT
      CAST(id AS CHAR) AS id,
      name,
      price,
      CAST(is_active AS UNSIGNED) AS isActive,
      CAST(sort_order AS UNSIGNED) AS sortOrder,
      created_at AS createdAt,
      updated_at AS updatedAt
    FROM add_ons
    WHERE id = ?
    LIMIT 1`,
    [id]
  );

  const addOn = addOns[0];
  if (!addOn) return null;

  const ingredientMap = await getAddOnIngredients([id]);
  return {
    ...addOn,
    ingredients: ingredientMap.get(id) || [],
  };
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
      message: "An add-on with this name already exists.",
    });
    return;
  }

  if (isRecord(error) && error.code === "ER_NO_REFERENCED_ROW_2") {
    response.status(400).json({
      success: false,
      message: "The selected inventory ingredient does not exist.",
    });
    return;
  }

  response.status(500).json({
    success: false,
    message,
  });
};

router.get("/available", async (request, response) => {
  try {
    const user = await getSessionUser(request);

    if (!user) {
      response.status(401).json({
        success: false,
        message: "Please log in to view available add-ons.",
      });
      return;
    }

    const addOns = await databaseQuery<
      {
        id: string;
        name: string;
        price: string | number;
        isActive: boolean | number;
        sortOrder: number | string;
      }[]
    >(
      `SELECT
        CAST(id AS CHAR) AS id,
        name,
        price,
        CAST(is_active AS UNSIGNED) AS isActive,
        CAST(sort_order AS UNSIGNED) AS sortOrder
      FROM add_ons
      WHERE is_active = TRUE
      ORDER BY sort_order ASC, name ASC, id ASC`
    );

    response.status(200).json({
      success: true,
      addOns: addOns.map((addOn) => ({
        id: String(addOn.id),
        name: addOn.name,
        price: Number(addOn.price),
        isActive: Boolean(addOn.isActive),
        sortOrder: Number(addOn.sortOrder),
      })),
    });
  } catch (error) {
    sendDatabaseError(response, error, "Failed to retrieve available add-ons.");
  }
});

router.get("/", async (request, response) => {
  try {
    const manager = await requireManager(request, response);
    if (!manager) return;

    const addOns = await databaseQuery<AddOnRow[]>(
      `SELECT
        CAST(id AS CHAR) AS id,
        name,
        price,
        CAST(is_active AS UNSIGNED) AS isActive,
        CAST(sort_order AS UNSIGNED) AS sortOrder,
        created_at AS createdAt,
        updated_at AS updatedAt
      FROM add_ons
      ORDER BY sort_order ASC, name ASC, id ASC`
    );

    const ingredientMap = await getAddOnIngredients(
      addOns.map((addOn) => String(addOn.id))
    );

    response.status(200).json({
      success: true,
      addOns: addOns.map((addOn) =>
        formatAddOn({
          ...addOn,
          ingredients: ingredientMap.get(String(addOn.id)) || [],
        })
      ),
    });
  } catch (error) {
    sendDatabaseError(response, error, "Failed to retrieve add-ons.");
  }
});

router.delete("/:id", async (request, response) => {
  const manager = await requireManager(request, response);
  if (!manager) return;

  const id = request.params.id;
  if (!isValidDatabaseId(id)) {
    response.status(400).json({
      success: false,
      message: "Invalid add-on ID.",
    });
    return;
  }

  const connection = await databasePool.getConnection();

  try {
    await connection.beginTransaction();

    const existingAddOns = await connection.query(
      `SELECT
        CAST(id AS CHAR) AS id,
        name
      FROM add_ons
      WHERE id = ?
      LIMIT 1
      FOR UPDATE`,
      [id]
    ) as { id: string; name: string }[];

    const existingAddOn = existingAddOns[0];

    if (!existingAddOn) {
      throw new AddOnError("Add-on not found.", 404);
    }

    await connection.query(
      `DELETE FROM add_on_ingredients
      WHERE add_on_id = ?`,
      [id]
    );

    await connection.query(
      `DELETE FROM add_ons
      WHERE id = ?`,
      [id]
    );

    await connection.commit();

    response.status(200).json({
      success: true,
      message: `${existingAddOn.name} was permanently deleted.`,
      deletedAddOnId: id,
    });
  } catch (error) {
    try {
      await connection.rollback();
    } catch (rollbackError) {
      console.error("Add-on deletion rollback failed:", rollbackError);
    }

    if (error instanceof AddOnError) {
      response.status(error.statusCode).json({
        success: false,
        message: error.message,
      });
      return;
    }

    sendDatabaseError(response, error, "Failed to delete add-on.");
  } finally {
    connection.release();
  }
});

router.post("/", async (request, response) => {
  try {
    const manager = await requireManager(request, response);
    if (!manager) return;

    const validation = parseAddOnInput(request.body);
    if (!validation.success) {
      response.status(400).json({
        success: false,
        message: validation.message,
      });
      return;
    }

    const data = validation.data;
    const result = await databaseQuery<InsertResult>(
      `INSERT INTO add_ons (
        name,
        price,
        is_active,
        sort_order
      ) VALUES (?, ?, TRUE, ?)`,
      [data.name, data.price, data.sortOrder]
    );

    const addOn = await getAddOnById(String(result.insertId));

    response.status(201).json({
      success: true,
      message: "Add-on created successfully.",
      addOn: addOn ? formatAddOn(addOn) : null,
    });
  } catch (error) {
    sendDatabaseError(response, error, "Failed to create add-on.");
  }
});

router.put("/:id", async (request, response) => {
  try {
    const manager = await requireManager(request, response);
    if (!manager) return;

    const id = request.params.id;
    if (!isValidDatabaseId(id)) {
      response.status(400).json({
        success: false,
        message: "Invalid add-on ID.",
      });
      return;
    }

    const validation = parseAddOnInput(request.body);
    if (!validation.success) {
      response.status(400).json({
        success: false,
        message: validation.message,
      });
      return;
    }

    const existingAddOn = await getAddOnById(id);
    if (!existingAddOn) {
      response.status(404).json({
        success: false,
        message: "Add-on not found.",
      });
      return;
    }

    const data = validation.data;
    await databaseQuery(
      `UPDATE add_ons
      SET
        name = ?,
        price = ?,
        sort_order = ?
      WHERE id = ?`,
      [data.name, data.price, data.sortOrder, id]
    );

    const updatedAddOn = await getAddOnById(id);

    response.status(200).json({
      success: true,
      message: "Add-on updated successfully.",
      addOn: updatedAddOn ? formatAddOn(updatedAddOn) : null,
    });
  } catch (error) {
    sendDatabaseError(response, error, "Failed to update add-on.");
  }
});

router.patch("/:id/availability", async (request, response) => {
  try {
    const manager = await requireManager(request, response);
    if (!manager) return;

    const id = request.params.id;
    if (!isValidDatabaseId(id)) {
      response.status(400).json({
        success: false,
        message: "Invalid add-on ID.",
      });
      return;
    }

    if (!isRecord(request.body) || typeof request.body.active !== "boolean") {
      response.status(400).json({
        success: false,
        message: "A boolean active value is required.",
      });
      return;
    }

    const existingAddOn = await getAddOnById(id);
    if (!existingAddOn) {
      response.status(404).json({
        success: false,
        message: "Add-on not found.",
      });
      return;
    }

    await databaseQuery(
      `UPDATE add_ons
      SET is_active = ?
      WHERE id = ?`,
      [request.body.active, id]
    );

    const updatedAddOn = await getAddOnById(id);

    response.status(200).json({
      success: true,
      message: request.body.active
        ? "Add-on activated successfully."
        : "Add-on deactivated successfully.",
      addOn: updatedAddOn ? formatAddOn(updatedAddOn) : null,
    });
  } catch (error) {
    sendDatabaseError(response, error, "Failed to update add-on availability.");
  }
});

router.put("/:id/recipe", async (request, response) => {
  const manager = await requireManager(request, response);
  if (!manager) return;

  const id = request.params.id;
  if (!isValidDatabaseId(id)) {
    response.status(400).json({
      success: false,
      message: "Invalid add-on ID.",
    });
    return;
  }

  const validation = parseAddOnRecipe(request.body);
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

    const addOns = await connection.query(
      `SELECT CAST(id AS CHAR) AS id
      FROM add_ons
      WHERE id = ?
      LIMIT 1
      FOR UPDATE`,
      [id]
    ) as { id: string }[];

    if (!addOns[0]) {
      throw new AddOnError("Add-on not found.", 404);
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
        throw new AddOnError(
          "One or more selected ingredients do not exist or are inactive. Refresh inventory and try again.",
          409
        );
      }
    }

    await connection.query(
      `DELETE FROM add_on_ingredients
      WHERE add_on_id = ?`,
      [id]
    );

    for (const line of recipe) {
      await connection.query(
        `INSERT INTO add_on_ingredients (
          add_on_id,
          inventory_item_id,
          quantity_required
        ) VALUES (?, ?, ?)`,
        [id, line.inventoryItemId, line.quantity.toFixed(3)]
      );
    }

    await connection.commit();

    response.status(200).json({
      success: true,
      message: recipe.length > 0
        ? "Add-on ingredient recipe saved successfully."
        : "Add-on recipe cleared. This add-on will not deduct inventory.",
    });
  } catch (error) {
    try {
      await connection.rollback();
    } catch (rollbackError) {
      console.error("Add-on recipe rollback failed:", rollbackError);
    }

    if (error instanceof AddOnError) {
      response.status(error.statusCode).json({
        success: false,
        message: error.message,
      });
      return;
    }

    sendDatabaseError(response, error, "Failed to save add-on ingredient recipe.");
  } finally {
    connection.release();
  }
});

export default router;
