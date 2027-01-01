
import {
    Router,
    type Request,
    type Response,
    type RequestHandler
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
const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
const MAX_IMAGES = 10;
const uploadDirectory = path.resolve(process.cwd(), "uploads", "gallery");

interface SessionUser {
    id: string;
    role: "owner" | "admin" | "cashier";
}

interface GalleryImage {
    id: string;
    postId: string;
    imagePath: string;
    sortOrder: number;
}

interface GalleryPost {
    id: string;
    caption: string | null;
    authorName: string;
    createdAt: string;
    images: GalleryImage[];
}

interface GalleryPostRow {
    id: string;
    caption: string | null;
    authorName: string;
    createdAt: string;
}

interface GalleryImageRow {
    id: string;
    postId: string;
    imagePath: string;
    sortOrder: number | string;
}

interface InsertResult {
    insertId: bigint | number | string;
}

interface ModifyResult {
    affectedRows: number;
}

interface CountRow {
    total: number | string;
}

class GalleryError extends Error {
    statusCode: number;

    constructor(message: string, statusCode: number) {
        super(message);
        this.name = "GalleryError";
        this.statusCode = statusCode;
    }
}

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

        const users = await databaseQuery<SessionUser[]>(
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
): Promise<SessionUser | null> => {
    const user = await getSessionUser(request);

    if (!user) {
        response.status(401).json({
            success: false,
            message: "Please log in to manage the gallery."
        });

        return null;
    }

    if (user.role !== "owner" && user.role !== "admin") {
        response.status(403).json({
            success: false,
            message: "Only an owner or admin can manage the gallery."
        });

        return null;
    }

    return user;
};

const galleryUpload = multer({
    storage: multer.memoryStorage(),
    limits: {
        fileSize: MAX_IMAGE_SIZE,
        files: MAX_IMAGES
    },
    fileFilter: (_request, file, callback) => {
        if (
            ![
                "image/jpeg",
                "image/png",
                "image/webp"
            ].includes(file.mimetype)
        ) {
            callback(
                new Error("Only JPG, PNG, and WEBP images are allowed.")
            );

            return;
        }

        callback(null, true);
    }
});

const handleImageUpload: RequestHandler = (
    request,
    response,
    next
) => {
    galleryUpload.array("images", MAX_IMAGES)(
        request,
        response,
        (error) => {
            if (!error) {
                next();
                return;
            }

            if (error instanceof multer.MulterError) {
                response.status(400).json({
                    success: false,
                    message:
                        error.code === "LIMIT_FILE_SIZE"
                            ? "Each image must not exceed 5 MB."
                            : error.code === "LIMIT_FILE_COUNT"
                                ? `A post can contain up to ${MAX_IMAGES} images.`
                                : "Invalid gallery image upload."
                });

                return;
            }

            response.status(400).json({
                success: false,
                message:
                    error instanceof Error
                        ? error.message
                        : "Gallery image upload failed."
            });
        }
    );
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

const saveGalleryImages = async (
    files: Express.Multer.File[]
): Promise<string[]> => {
    const savedPaths: string[] = [];

    try {
        await mkdir(uploadDirectory, { recursive: true });

        for (const file of files) {
            const extension = getImageExtension(file.buffer);

            if (!extension) {
                throw new GalleryError(
                    "One of the uploaded files is not a valid JPG, PNG, or WEBP image.",
                    400
                );
            }

            const fileName = `${randomUUID()}.${extension}`;

            await writeFile(
                path.join(uploadDirectory, fileName),
                file.buffer,
                { flag: "wx" }
            );

            savedPaths.push(`/uploads/gallery/${fileName}`);
        }

        return savedPaths;
    } catch (error) {
        await removeGalleryImages(savedPaths);
        throw error;
    }
};

const removeGalleryImages = async (
    imagePaths: string[]
): Promise<void> => {
    await Promise.all(
        imagePaths.map(async (imagePath) => {
            if (!imagePath.startsWith("/uploads/gallery/")) {
                return;
            }

            const fileName = path.basename(imagePath);

            if (!fileName || fileName === "." || fileName === "..") {
                return;
            }

            await unlink(
                path.join(uploadDirectory, fileName)
            ).catch(() => undefined);
        })
    );
};

const parseCaption = (
    value: unknown
): { success: true; caption: string } | {
    success: false;
    message: string;
} => {
    if (value === undefined || value === null) {
        return {
            success: true,
            caption: ""
        };
    }

    if (typeof value !== "string") {
        return {
            success: false,
            message: "Invalid post caption."
        };
    }

    const caption = value.trim();

    if (caption.length > 500) {
        return {
            success: false,
            message: "Caption cannot exceed 500 characters."
        };
    }

    return {
        success: true,
        caption
    };
};

const getGalleryPosts = async (
    postId?: string
): Promise<GalleryPost[]> => {
    const rows = await databaseQuery<GalleryPostRow[]>(
        `SELECT
            CAST(gp.id AS CHAR) AS id,
            gp.caption,
            COALESCE(
                NULLIF(u.full_name, ''),
                NULLIF(u.username, ''),
                'Chatabs'
            ) AS authorName,
            DATE_FORMAT(
                gp.created_at,
                '%Y-%m-%d %H:%i:%s'
            ) AS createdAt
        FROM gallery_posts gp
        LEFT JOIN users u
            ON u.id = gp.created_by
        ${postId ? "WHERE gp.id = ?" : ""}
        ORDER BY gp.created_at DESC, gp.id DESC`,
        postId ? [postId] : []
    );

    if (rows.length === 0) {
        return [];
    }

    const postIds = rows.map((post) => post.id);
    const placeholders = postIds.map(() => "?").join(", ");

    const images = await databaseQuery<GalleryImageRow[]>(
        `SELECT
            CAST(id AS CHAR) AS id,
            CAST(post_id AS CHAR) AS postId,
            image_path AS imagePath,
            sort_order AS sortOrder
        FROM gallery_post_images
        WHERE post_id IN (${placeholders})
        ORDER BY sort_order ASC, id ASC`,
        postIds
    );

    const imageMap = new Map<string, GalleryImage[]>();

    for (const image of images) {
        const existing = imageMap.get(image.postId) || [];

        existing.push({
            ...image,
            sortOrder: Number(image.sortOrder)
        });

        imageMap.set(image.postId, existing);
    }

    return rows.map((post) => ({
        ...post,
        images: imageMap.get(post.id) || []
    }));
};

const getGalleryPostById = async (
    id: string
): Promise<GalleryPost | null> => {
    const posts = await getGalleryPosts(id);

    return posts[0] || null;
};

const sendDatabaseError = (
    response: Response,
    error: unknown,
    message: string
): void => {
    console.error(message, error);

    if (error instanceof GalleryError) {
        response.status(error.statusCode).json({
            success: false,
            message: error.message
        });

        return;
    }

    response.status(500).json({
        success: false,
        message
    });
};

router.get("/public", async (_request, response) => {
    try {
        const posts = await getGalleryPosts();

        response.status(200).json({
            success: true,
            posts
        });
    } catch (error) {
        sendDatabaseError(
            response,
            error,
            "Failed to retrieve public gallery posts."
        );
    }
});

router.get("/", async (request, response) => {
    try {
        const manager = await requireManager(request, response);

        if (!manager) return;

        const posts = await getGalleryPosts();

        response.status(200).json({
            success: true,
            posts
        });
    } catch (error) {
        sendDatabaseError(
            response,
            error,
            "Failed to retrieve gallery posts."
        );
    }
});

router.post(
    "/",
    handleImageUpload,
    async (request, response) => {
        let savedPaths: string[] = [];

        try {
            const manager = await requireManager(request, response);

            if (!manager) return;

            const validation = parseCaption(request.body?.caption);

            if (!validation.success) {
                response.status(400).json({
                    success: false,
                    message: validation.message
                });

                return;
            }

            const files = (request.files || []) as Express.Multer.File[];

            if (files.length === 0) {
                response.status(400).json({
                    success: false,
                    message: "Upload at least one image for your post."
                });

                return;
            }

            savedPaths = await saveGalleryImages(files);

            const connection = await databasePool.getConnection();
            let postId = "";

            try {
                await connection.beginTransaction();

                const result = await connection.query(
                    `INSERT INTO gallery_posts (
                        caption,
                        created_by,
                        updated_by
                    ) VALUES (?, ?, ?)`,
                    [
                        validation.caption || null,
                        manager.id,
                        manager.id
                    ]
                ) as unknown as InsertResult;

                postId = String(result.insertId);

                for (let index = 0; index < savedPaths.length; index++) {
                    await connection.query(
                        `INSERT INTO gallery_post_images (
                            post_id,
                            image_path,
                            sort_order
                        ) VALUES (?, ?, ?)`,
                        [
                            postId,
                            savedPaths[index],
                            index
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

            const post = await getGalleryPostById(postId);

            response.status(201).json({
                success: true,
                message: "Gallery post created successfully.",
                post
            });
        } catch (error) {
            await removeGalleryImages(savedPaths);

            sendDatabaseError(
                response,
                error,
                "Failed to create gallery post."
            );
        }
    }
);

router.put(
    "/:id",
    handleImageUpload,
    async (request, response) => {
        let savedPaths: string[] = [];

        try {
            const manager = await requireManager(request, response);

            if (!manager) return;

            const id = request.params.id;

            if (!isValidDatabaseId(id)) {
                response.status(400).json({
                    success: false,
                    message: "Invalid gallery post ID."
                });

                return;
            }

            const existingPost = await getGalleryPostById(id);

            if (!existingPost) {
                response.status(404).json({
                    success: false,
                    message: "Gallery post not found."
                });

                return;
            }

            const validation = parseCaption(request.body?.caption);

            if (!validation.success) {
                response.status(400).json({
                    success: false,
                    message: validation.message
                });

                return;
            }

            const files = (request.files || []) as Express.Multer.File[];

            if (existingPost.images.length + files.length > MAX_IMAGES) {
                response.status(400).json({
                    success: false,
                    message: `A post can contain up to ${MAX_IMAGES} images.`
                });

                return;
            }

            if (existingPost.images.length + files.length === 0) {
                response.status(400).json({
                    success: false,
                    message: "A post must contain at least one image."
                });

                return;
            }

            savedPaths = await saveGalleryImages(files);

            const connection = await databasePool.getConnection();

            try {
                await connection.beginTransaction();

                await connection.query(
                    `UPDATE gallery_posts
                    SET
                        caption = ?,
                        updated_by = ?
                    WHERE id = ?`,
                    [
                        validation.caption || null,
                        manager.id,
                        id
                    ]
                );

                for (let index = 0; index < savedPaths.length; index++) {
                    await connection.query(
                        `INSERT INTO gallery_post_images (
                            post_id,
                            image_path,
                            sort_order
                        ) VALUES (?, ?, ?)`,
                        [
                            id,
                            savedPaths[index],
                            existingPost.images.length + index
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

            const updatedPost = await getGalleryPostById(id);

            response.status(200).json({
                success: true,
                message: "Gallery post updated successfully.",
                post: updatedPost
            });
        } catch (error) {
            await removeGalleryImages(savedPaths);

            sendDatabaseError(
                response,
                error,
                "Failed to update gallery post."
            );
        }
    }
);

/* Delete one photo without deleting its other photos. */
router.delete(
    "/:postId/images/:imageId",
    async (request, response) => {
        let connection: Awaited<
            ReturnType<typeof databasePool.getConnection>
        > | null = null;

        let deletedImagePath: string | null = null;
        let parentPostDeleted = false;

        try {
            const manager = await requireManager(request, response);

            if (!manager) return;

            const { postId, imageId } = request.params;

            if (
                !isValidDatabaseId(postId) ||
                !isValidDatabaseId(imageId)
            ) {
                response.status(400).json({
                    success: false,
                    message: "Invalid gallery post or photo ID."
                });

                return;
            }

            connection = await databasePool.getConnection();

            await connection.beginTransaction();

            const postRows = await connection.query(
                `SELECT
                    CAST(id AS CHAR) AS id
                FROM gallery_posts
                WHERE id = ?
                LIMIT 1
                FOR UPDATE`,
                [postId]
            ) as { id: string }[];

            if (postRows.length === 0) {
                throw new GalleryError(
                    "Gallery post not found.",
                    404
                );
            }

            const imageRows = await connection.query(
                `SELECT
                    CAST(id AS CHAR) AS id,
                    CAST(post_id AS CHAR) AS postId,
                    image_path AS imagePath,
                    sort_order AS sortOrder
                FROM gallery_post_images
                WHERE id = ?
                    AND post_id = ?
                LIMIT 1
                FOR UPDATE`,
                [imageId, postId]
            ) as GalleryImageRow[];

            const image = imageRows[0];

            if (!image) {
                throw new GalleryError(
                    "Gallery photo not found.",
                    404
                );
            }

            deletedImagePath = image.imagePath;

            const countRows = await connection.query(
                `SELECT COUNT(*) AS total
                FROM gallery_post_images
                WHERE post_id = ?`,
                [postId]
            ) as CountRow[];

            const remainingBeforeDelete = Number(
                countRows[0]?.total || 0
            );

            const deleteResult = await connection.query(
                `DELETE FROM gallery_post_images
                WHERE id = ?
                    AND post_id = ?`,
                [imageId, postId]
            ) as unknown as ModifyResult;

            if (deleteResult.affectedRows === 0) {
                throw new GalleryError(
                    "Gallery photo could not be found for deletion.",
                    404
                );
            }

            if (remainingBeforeDelete <= 1) {
                await connection.query(
                    `DELETE FROM gallery_posts
                    WHERE id = ?`,
                    [postId]
                );

                parentPostDeleted = true;
            }

            await connection.commit();

            connection.release();
            connection = null;

            if (deletedImagePath) {
                await removeGalleryImages([deletedImagePath]);
            }

            response.status(200).json({
                success: true,
                message: parentPostDeleted
                    ? "The photo and its empty gallery upload were deleted."
                    : "Gallery photo deleted successfully.",
                deletedPhotoId: imageId,
                postId,
                parentPostDeleted
            });
        } catch (error) {
            if (connection) {
                await connection.rollback().catch(() => undefined);
            }

            sendDatabaseError(
                response,
                error,
                "Failed to delete gallery photo."
            );
        } finally {
            connection?.release();
        }
    }
);

/* Delete an entire gallery upload and all its photos. */
router.delete("/:id", async (request, response) => {
    try {
        const manager = await requireManager(request, response);

        if (!manager) return;

        const id = request.params.id;

        if (!isValidDatabaseId(id)) {
            response.status(400).json({
                success: false,
                message: "Invalid gallery post ID."
            });

            return;
        }

        const existingPost = await getGalleryPostById(id);

        if (!existingPost) {
            response.status(404).json({
                success: false,
                message: "Gallery post not found."
            });

            return;
        }

        const connection = await databasePool.getConnection();

        try {
            await connection.beginTransaction();

            await connection.query(
                "DELETE FROM gallery_post_images WHERE post_id = ?",
                [id]
            );

            await connection.query(
                "DELETE FROM gallery_posts WHERE id = ?",
                [id]
            );

            await connection.commit();
        } catch (error) {
            await connection.rollback();
            throw error;
        } finally {
            connection.release();
        }

        await removeGalleryImages(
            existingPost.images.map((image) => image.imagePath)
        );

        response.status(200).json({
            success: true,
            message: "Gallery post deleted successfully."
        });
    } catch (error) {
        sendDatabaseError(
            response,
            error,
            "Failed to delete gallery post."
        );
    }
});

export default router;
