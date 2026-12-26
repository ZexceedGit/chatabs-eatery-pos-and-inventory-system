import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import path from "node:path";
import { databaseQuery } from "./database/query";
import authRouter from "./routes/auth.routes";
import passwordRecoveryRouter from "./routes/password-recovery.routes";
import categoriesRouter from "./routes/categories.routes";
import inventoryItemsRouter from "./routes/inventory-items.routes";
import menuItemsRouter from "./routes/menu-items.routes";
import menuItemExtrasRouter from "./routes/menu-item-extras.routes";
import addOnAvailabilityRouter from "./routes/add-on-availability.routes";
import addOnsRouter from "./routes/add-ons.routes";
import articlesRouter from "./routes/articles.routes";
import reviewsRouter from "./routes/reviews.routes";
import galleryRouter from "./routes/gallery.routes";
import tablesRouter from "./routes/tables.routes";
import ordersRouter from "./routes/orders.routes";
import paymentsRouter from "./routes/payments.routes";
import orderHistoryRouter from "./routes/order-history.routes";
import refundsRouter from "./routes/refunds.routes";

interface DatabaseHealthRow {
    database_name: string;
    server_version: string;
}

interface DatabaseTableCountRow {
    table_count: number | string;
}

const app = express();

const configuredFrontendOrigin =
    process.env.FRONTEND_ORIGIN ?? "http://localhost:5173";

const allowedOrigins = new Set([
    configuredFrontendOrigin,
    "http://localhost:5173",
    "http://127.0.0.1:5173"
]);

app.disable("x-powered-by");

app.use(
    cors({
        origin: (origin, callback) => {
            const isLocalDevelopmentOrigin =
                process.env.NODE_ENV !== "production" &&
                typeof origin === "string" &&
                /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin);

            if (
                !origin ||
                allowedOrigins.has(origin) ||
                isLocalDevelopmentOrigin
            ) {
                callback(null, true);
                return;
            }

            callback(null, false);
        },
        credentials: true
    })
);

app.use(express.json({ limit: "1mb" }));
app.use(cookieParser());

app.use(
    "/uploads",
    express.static(path.resolve(process.cwd(), "uploads"), {
        dotfiles: "deny",
        index: false
    })
);

app.get("/api/health", (_request, response) => {
    response.status(200).json({
        success: true,
        message: "Chatabs backend is running.",
        service: "chatabs-backend",
        timestamp: new Date().toISOString()
    });
});

app.get("/api/health/database", async (_request, response) => {
    try {
        const databaseInfo = await databaseQuery<DatabaseHealthRow[]>(
            "SELECT DATABASE() AS database_name, VERSION() AS server_version"
        );

        const tableInfo = await databaseQuery<DatabaseTableCountRow[]>(
            "SELECT COUNT(*) AS table_count FROM information_schema.tables WHERE table_schema = DATABASE()"
        );

        if (!databaseInfo[0] || !tableInfo[0]) {
            throw new Error("Database returned incomplete information.");
        }

        response.status(200).json({
            success: true,
            message: "MariaDB connection successful.",
            database: databaseInfo[0].database_name,
            serverVersion: databaseInfo[0].server_version,
            tableCount: Number(tableInfo[0].table_count),
            timestamp: new Date().toISOString()
        });
    } catch (error) {
        console.error("Database health check failed:", error);

        response.status(503).json({
            success: false,
            message: "Database connection failed."
        });
    }
});

app.use("/api/auth", authRouter);
app.use("/api/auth", passwordRecoveryRouter);
app.use("/api/categories", categoriesRouter);
app.use("/api/inventory-items", inventoryItemsRouter);
app.use("/api/menu-items", menuItemsRouter);
app.use("/api/menu-item-extras", menuItemExtrasRouter);
app.use("/api/add-ons", addOnAvailabilityRouter);
app.use("/api/add-ons", addOnsRouter);
app.use("/api/articles", articlesRouter);
app.use("/api/reviews", reviewsRouter);
app.use("/api/gallery", galleryRouter);
app.use("/api/tables", tablesRouter);
app.use("/api/orders", ordersRouter);
app.use("/api/payments", paymentsRouter);
app.use("/api/order-history", orderHistoryRouter);
app.use("/api/refunds", refundsRouter);

app.use((_request, response) => {
    response.status(404).json({
        success: false,
        message: "API endpoint not found."
    });
});

export default app;