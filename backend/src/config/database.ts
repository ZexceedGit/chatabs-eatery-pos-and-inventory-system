
import mariadb from "mariadb";

const requiredEnv = (name: string): string => {
  const value = process.env[name];

  if (!value) {
    throw new Error(`Missing environment variable: ${name}`);
  }

  return value;
};

const numericEnv = (name: string, fallback: number): number => {
  const value = Number(process.env[name] ?? fallback);

  if (!Number.isInteger(value) || value <= 0) {
    throw new Error(`Invalid numeric environment variable: ${name}`);
  }

  return value;
};

export const databasePool = mariadb.createPool({
  host: requiredEnv("DB_HOST"),
  port: numericEnv("DB_PORT", 3306),
  user: requiredEnv("DB_USER"),
  password: requiredEnv("DB_PASSWORD"),
  database: requiredEnv("DB_NAME"),
  connectionLimit: numericEnv("DB_CONNECTION_LIMIT", 10),
});
