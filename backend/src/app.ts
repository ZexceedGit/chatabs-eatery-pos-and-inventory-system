
import express from "express";
import cors from "cors";
import { databaseQuery } from "./database/query";
import categoriesRouter from "./routes/categories.routes";

interface DatabaseHealthRow {
  database_name: string;
  server_version: string;
}

interface DatabaseTableCountRow {
  table_count: number | string;
}

const app = express();

app.disable("x-powered-by");

app.use(cors());

app.use(express.json({ limit: "1mb" }));

app.get("/api/health", (_request, response) => {
  response.status(200).json({
    success: true,
    message: "Chatabs backend is running.",
    service: "chatabs-backend",
    timestamp: new Date().toISOString(),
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
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error("Database health check failed:", error);

    response.status(503).json({
      success: false,
      message: "Database connection failed.",
    });
  }
});

app.use("/api/categories", categoriesRouter);

app.use((_request, response) => {
  response.status(404).json({
    success: false,
    message: "API endpoint not found.",
  });
});

export default app;
