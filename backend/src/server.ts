
import "dotenv/config";
import app from "./app";

const PORT = Number(process.env.PORT ?? 3000);
const HOST = process.env.HOST ?? "127.0.0.1";

if (!Number.isInteger(PORT) || PORT < 1 || PORT > 65535) {
  throw new Error("Invalid server port.");
}

const server = app.listen(PORT, HOST, () => {
  console.log("=================================");
  console.log("       CHATABS BACKEND");
  console.log("=================================");
  console.log(`Server: http://localhost:${PORT}`);
  console.log(`Health: http://localhost:${PORT}/api/health`);
  console.log(`Environment: ${process.env.NODE_ENV}`);
  console.log("=================================");
});

const shutdown = () => {
  console.log("\nShutting down Chatabs backend...");

  server.close((error) => {
    if (error) {
      console.error("Error shutting down server:", error);
      process.exitCode = 1;
      return;
    }

    console.log("Chatabs backend stopped.");
  });
};

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
