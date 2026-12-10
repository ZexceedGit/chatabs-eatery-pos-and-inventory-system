import { Router, type Request, type Response } from "express";
import { randomBytes, timingSafeEqual } from "node:crypto";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { databaseQuery } from "../database/query";

const router = Router();

const SESSION_COOKIE = "chatabs_session";
const SESSION_DURATION = 8 * 60 * 60 * 1000;
const BCRYPT_ROUNDS = 12;
const ATTEMPT_LIMIT = 5;
const ATTEMPT_WINDOW = 15 * 60 * 1000;
const LOCKOUT_DURATION = 5 * 60 * 1000;

type UserRole = "owner" | "admin" | "cashier";

interface DatabaseUserRow {
  id: string;
  username: string;
  fullName: string;
  passwordHash: string;
  pinHash: string;
  role: UserRole;
}

interface CashierRow {
  id: string;
  fullName: string;
}

interface InsertResult {
  insertId: bigint | number | string;
}

interface AttemptRecord {
  attempts: number;
  windowStartedAt: number;
  blockedUntil: number;
}

const failedAttempts = new Map<string, AttemptRecord>();

const getJwtSecret = (): string => {
  const secret = process.env.JWT_SECRET;

  if (!secret || secret.length < 32) {
    throw new Error(
      "JWT_SECRET must be set and contain at least 32 characters."
    );
  }

  return secret;
};

const isRecord = (value: unknown): value is Record<string, unknown> => {
  return typeof value === "object" && value !== null && !Array.isArray(value);
};

const isUserRole = (role: unknown): role is UserRole => {
  return role === "owner" || role === "admin" || role === "cashier";
};

const isValidId = (value: unknown): value is string => {
  if (typeof value !== "string" || !/^[1-9]\d*$/.test(value)) {
    return false;
  }

  try {
    return BigInt(value) <= 18446744073709551615n;
  } catch {
    return false;
  }
};

const sessionCookieOptions = () => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
  maxAge: SESSION_DURATION,
});

const setSessionCookie = (
  response: Response,
  user: DatabaseUserRow
): void => {
  const token = jwt.sign(
    {
      username: user.username,
      role: user.role,
    },
    getJwtSecret(),
    {
      subject: user.id,
      expiresIn: "8h",
    }
  );

  response.cookie(SESSION_COOKIE, token, sessionCookieOptions());
};

const clearSessionCookie = (response: Response): void => {
  response.clearCookie(SESSION_COOKIE, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
  });
};

const publicUser = (user: DatabaseUserRow) => ({
  id: user.id,
  username: user.username,
  fullName: user.fullName,
  role: user.role,
});

const getAttemptKey = (request: Request, account: string): string => {
  const ip = request.ip || request.socket.remoteAddress || "unknown";
  return `${ip}:${account}`;
};

const isLockedOut = (key: string): boolean => {
  const record = failedAttempts.get(key);

  if (!record) {
    return false;
  }

  const now = Date.now();

  if (record.blockedUntil > now) {
    return true;
  }

  if (
    record.blockedUntil !== 0 ||
    now - record.windowStartedAt >= ATTEMPT_WINDOW
  ) {
    failedAttempts.delete(key);
  }

  return false;
};

const recordFailedAttempt = (key: string): void => {
  const now = Date.now();
  let record = failedAttempts.get(key);

  if (!record || now - record.windowStartedAt >= ATTEMPT_WINDOW) {
    record = {
      attempts: 0,
      windowStartedAt: now,
      blockedUntil: 0,
    };
  }

  record.attempts += 1;

  if (record.attempts >= ATTEMPT_LIMIT) {
    record.blockedUntil = now + LOCKOUT_DURATION;
  }

  failedAttempts.set(key, record);
};

const clearFailedAttempts = (key: string): void => {
  failedAttempts.delete(key);
};

const safeSecretMatch = (
  provided: string,
  expected: string
): boolean => {
  const providedBuffer = Buffer.from(provided);
  const expectedBuffer = Buffer.from(expected);

  return (
    providedBuffer.length === expectedBuffer.length &&
    timingSafeEqual(providedBuffer, expectedBuffer)
  );
};

const findUserByUsername = async (
  username: string
): Promise<DatabaseUserRow | null> => {
  const users = await databaseQuery<DatabaseUserRow[]>(
    `SELECT
      CAST(id AS CHAR) AS id,
      username,
      full_name AS fullName,
      password_hash AS passwordHash,
      pin_hash AS pinHash,
      role
    FROM users
    WHERE username = ?
      AND is_active = TRUE
    LIMIT 1`,
    [username]
  );

  return users[0] || null;
};

const findUserById = async (
  id: string
): Promise<DatabaseUserRow | null> => {
  const users = await databaseQuery<DatabaseUserRow[]>(
    `SELECT
      CAST(id AS CHAR) AS id,
      username,
      full_name AS fullName,
      password_hash AS passwordHash,
      pin_hash AS pinHash,
      role
    FROM users
    WHERE id = ?
      AND is_active = TRUE
    LIMIT 1`,
    [id]
  );

  return users[0] || null;
};

const getSessionUser = async (
  request: Request
): Promise<DatabaseUserRow | null> => {
  const token = request.cookies?.[SESSION_COOKIE];

  if (typeof token !== "string") {
    return null;
  }

  try {
    const decoded = jwt.verify(token, getJwtSecret());

    if (
      typeof decoded === "string" ||
      typeof decoded.sub !== "string"
    ) {
      return null;
    }

    return await findUserById(decoded.sub);
  } catch {
    return null;
  }
};

const completeLogin = (
  response: Response,
  user: DatabaseUserRow
): void => {
  setSessionCookie(response, user);
};

router.post("/setup-owner", async (request, response) => {
  const setupKey = process.env.OWNER_SETUP_KEY;

  if (!setupKey) {
    response.status(503).json({
      success: false,
      message: "Owner setup is not configured.",
    });
    return;
  }

  if (!isRecord(request.body)) {
    response.status(400).json({
      success: false,
      message: "Invalid request body.",
    });
    return;
  }

  const {
    setupKey: providedKey,
    username,
    fullName,
    password,
    pin,
  } = request.body;

  if (
    typeof providedKey !== "string" ||
    !safeSecretMatch(providedKey, setupKey)
  ) {
    response.status(403).json({
      success: false,
      message: "Invalid setup key.",
    });
    return;
  }

  if (
    typeof username !== "string" ||
    !/^[A-Za-z0-9._-]{3,50}$/.test(username.trim())
  ) {
    response.status(400).json({
      success: false,
      message:
        "Username must be 3–50 characters and use letters, numbers, periods, underscores, or hyphens.",
    });
    return;
  }

  if (
    typeof fullName !== "string" ||
    !fullName.trim() ||
    fullName.trim().length > 100
  ) {
    response.status(400).json({
      success: false,
      message: "A valid full name is required.",
    });
    return;
  }

  if (
    typeof password !== "string" ||
    password.length < 8 ||
    password.length > 128
  ) {
    response.status(400).json({
      success: false,
      message: "Password must be between 8 and 128 characters.",
    });
    return;
  }

  if (typeof pin !== "string" || !/^\d{4}$/.test(pin)) {
    response.status(400).json({
      success: false,
      message: "Security PIN must contain exactly four digits.",
    });
    return;
  }

  try {
    const owners = await databaseQuery<
      { ownerCount: number | string }[]
    >(
      `SELECT COUNT(*) AS ownerCount
      FROM users
      WHERE role = 'owner'`
    );

    if (Number(owners[0]?.ownerCount ?? 0) > 0) {
      response.status(409).json({
        success: false,
        message:
          "An owner account already exists. Initial setup is disabled.",
      });
      return;
    }

    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    const pinHash = await bcrypt.hash(pin, BCRYPT_ROUNDS);

    const result = await databaseQuery<InsertResult>(
      `INSERT INTO users (
        username,
        full_name,
        password_hash,
        pin_hash,
        role,
        is_active
      ) VALUES (?, ?, ?, ?, 'owner', TRUE)`,
      [
        username.trim(),
        fullName.trim(),
        passwordHash,
        pinHash,
      ]
    );

    response.status(201).json({
      success: true,
      message: "Initial owner account created successfully.",
      user: {
        id: String(result.insertId),
        username: username.trim(),
        fullName: fullName.trim(),
        role: "owner",
      },
    });
  } catch (error) {
    console.error("Owner setup failed:", error);

    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "ER_DUP_ENTRY"
    ) {
      response.status(409).json({
        success: false,
        message: "That username is already in use.",
      });
      return;
    }

    response.status(500).json({
      success: false,
      message: "Failed to create the owner account.",
    });
  }
});

router.get("/cashiers", async (_request, response) => {
  try {
    const cashiers = await databaseQuery<CashierRow[]>(
      `SELECT
        CAST(id AS CHAR) AS id,
        full_name AS fullName
      FROM users
      WHERE role = 'cashier'
        AND is_active = TRUE
      ORDER BY full_name ASC, id ASC`
    );

    response.status(200).json({
      success: true,
      cashiers,
    });
  } catch (error) {
    console.error("Cashier retrieval failed:", error);

    response.status(500).json({
      success: false,
      message: "Failed to retrieve cashier accounts.",
    });
  }
});

router.post("/cashiers", async (request, response) => {
  try {
    const manager = await getSessionUser(request);

    if (!manager) {
      response.status(401).json({
        success: false,
        message: "Please log in before creating a cashier account.",
      });
      return;
    }

    if (manager.role !== "owner" && manager.role !== "admin") {
      response.status(403).json({
        success: false,
        message: "Only an owner or admin can create cashier accounts.",
      });
      return;
    }

    if (!isRecord(request.body)) {
      response.status(400).json({
        success: false,
        message: "Invalid request body.",
      });
      return;
    }

    const { fullName, pin } = request.body;

    if (
      typeof fullName !== "string" ||
      !fullName.trim() ||
      fullName.trim().length > 100
    ) {
      response.status(400).json({
        success: false,
        message: "Cashier name is required and cannot exceed 100 characters.",
      });
      return;
    }

    if (typeof pin !== "string" || !/^\d{4}$/.test(pin)) {
      response.status(400).json({
        success: false,
        message: "Cashier PIN must contain exactly four digits.",
      });
      return;
    }

    const username = `cashier_${randomBytes(12).toString("hex")}`;
    const randomPassword = randomBytes(32).toString("hex");

    const [passwordHash, pinHash] = await Promise.all([
      bcrypt.hash(randomPassword, BCRYPT_ROUNDS),
      bcrypt.hash(pin, BCRYPT_ROUNDS),
    ]);

    const result = await databaseQuery<InsertResult>(
      `INSERT INTO users (
        username,
        full_name,
        password_hash,
        pin_hash,
        role,
        is_active
      ) VALUES (?, ?, ?, ?, 'cashier', TRUE)`,
      [
        username,
        fullName.trim(),
        passwordHash,
        pinHash,
      ]
    );

    response.status(201).json({
      success: true,
      message: "Cashier account created successfully.",
      cashier: {
        id: String(result.insertId),
        fullName: fullName.trim(),
        role: "cashier",
      },
    });
  } catch (error) {
    console.error("Cashier account creation failed:", error);

    response.status(500).json({
      success: false,
      message: "Failed to create cashier account.",
    });
  }
});

router.post("/login", async (request, response) => {
  if (!isRecord(request.body)) {
    response.status(400).json({
      success: false,
      message: "Invalid request body.",
    });
    return;
  }

  const { username, password, pin } = request.body;

  if (
    typeof username !== "string" ||
    typeof password !== "string" ||
    typeof pin !== "string" ||
    !username.trim() ||
    !password ||
    !/^\d{4}$/.test(pin)
  ) {
    response.status(400).json({
      success: false,
      message: "Enter your username, password, and four-digit PIN.",
    });
    return;
  }

  const normalizedUsername = username.trim();
  const attemptKey = getAttemptKey(
    request,
    `login:${normalizedUsername.toLowerCase()}`
  );

  if (isLockedOut(attemptKey)) {
    response.status(429).json({
      success: false,
      message: "Too many failed attempts. Try again in five minutes.",
    });
    return;
  }

  try {
    const user = await findUserByUsername(normalizedUsername);

    if (!user || user.role === "cashier") {
      recordFailedAttempt(attemptKey);

      response.status(401).json({
        success: false,
        message: "Invalid username, password, or PIN.",
      });
      return;
    }

    const [passwordMatches, pinMatches] = await Promise.all([
      bcrypt.compare(password, user.passwordHash),
      bcrypt.compare(pin, user.pinHash),
    ]);

    if (!passwordMatches || !pinMatches) {
      recordFailedAttempt(attemptKey);

      response.status(401).json({
        success: false,
        message: "Invalid username, password, or PIN.",
      });
      return;
    }

    clearFailedAttempts(attemptKey);

    await databaseQuery(
      `UPDATE users
      SET last_login_at = CURRENT_TIMESTAMP
      WHERE id = ?`,
      [user.id]
    );

    completeLogin(response, user);

    response.status(200).json({
      success: true,
      message: "Login successful.",
      user: publicUser(user),
    });
  } catch (error) {
    console.error("User login failed:", error);

    response.status(500).json({
      success: false,
      message: "Unable to complete login.",
    });
  }
});

router.post("/cashier-pin", async (request, response) => {
  if (!isRecord(request.body)) {
    response.status(400).json({
      success: false,
      message: "Invalid request body.",
    });
    return;
  }

  const { userId, pin } = request.body;

  if (
    !isValidId(userId) ||
    typeof pin !== "string" ||
    !/^\d{4}$/.test(pin)
  ) {
    response.status(400).json({
      success: false,
      message: "Select a cashier and enter a valid four-digit PIN.",
    });
    return;
  }

  const attemptKey = getAttemptKey(request, `cashier:${userId}`);

  if (isLockedOut(attemptKey)) {
    response.status(429).json({
      success: false,
      message: "Too many failed attempts. Try again in five minutes.",
    });
    return;
  }

  try {
    const user = await findUserById(userId);

    if (!user || user.role !== "cashier") {
      recordFailedAttempt(attemptKey);

      response.status(401).json({
        success: false,
        message: "Invalid cashier PIN.",
      });
      return;
    }

    const pinMatches = await bcrypt.compare(pin, user.pinHash);

    if (!pinMatches) {
      recordFailedAttempt(attemptKey);

      response.status(401).json({
        success: false,
        message: "Invalid cashier PIN.",
      });
      return;
    }

    clearFailedAttempts(attemptKey);

    await databaseQuery(
      `UPDATE users
      SET last_login_at = CURRENT_TIMESTAMP
      WHERE id = ?`,
      [user.id]
    );

    completeLogin(response, user);

    response.status(200).json({
      success: true,
      message: "Clock-in successful.",
      user: publicUser(user),
    });
  } catch (error) {
    console.error("Cashier PIN verification failed:", error);

    response.status(500).json({
      success: false,
      message: "Unable to verify cashier PIN.",
    });
  }
});

router.get("/me", async (request, response) => {
  const user = await getSessionUser(request);

  if (!user || !isUserRole(user.role)) {
    clearSessionCookie(response);

    response.status(401).json({
      success: false,
      message: "No active or valid session.",
    });
    return;
  }

  response.status(200).json({
    success: true,
    user: publicUser(user),
  });
});

router.post("/logout", (_request, response) => {
  clearSessionCookie(response);

  response.status(200).json({
    success: true,
    message: "Logged out successfully.",
  });
});

export default router;