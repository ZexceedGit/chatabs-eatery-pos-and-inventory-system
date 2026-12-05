
import express from "express";
import cors from "cors";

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

app.use((_request, response) => {
  response.status(404).json({
    success: false,
    message: "API endpoint not found.",
  });
});

export default app;
