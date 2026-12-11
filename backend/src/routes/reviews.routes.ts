import { Router, type Request, type Response } from "express";
import jwt from "jsonwebtoken";
import { databaseQuery } from "../database/query";

const router = Router();
const SESSION_COOKIE = "chatabs_session";

type ReviewStatus = "pending" | "published" | "hidden";
type UserRole = "owner" | "admin" | "cashier";

interface DatabaseUserRow {
  id: string;
  role: UserRole;
}

interface ReviewRow {
  id: string;
  customer: string;
  rating: number | string;
  message: string;
  improvements: string | null;
  diningMethod: "dine_in" | "takeout" | "delivery" | null;
  submittedAt: string;
  status: ReviewStatus;
  moderatedBy?: string | null;
  moderatedAt?: Date | string | null;
}

interface InsertResult {
  insertId: bigint | number | string;
}

interface ModifyResult {
  affectedRows: number;
}

class ReviewError extends Error {
  statusCode: number;

  constructor(message: string, statusCode: number) {
    super(message);
    this.name = "ReviewError";
    this.statusCode = statusCode;
  }
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isValidDatabaseId = (value: unknown): value is string => {
  if (typeof value !== "string" || !/^[1-9]\d*$/.test(value)) return false;

  try {
    return BigInt(value) <= 18446744073709551615n;
  } catch {
    return false;
  }
};

const getSessionUser = async (request: Request): Promise<DatabaseUserRow | null> => {
  const token = request.cookies?.[SESSION_COOKIE];
  const secret = process.env.JWT_SECRET;

  if (typeof token !== "string" || !secret || secret.length < 32) {
    return null;
  }

  try {
    const decoded = jwt.verify(token, secret);

    if (typeof decoded === "string" || typeof decoded.sub !== "string") {
      return null;
    }

    const users = await databaseQuery<DatabaseUserRow[]>(
      `SELECT CAST(id AS CHAR) AS id, role
      FROM users
      WHERE id = ? AND is_active = TRUE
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
      message: "Please log in to manage customer reviews.",
    });
    return null;
  }

  if (user.role !== "owner" && user.role !== "admin") {
    response.status(403).json({
      success: false,
      message: "Only an owner or admin can manage customer reviews.",
    });
    return null;
  }

  return user;
};

const getReviewById = async (id: string): Promise<ReviewRow | null> => {
  const reviews = await databaseQuery<ReviewRow[]>(
    `SELECT
      CAST(id AS CHAR) AS id,
      customer_name AS customer,
      rating,
      message,
      improvements,
      dining_method AS diningMethod,
      DATE_FORMAT(submitted_at, '%Y-%m-%d') AS submittedAt,
      status,
      CAST(moderated_by AS CHAR) AS moderatedBy,
      moderated_at AS moderatedAt
    FROM reviews
    WHERE id = ?
    LIMIT 1`,
    [id]
  );

  return reviews[0] || null;
};

const isDuplicateEntry = (error: unknown): boolean =>
  isRecord(error) && error.code === "ER_DUP_ENTRY";

const sendDatabaseError = (
  response: Response,
  error: unknown,
  message: string
): void => {
  console.error(message, error);
  response.status(500).json({ success: false, message });
};

const allowedImprovements = [
  "Food quality",
  "Slow service",
  "Cleanliness",
  "Order accuracy",
  "Portion size",
  "Other",
] as const;

type DiningMethod = "dine_in" | "takeout" | "delivery";

const parsePublicReview = (
  input: unknown
):
  | {
      success: true;
      data: {
        customer: string;
        rating: number;
        message: string;
        improvements: string[];
        diningMethod: DiningMethod | null;
      };
    }
  | { success: false; message: string } => {
  if (!isRecord(input)) {
    return { success: false, message: "Invalid review submission." };
  }

  const rawCustomer = input.customerName ?? input.customer;
  if (rawCustomer !== undefined && rawCustomer !== null && typeof rawCustomer !== "string") {
    return { success: false, message: "Name must be text." };
  }

  const customer = typeof rawCustomer === "string" && rawCustomer.trim()
    ? rawCustomer.trim()
    : "Anonymous";

  if (customer.length > 120) {
    return { success: false, message: "Name cannot exceed 120 characters." };
  }

  const rating = Number(input.rating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return { success: false, message: "Please select a rating from 1 to 5." };
  }

  const rawMessage = input.message ?? input.comments ?? "";
  if (typeof rawMessage !== "string") {
    return { success: false, message: "Review comments must be text." };
  }

  const message = rawMessage.trim();
  if (message.length > 5000) {
    return { success: false, message: "Review cannot exceed 5,000 characters." };
  }

  let improvements: string[] = [];
  if (input.improvements !== undefined && input.improvements !== null) {
    if (!Array.isArray(input.improvements) || input.improvements.length > allowedImprovements.length) {
      return { success: false, message: "Invalid improvement selections." };
    }

    if (!input.improvements.every((value) => typeof value === "string" && (allowedImprovements as readonly string[]).includes(value))) {
      return { success: false, message: "One or more improvement selections are invalid." };
    }

    improvements = [...new Set(input.improvements as string[])];
  }

  const rawDiningMethod = input.diningMethod ?? input.dining ?? null;
  let diningMethod: DiningMethod | null = null;

  if (rawDiningMethod !== null && rawDiningMethod !== "") {
    if (rawDiningMethod !== "dine_in" && rawDiningMethod !== "takeout" && rawDiningMethod !== "delivery") {
      return { success: false, message: "Select a valid dining method." };
    }

    diningMethod = rawDiningMethod;
  }

  return {
    success: true,
    data: { customer, rating, message, improvements, diningMethod },
  };
};

router.get("/public", async (_request, response) => {
  try {
    const reviews = await databaseQuery<ReviewRow[]>(
      `SELECT
        CAST(id AS CHAR) AS id,
        customer_name AS customer,
        rating,
        message,
        improvements,
        dining_method AS diningMethod,
        DATE_FORMAT(submitted_at, '%Y-%m-%d') AS submittedAt,
        status
      FROM reviews
      WHERE status = 'published'
      ORDER BY submitted_at DESC, id DESC`
    );

    response.status(200).json({ success: true, reviews });
  } catch (error) {
    sendDatabaseError(response, error, "Failed to retrieve published reviews.");
  }
});

router.post("/", async (request, response) => {
  const validation = parsePublicReview(request.body);

  if (!validation.success) {
    response.status(400).json({ success: false, message: validation.message });
    return;
  }

  try {
    const { customer, rating, message, improvements, diningMethod } = validation.data;
    const result = await databaseQuery<InsertResult>(
      `INSERT INTO reviews (
        customer_name,
        rating,
        message,
        improvements,
        dining_method,
        status
      ) VALUES (?, ?, ?, ?, ?, 'pending')`,
      [
        customer,
        rating,
        message,
        improvements.length > 0 ? JSON.stringify(improvements) : null,
        diningMethod,
      ]
    );

    response.status(201).json({
      success: true,
      message: "Thank you. Your review has been submitted for approval.",
      review: await getReviewById(String(result.insertId)),
    });
  } catch (error) {
    sendDatabaseError(response, error, "Failed to submit your review.");
  }
});

router.get("/", async (request, response) => {
  try {
    const manager = await requireManager(request, response);
    if (!manager) return;

    const reviews = await databaseQuery<ReviewRow[]>(
      `SELECT
        CAST(id AS CHAR) AS id,
        customer_name AS customer,
        rating,
        message,
        improvements,
        dining_method AS diningMethod,
        DATE_FORMAT(submitted_at, '%Y-%m-%d') AS submittedAt,
        status,
        CAST(moderated_by AS CHAR) AS moderatedBy,
        moderated_at AS moderatedAt
      FROM reviews
      ORDER BY submitted_at DESC, id DESC`
    );

    response.status(200).json({ success: true, reviews });
  } catch (error) {
    sendDatabaseError(response, error, "Failed to retrieve customer reviews.");
  }
});

router.patch("/:id/status", async (request, response) => {
  try {
    const manager = await requireManager(request, response);
    if (!manager) return;

    const id = request.params.id;
    if (!isValidDatabaseId(id)) {
      response.status(400).json({ success: false, message: "Invalid review ID." });
      return;
    }

    if (!isRecord(request.body)) {
      response.status(400).json({ success: false, message: "Invalid review status request." });
      return;
    }

    const status = request.body.status;
    if (status !== "pending" && status !== "published" && status !== "hidden") {
      response.status(400).json({ success: false, message: "Select a valid review status." });
      return;
    }

    const result = await databaseQuery<ModifyResult>(
      `UPDATE reviews
      SET status = ?, moderated_by = ?, moderated_at = CURRENT_TIMESTAMP
      WHERE id = ?`,
      [status as ReviewStatus, manager.id, id]
    );

    if (result.affectedRows === 0) {
      const existing = await getReviewById(id);
      if (!existing) {
        response.status(404).json({ success: false, message: "Review not found." });
        return;
      }
    }

    response.status(200).json({
      success: true,
      message: `Review ${status === "published" ? "published" : status === "hidden" ? "hidden" : "returned to pending"} successfully.`,
      review: await getReviewById(id),
    });
  } catch (error) {
    sendDatabaseError(response, error, "Failed to update review status.");
  }
});

router.delete("/:id", async (request, response) => {
  try {
    const manager = await requireManager(request, response);
    if (!manager) return;

    const id = request.params.id;
    if (!isValidDatabaseId(id)) {
      response.status(400).json({ success: false, message: "Invalid review ID." });
      return;
    }

    const result = await databaseQuery<ModifyResult>(
      `DELETE FROM reviews WHERE id = ?`,
      [id]
    );

    if (result.affectedRows === 0) {
      response.status(404).json({ success: false, message: "Review not found." });
      return;
    }

    response.status(200).json({ success: true, message: "Review deleted successfully." });
  } catch (error) {
    if (isDuplicateEntry(error)) {
      response.status(409).json({ success: false, message: "This review already exists." });
      return;
    }
    sendDatabaseError(response, error, "Failed to delete review.");
  }
});

export default router;
