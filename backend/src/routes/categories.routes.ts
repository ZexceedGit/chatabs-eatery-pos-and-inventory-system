
import { Router, type Response } from "express";
import { databaseQuery } from "../database/query";

const router = Router();

type CategoryType = "inventory" | "menu";

interface CategoryRow {
  id: bigint | number | string;
  name: string;
  categoryType: CategoryType;
  description: string | null;
  createdAt: Date | string;
  updatedAt: Date | string;
}

interface CategoryResponse extends Omit<CategoryRow, "id"> {
  id: string;
}

interface InsertResult {
  insertId: bigint | number | string;
}

interface ModifyResult {
  affectedRows: number;
}

interface CategoryInput {
  name: string;
  categoryType: CategoryType;
  description: string | null;
}

type CategoryValidation =
  | { success: true; data: CategoryInput }
  | { success: false; message: string };

const serializeCategory = (
  category: CategoryRow
): CategoryResponse => ({
  ...category,
  id: String(category.id),
});

const parseCategoryInput = (input: unknown): CategoryValidation => {
  if (
    typeof input !== "object" ||
    input === null ||
    Array.isArray(input)
  ) {
    return {
      success: false,
      message: "Invalid request body.",
    };
  }

  const body = input as Record<string, unknown>;

  if (typeof body.name !== "string" || !body.name.trim()) {
    return {
      success: false,
      message: "Category name is required.",
    };
  }

  const name = body.name.trim();

  if (name.length > 100) {
    return {
      success: false,
      message: "Category name cannot exceed 100 characters.",
    };
  }

  if (
    body.categoryType !== "inventory" &&
    body.categoryType !== "menu"
  ) {
    return {
      success: false,
      message: "Category type must be inventory or menu.",
    };
  }

  let description: string | null = null;

  if (
    body.description !== undefined &&
    body.description !== null &&
    body.description !== ""
  ) {
    if (typeof body.description !== "string") {
      return {
        success: false,
        message: "Description must be text.",
      };
    }

    description = body.description.trim();

    if (description.length > 255) {
      return {
        success: false,
        message: "Description cannot exceed 255 characters.",
      };
    }

    if (!description) {
      description = null;
    }
  }

  return {
    success: true,
    data: {
      name,
      categoryType: body.categoryType,
      description,
    },
  };
};

const parseCategoryId = (value: string): string | null => {
  if (!/^[1-9]\d*$/.test(value)) {
    return null;
  }

  const id = BigInt(value);
  const maximumId = 18446744073709551615n;

  if (id > maximumId) {
    return null;
  }

  return id.toString();
};

const isDuplicateEntry = (error: unknown): boolean => {
  if (
    typeof error !== "object" ||
    error === null ||
    !("code" in error)
  ) {
    return false;
  }

  return error.code === "ER_DUP_ENTRY";
};

const sendDatabaseError = (
  response: Response,
  error: unknown,
  message: string
) => {
  console.error(message, error);

  if (isDuplicateEntry(error)) {
    return response.status(409).json({
      success: false,
      message: "A category with this name and type already exists.",
    });
  }

  return response.status(500).json({
    success: false,
    message,
  });
};

router.get("/", async (_request, response) => {
  try {
    const categories = await databaseQuery<CategoryRow[]>(
      `SELECT
        id,
        name,
        category_type AS categoryType,
        description,
        created_at AS createdAt,
        updated_at AS updatedAt
      FROM categories
      ORDER BY name ASC, id ASC`
    );

    response.status(200).json({
      success: true,
      categories: categories.map(serializeCategory),
    });
  } catch (error) {
    sendDatabaseError(
      response,
      error,
      "Failed to retrieve categories."
    );
  }
});

router.get("/:id", async (request, response) => {
  const id = parseCategoryId(request.params.id);

  if (id === null) {
    response.status(400).json({
      success: false,
      message: "Invalid category ID.",
    });
    return;
  }

  try {
    const categories = await databaseQuery<CategoryRow[]>(
      `SELECT
        id,
        name,
        category_type AS categoryType,
        description,
        created_at AS createdAt,
        updated_at AS updatedAt
      FROM categories
      WHERE id = ?`,
      [id]
    );

    if (!categories[0]) {
      response.status(404).json({
        success: false,
        message: "Category not found.",
      });
      return;
    }

    response.status(200).json({
      success: true,
      category: serializeCategory(categories[0]),
    });
  } catch (error) {
    sendDatabaseError(
      response,
      error,
      "Failed to retrieve category."
    );
  }
});

router.post("/", async (request, response) => {
  const validation = parseCategoryInput(request.body);

  if (!validation.success) {
    response.status(400).json({
      success: false,
      message: validation.message,
    });
    return;
  }

  const { name, categoryType, description } = validation.data;

  try {
    const result = await databaseQuery<InsertResult>(
      `INSERT INTO categories (
        name,
        category_type,
        description
      ) VALUES (?, ?, ?)`,
      [name, categoryType, description]
    );

    response.status(201).json({
      success: true,
      message: "Category created successfully.",
      category: {
        id: String(result.insertId),
        name,
        categoryType,
        description,
      },
    });
  } catch (error) {
    sendDatabaseError(
      response,
      error,
      "Failed to create category."
    );
  }
});

router.put("/:id", async (request, response) => {
  const id = parseCategoryId(request.params.id);

  if (id === null) {
    response.status(400).json({
      success: false,
      message: "Invalid category ID.",
    });
    return;
  }

  const validation = parseCategoryInput(request.body);

  if (!validation.success) {
    response.status(400).json({
      success: false,
      message: validation.message,
    });
    return;
  }

  const { name, categoryType, description } = validation.data;

  try {
    await databaseQuery(
      `UPDATE categories
      SET
        name = ?,
        category_type = ?,
        description = ?
      WHERE id = ?`,
      [name, categoryType, description, id]
    );

    const categories = await databaseQuery<CategoryRow[]>(
      `SELECT
        id,
        name,
        category_type AS categoryType,
        description,
        created_at AS createdAt,
        updated_at AS updatedAt
      FROM categories
      WHERE id = ?`,
      [id]
    );

    if (!categories[0]) {
      response.status(404).json({
        success: false,
        message: "Category not found.",
      });
      return;
    }

    response.status(200).json({
      success: true,
      message: "Category updated successfully.",
      category: serializeCategory(categories[0]),
    });
  } catch (error) {
    sendDatabaseError(
      response,
      error,
      "Failed to update category."
    );
  }
});

router.delete("/:id", async (request, response) => {
  const id = parseCategoryId(request.params.id);

  if (id === null) {
    response.status(400).json({
      success: false,
      message: "Invalid category ID.",
    });
    return;
  }

  try {
    const result = await databaseQuery<ModifyResult>(
      "DELETE FROM categories WHERE id = ?",
      [id]
    );

    if (result.affectedRows === 0) {
      response.status(404).json({
        success: false,
        message: "Category not found.",
      });
      return;
    }

    response.status(200).json({
      success: true,
      message: "Category deleted successfully.",
    });
  } catch (error) {
    sendDatabaseError(
      response,
      error,
      "Failed to delete category."
    );
  }
});

export default router;
