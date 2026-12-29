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
const uploadDirectory = path.resolve(process.cwd(), "uploads", "articles");

type ArticleStatus = "draft" | "published";

type DatabaseUserRow = {
  id: string;
  role: "owner" | "admin" | "cashier";
};

interface ArticleRow {
  id: string;
  title: string;
  slug: string;
  category: string | null;
  excerpt: string | null;
  content: string;
  coverImagePath: string | null;
  status: ArticleStatus;
  publishedAt: Date | string | null;
  createdBy: string | null;
  updatedBy: string | null;
  createdAt: Date | string;
  updatedAt: Date | string;
}

interface InsertResult {
  insertId: bigint | number | string;
}

interface ModifyResult {
  affectedRows: number;
}

interface ArticleInput {
  title: string;
  category: string;
  excerpt: string;
  content: string;
  status: ArticleStatus;
  removeImage: boolean;
}

class ArticleError extends Error {
  statusCode: number;

  constructor(message: string, statusCode: number) {
    super(message);
    this.name = "ArticleError";
    this.statusCode = statusCode;
  }
}

const isRecord = (value: unknown): value is Record<string, unknown> => {
  return typeof value === "object" && value !== null && !Array.isArray(value);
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

const parseArticleInput = (
  input: unknown
): { success: true; data: ArticleInput } | { success: false; message: string } => {
  if (!isRecord(input)) {
    return { success: false, message: "Invalid article request." };
  }

  if (typeof input.title !== "string" || !input.title.trim()) {
    return { success: false, message: "Article title is required." };
  }

  const title = input.title.trim();

  if (title.length > 200) {
    return { success: false, message: "Article title cannot exceed 200 characters." };
  }

  const category = typeof input.category === "string" ? input.category.trim() : "";

  if (category.length > 100) {
    return { success: false, message: "Article category cannot exceed 100 characters." };
  }

  const excerpt = typeof input.excerpt === "string" ? input.excerpt.trim() : "";

  if (excerpt.length > 500) {
    return { success: false, message: "Article description cannot exceed 500 characters." };
  }

  if (typeof input.content !== "string" || !input.content.trim()) {
    return { success: false, message: "Article content is required." };
  }

  const content = input.content.trim();

  if (content.length > 1000000) {
    return { success: false, message: "Article content is too long." };
  }

  const rawStatus = input.status;
  let status: ArticleStatus = "draft";

  if (rawStatus === "published" || rawStatus === "Published") {
    status = "published";
  } else if (
    rawStatus !== undefined &&
    rawStatus !== "draft" &&
    rawStatus !== "Draft"
  ) {
    return { success: false, message: "Select a valid article status." };
  }

  const rawRemoveImage = input.removeImage;

  const removeImage =
    rawRemoveImage === true ||
    rawRemoveImage === "true" ||
    rawRemoveImage === "1";

  if (
    rawRemoveImage !== undefined &&
    rawRemoveImage !== null &&
    rawRemoveImage !== "" &&
    rawRemoveImage !== true &&
    rawRemoveImage !== false &&
    rawRemoveImage !== "true" &&
    rawRemoveImage !== "false" &&
    rawRemoveImage !== "1" &&
    rawRemoveImage !== "0"
  ) {
    return { success: false, message: "Invalid cover image removal value." };
  }

  return {
    success: true,
    data: {
      title,
      category,
      excerpt,
      content,
      status,
      removeImage,
    },
  };
};

const imageUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: IMAGE_MAX_SIZE,
    files: 1,
  },
  fileFilter: (_request, file, callback) => {
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.mimetype)) {
      callback(new Error("Only JPG, PNG, and WEBP cover images are allowed."));
      return;
    }

    callback(null, true);
  },
});

const handleImageUpload: RequestHandler = (request, response, next) => {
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
            ? "Cover image must not exceed 5 MB."
            : "Invalid cover image upload.",
      });
      return;
    }

    response.status(400).json({
      success: false,
      message:
        error instanceof Error
          ? error.message
          : "Cover image upload failed.",
    });
  });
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

const saveArticleImage = async (
  file: Express.Multer.File | undefined
): Promise<string | null> => {
  if (!file) return null;

  const extension = getImageExtension(file.buffer);

  if (!extension) {
    throw new ArticleError(
      "The uploaded file is not a valid JPG, PNG, or WEBP image.",
      400
    );
  }

  await mkdir(uploadDirectory, { recursive: true });

  const fileName = `${randomUUID()}.${extension}`;

  await writeFile(
    path.join(uploadDirectory, fileName),
    file.buffer,
    { flag: "wx" }
  );

  return `/uploads/articles/${fileName}`;
};

const removeArticleImage = async (
  imagePath: string | null
): Promise<void> => {
  if (!imagePath || !imagePath.startsWith("/uploads/articles/")) {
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

const getJwtSecret = (): string | null => {
  const secret = process.env.JWT_SECRET;
  return secret && secret.length >= 32 ? secret : null;
};

const getSessionUser = async (
  request: Request
): Promise<DatabaseUserRow | null> => {
  const token = request.cookies?.[SESSION_COOKIE];
  const secret = getJwtSecret();

  if (typeof token !== "string" || !secret) {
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
      message: "Please log in to manage articles.",
    });
    return null;
  }

  if (user.role !== "owner" && user.role !== "admin") {
    response.status(403).json({
      success: false,
      message: "Only an owner or admin can manage articles.",
    });
    return null;
  }

  return user;
};

const articleSelect = `
  SELECT
    CAST(id AS CHAR) AS id,
    title,
    slug,
    category,
    excerpt,
    content,
    cover_image_path AS coverImagePath,
    status,
    published_at AS publishedAt,
    CAST(created_by AS CHAR) AS createdBy,
    CAST(updated_by AS CHAR) AS updatedBy,
    created_at AS createdAt,
    updated_at AS updatedAt
  FROM articles
`;

const getArticleById = async (
  id: string
): Promise<ArticleRow | null> => {
  const articles = await databaseQuery<ArticleRow[]>(
    `${articleSelect} WHERE id = ? LIMIT 1`,
    [id]
  );

  return articles[0] || null;
};

const formatArticle = (article: ArticleRow) => ({
  ...article,
  id: String(article.id),
  status: article.status,
});

const createSlugBase = (title: string): string => {
  const slug = title
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 200)
    .replace(/-+$/g, "");

  return slug || "article";
};

const generateUniqueSlug = async (
  connection: Awaited<ReturnType<typeof databasePool.getConnection>>,
  title: string,
  excludeId?: string
): Promise<string> => {
  const base = createSlugBase(title);
  let candidate = base;
  let suffix = 2;

  while (true) {
    const rows = await connection.query(
      excludeId
        ? "SELECT id FROM articles WHERE slug = ? AND id <> ? LIMIT 1"
        : "SELECT id FROM articles WHERE slug = ? LIMIT 1",
      excludeId ? [candidate, excludeId] : [candidate]
    ) as { id: string }[];

    if (rows.length === 0) return candidate;

    const suffixText = `-${suffix++}`;
    candidate = `${base.slice(0, 220 - suffixText.length)}${suffixText}`;
  }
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
      message:
        "An article with a conflicting URL slug already exists. Try saving again.",
    });
    return;
  }

  response.status(500).json({
    success: false,
    message,
  });
};

router.get("/public", async (_request, response) => {
  try {
    const articles = await databaseQuery<
      Omit<ArticleRow, "createdBy" | "updatedBy" | "createdAt" | "updatedAt">[]
    >(
      `SELECT
        CAST(id AS CHAR) AS id,
        title,
        slug,
        category,
        excerpt,
        content,
        cover_image_path AS coverImagePath,
        status,
        published_at AS publishedAt
      FROM articles
      WHERE status = 'published'
      ORDER BY COALESCE(published_at, created_at) DESC, id DESC`
    );

    response.status(200).json({
      success: true,
      articles: articles.map((article) => ({
        ...article,
        id: String(article.id),
      })),
    });
  } catch (error) {
    console.error("Failed to retrieve public articles:", error);

    response.status(500).json({
      success: false,
      message: "Failed to retrieve published articles.",
    });
  }
});

router.get("/", async (request, response) => {
  try {
    const manager = await requireManager(request, response);

    if (!manager) return;

    const articles = await databaseQuery<ArticleRow[]>(
      `${articleSelect} ORDER BY updated_at DESC, id DESC`
    );

    response.status(200).json({
      success: true,
      articles: articles.map(formatArticle),
    });
  } catch (error) {
    sendDatabaseError(response, error, "Failed to retrieve articles.");
  }
});

router.post("/", handleImageUpload, async (request, response) => {
  let savedImagePath: string | null = null;

  try {
    const manager = await requireManager(request, response);

    if (!manager) return;

    const validation = parseArticleInput(request.body);

    if (!validation.success) {
      response.status(400).json({
        success: false,
        message: validation.message,
      });
      return;
    }

    savedImagePath = await saveArticleImage(request.file);

    const data = validation.data;
    const connection = await databasePool.getConnection();

    let articleId = "";

    try {
      await connection.beginTransaction();

      const slug = await generateUniqueSlug(connection, data.title);

      const result = await connection.query(
        `INSERT INTO articles (
          title,
          slug,
          category,
          excerpt,
          content,
          cover_image_path,
          status,
          published_at,
          created_by,
          updated_by
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          data.title,
          slug,
          data.category || null,
          data.excerpt || null,
          data.content,
          savedImagePath,
          data.status,
          data.status === "published" ? new Date() : null,
          manager.id,
          manager.id,
        ]
      ) as unknown as InsertResult;

      articleId = String(result.insertId);

      await connection.commit();
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }

    const article = await getArticleById(articleId);

    response.status(201).json({
      success: true,
      message:
        data.status === "published"
          ? "Article published successfully."
          : "Article saved as draft successfully.",
      article: article ? formatArticle(article) : null,
    });
  } catch (error) {
    await removeArticleImage(savedImagePath);

    if (error instanceof ArticleError) {
      response.status(error.statusCode).json({
        success: false,
        message: error.message,
      });
      return;
    }

    sendDatabaseError(response, error, "Failed to create article.");
  }
});

router.put("/:id", handleImageUpload, async (request, response) => {
  let savedImagePath: string | null = null;
  let databaseCommitted = false;

  try {
    const manager = await requireManager(request, response);

    if (!manager) return;

    const id = request.params.id;

    if (!isValidDatabaseId(id)) {
      response.status(400).json({
        success: false,
        message: "Invalid article ID.",
      });
      return;
    }

    const existingArticle = await getArticleById(id);

    if (!existingArticle) {
      response.status(404).json({
        success: false,
        message: "Article not found.",
      });
      return;
    }

    const validation = parseArticleInput(request.body);

    if (!validation.success) {
      response.status(400).json({
        success: false,
        message: validation.message,
      });
      return;
    }

    const data = validation.data;

    savedImagePath = await saveArticleImage(request.file);

    let nextImagePath = existingArticle.coverImagePath;

    if (data.removeImage) {
      nextImagePath = null;
    }

    if (savedImagePath) {
      nextImagePath = savedImagePath;
    }

    const connection = await databasePool.getConnection();

    try {
      await connection.beginTransaction();

      const slug = await generateUniqueSlug(
        connection,
        data.title,
        id
      );

      await connection.query(
        `UPDATE articles
        SET
          title = ?,
          slug = ?,
          category = ?,
          excerpt = ?,
          content = ?,
          cover_image_path = ?,
          status = ?,
          published_at = CASE
            WHEN ? = 'published'
              THEN COALESCE(published_at, CURRENT_TIMESTAMP)
            ELSE NULL
          END,
          updated_by = ?
        WHERE id = ?`,
        [
          data.title,
          slug,
          data.category || null,
          data.excerpt || null,
          data.content,
          nextImagePath,
          data.status,
          data.status,
          manager.id,
          id,
        ]
      );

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
      existingArticle.coverImagePath &&
      existingArticle.coverImagePath !== nextImagePath
    ) {
      await removeArticleImage(existingArticle.coverImagePath);
    }

    const updatedArticle = await getArticleById(id);

    response.status(200).json({
      success: true,
      message:
        data.status === "published"
          ? "Article updated and published successfully."
          : "Article saved as draft successfully.",
      article: updatedArticle ? formatArticle(updatedArticle) : null,
    });
  } catch (error) {
    if (!databaseCommitted) {
      await removeArticleImage(savedImagePath);
    }

    if (error instanceof ArticleError) {
      response.status(error.statusCode).json({
        success: false,
        message: error.message,
      });
      return;
    }

    sendDatabaseError(response, error, "Failed to update article.");
  }
});

router.delete("/:id", async (request, response) => {
  try {
    const manager = await requireManager(request, response);

    if (!manager) return;

    const id = request.params.id;

    if (!isValidDatabaseId(id)) {
      response.status(400).json({
        success: false,
        message: "Invalid article ID.",
      });
      return;
    }

    const existingArticle = await getArticleById(id);

    if (!existingArticle) {
      response.status(404).json({
        success: false,
        message: "Article not found.",
      });
      return;
    }

    const result = await databaseQuery<ModifyResult>(
      "DELETE FROM articles WHERE id = ?",
      [id]
    );

    if (result.affectedRows === 0) {
      response.status(404).json({
        success: false,
        message: "Article not found.",
      });
      return;
    }

    await removeArticleImage(existingArticle.coverImagePath);

    response.status(200).json({
      success: true,
      message: "Article deleted successfully.",
    });
  } catch (error) {
    sendDatabaseError(response, error, "Failed to delete article.");
  }
});

export default router;