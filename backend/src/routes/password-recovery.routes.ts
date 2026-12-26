import { Router, type Request } from "express";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import bcrypt from "bcryptjs";
import nodemailer from "nodemailer";
import { databaseQuery } from "../database/query";

const router = Router();

const BCRYPT_ROUNDS = 12;
const RESET_TOKEN_DURATION_MINUTES = 15;
const RECOVERY_RATE_LIMIT = 3;
const RECOVERY_RATE_WINDOW = 15 * 60 * 1000;

const GENERIC_RECOVERY_MESSAGE =
    "If an active account matches that username, a password reset link will be sent to its registered email address.";

interface RecoveryAccountRow {
    id: string;
    username: string;
    fullName: string;
    email: string | null;
}

interface PasswordResetRow {
    id: string;
    userId: string;
}

interface ConsumedTokenRow {
    consumedBy: string | null;
}

interface RecoveryRateRecord {
    count: number;
    windowStartedAt: number;
}

const recoveryAttempts = new Map<string, RecoveryRateRecord>();

const isRecord = (value: unknown): value is Record<string, unknown> => {
    return typeof value === "object" && value !== null && !Array.isArray(value);
};

const isValidRecoveryEmail = (value: unknown): value is string => {
    if (typeof value !== "string") {
        return false;
    }

    const normalizedEmail = value.trim();

    return (
        normalizedEmail.length <= 254 &&
        /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)
    );
};

const getRecoveryRateKey = (request: Request): string => {
    return request.ip || request.socket.remoteAddress || "unknown";
};

const isRecoveryRateLimited = (key: string): boolean => {
    const now = Date.now();

    for (const [storedKey, record] of recoveryAttempts.entries()) {
        if (now - record.windowStartedAt >= RECOVERY_RATE_WINDOW) {
            recoveryAttempts.delete(storedKey);
        }
    }

    const record = recoveryAttempts.get(key);

    if (!record || now - record.windowStartedAt >= RECOVERY_RATE_WINDOW) {
        recoveryAttempts.set(key, {
            count: 1,
            windowStartedAt: now,
        });

        return false;
    }

    if (record.count >= RECOVERY_RATE_LIMIT) {
        return true;
    }

    record.count += 1;
    recoveryAttempts.set(key, record);

    return false;
};

const hashResetToken = (token: string): string => {
    return createHash("sha256").update(token).digest("hex");
};

const escapeHtml = (value: string): string => {
    return value.replace(/[&<>"']/g, (character) => {
        const replacements: Record<string, string> = {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;",
        };

        return replacements[character] || character;
    });
};

const createGmailTransporter = () => {
    const gmailUser = process.env.GMAIL_USER?.trim();
    const gmailAppPassword = process.env.GMAIL_APP_PASSWORD?.replace(/\s/g, "");

    if (!gmailUser || !gmailAppPassword) {
        throw new Error(
            "GMAIL_USER and GMAIL_APP_PASSWORD must be configured in the backend environment."
        );
    }

    return nodemailer.createTransport({
        service: "gmail",
        auth: {
            user: gmailUser,
            pass: gmailAppPassword,
        },
    });
};

const sendPasswordResetEmail = async (
    account: RecoveryAccountRow,
    resetUrl: string,
    transporter: ReturnType<typeof createGmailTransporter>
): Promise<void> => {
    const gmailUser = process.env.GMAIL_USER?.trim();

    if (!gmailUser || !isValidRecoveryEmail(account.email)) {
        throw new Error("The account does not have a valid recovery email address.");
    }

    const safeUsername = escapeHtml(account.username);

    await transporter.sendMail({
        from: `Chatabs Account Security <${gmailUser}>`,
        to: account.email.trim(),
        subject: "Reset your Chatabs password",
        text: [
            `Hello ${account.username},`,
            "",
            "We received a request to reset the password for your Chatabs account.",
            "Use the link below to create a new password:",
            resetUrl,
            "",
            `This link expires in ${RESET_TOKEN_DURATION_MINUTES} minutes and can only be used once.`,
            "If you did not request this change, you can ignore this email.",
            "",
            "Chatabs Account Security",
        ].join("\n"),
        html: `
            <div style="margin:0;padding:32px 16px;background:#f5f5f5;font-family:Arial,sans-serif;color:#252525;">
                <div style="max-width:520px;margin:0 auto;padding:36px;background:#ffffff;border:1px solid #e8e8e8;border-radius:10px;">
                    <div style="margin-bottom:24px;font-size:13px;font-weight:700;letter-spacing:2px;">CHATABS</div>
                    <p style="margin:0 0 10px;color:#9a7608;font-size:11px;font-weight:700;letter-spacing:1.5px;">ACCOUNT RECOVERY</p>
                    <h1 style="margin:0 0 16px;font-size:25px;line-height:1.3;">Reset your password</h1>
                    <p style="margin:0 0 12px;font-size:14px;line-height:1.7;">Hello ${safeUsername},</p>
                    <p style="margin:0 0 24px;color:#666666;font-size:14px;line-height:1.7;">We received a request to reset the password for your Chatabs account. Use the button below to create a new password.</p>
                    <a href="${resetUrl}" style="display:inline-block;padding:14px 22px;border-radius:6px;background:#252525;color:#ffffff;text-decoration:none;font-size:13px;font-weight:700;">Reset password</a>
                    <p style="margin:24px 0 8px;color:#777777;font-size:12px;line-height:1.7;">This link expires in ${RESET_TOKEN_DURATION_MINUTES} minutes and can only be used once.</p>
                    <p style="margin:0;color:#999999;font-size:12px;line-height:1.7;">If you did not request this change, you can safely ignore this email.</p>
                </div>
            </div>
        `,
    });
};

router.post("/forgot-password", async (request, response) => {
    if (!isRecord(request.body)) {
        response.status(400).json({
            success: false,
            message: "Invalid request body.",
        });
        return;
    }

    const { username } = request.body;

    if (
        typeof username !== "string" ||
        !/^[A-Za-z0-9._-]{3,50}$/.test(username.trim())
    ) {
        response.status(400).json({
            success: false,
            message: "Enter a valid Chatabs username.",
        });
        return;
    }

    const rateLimitKey = getRecoveryRateKey(request);

    if (isRecoveryRateLimited(rateLimitKey)) {
        response.status(200).json({
            success: true,
            message: GENERIC_RECOVERY_MESSAGE,
        });
        return;
    }

    let tokenHash: string | null = null;

    try {
        const transporter = createGmailTransporter();

        try {
            await transporter.verify();
        } catch (error) {
            console.error(
                "Chatabs Gmail SMTP verification failed:",
                error instanceof Error ? error.message : error
            );

            response.status(503).json({
                success: false,
                message: "The password recovery email service is unavailable. Please contact the system administrator.",
            });
            return;
        }

        const accounts = await databaseQuery<RecoveryAccountRow[]>(
            `SELECT
                CAST(id AS CHAR) AS id,
                username,
                full_name AS fullName,
                email
            FROM users
            WHERE username = ?
                AND role IN ('owner', 'admin')
                AND is_active = TRUE
            LIMIT 1`,
            [username.trim()]
        );

        const account = accounts[0];

        if (!account || !isValidRecoveryEmail(account.email)) {
            response.status(200).json({
                success: true,
                message: GENERIC_RECOVERY_MESSAGE,
            });
            return;
        }

        const rawToken = randomBytes(32).toString("hex");
        tokenHash = hashResetToken(rawToken);

        await databaseQuery(
            `UPDATE password_reset_tokens
            SET used_at = UTC_TIMESTAMP()
            WHERE user_id = ?
                AND used_at IS NULL`,
            [account.id]
        );

        await databaseQuery(
            `DELETE FROM password_reset_tokens
            WHERE user_id = ?
                AND expires_at < DATE_SUB(UTC_TIMESTAMP(), INTERVAL 7 DAY)`,
            [account.id]
        );

        await databaseQuery(
            `INSERT INTO password_reset_tokens (
                user_id,
                token_hash,
                expires_at
            ) VALUES (
                ?,
                ?,
                DATE_ADD(UTC_TIMESTAMP(), INTERVAL ${RESET_TOKEN_DURATION_MINUTES} MINUTE)
            )`,
            [account.id, tokenHash]
        );

        const frontendOrigin =
            process.env.FRONTEND_ORIGIN?.trim() || "http://localhost:5173";
        const resetUrl = new URL("/reset-password", frontendOrigin);
        resetUrl.searchParams.set("token", rawToken);

        try {
            await sendPasswordResetEmail(
                account,
                resetUrl.toString(),
                transporter
            );
        } catch (error) {
            await databaseQuery(
                `DELETE FROM password_reset_tokens
                WHERE token_hash = ?`,
                [tokenHash]
            );

            console.error(
                "Chatabs password reset email delivery failed:",
                error instanceof Error ? error.message : error
            );

            response.status(502).json({
                success: false,
                message: "We could not send the password reset email. Please try again later.",
            });
            return;
        }

        response.status(200).json({
            success: true,
            message: GENERIC_RECOVERY_MESSAGE,
        });
    } catch (error) {
        if (tokenHash) {
            try {
                await databaseQuery(
                    `DELETE FROM password_reset_tokens
                    WHERE token_hash = ?`,
                    [tokenHash]
                );
            } catch (cleanupError) {
                console.error("Password reset token cleanup failed:", cleanupError);
            }
        }

        console.error(
            "Password recovery request failed:",
            error instanceof Error ? error.message : error
        );

        response.status(500).json({
            success: false,
            message: "Unable to process the password reset request. Please try again later.",
        });
    }
});

router.post("/reset-password", async (request, response) => {
    if (!isRecord(request.body)) {
        response.status(400).json({
            success: false,
            message: "Invalid request body.",
        });
        return;
    }

    const { token, newPassword } = request.body;

    if (
        typeof token !== "string" ||
        !/^[a-f0-9]{64}$/i.test(token)
    ) {
        response.status(400).json({
            success: false,
            message: "Your password reset link is invalid or has expired. Request a new one.",
        });
        return;
    }

    if (
        typeof newPassword !== "string" ||
        newPassword.length < 8 ||
        newPassword.length > 128 ||
        !/[A-Z]/.test(newPassword) ||
        !/[0-9]/.test(newPassword)
    ) {
        response.status(400).json({
            success: false,
            message: "Password must be 8–128 characters and include at least one uppercase letter and one number.",
        });
        return;
    }

    try {
        const tokenHash = hashResetToken(token);

        const resetRows = await databaseQuery<PasswordResetRow[]>(
            `SELECT
                CAST(reset_token.id AS CHAR) AS id,
                CAST(reset_token.user_id AS CHAR) AS userId
            FROM password_reset_tokens AS reset_token
            INNER JOIN users AS account
                ON account.id = reset_token.user_id
            WHERE reset_token.token_hash = ?
                AND reset_token.used_at IS NULL
                AND reset_token.expires_at > UTC_TIMESTAMP()
                AND account.is_active = TRUE
                AND account.role IN ('owner', 'admin')
            LIMIT 1`,
            [tokenHash]
        );

        const resetRecord = resetRows[0];

        if (!resetRecord) {
            response.status(400).json({
                success: false,
                message: "Your password reset link is invalid or has expired. Request a new one.",
            });
            return;
        }

        const claimId = randomUUID();

        await databaseQuery(
            `UPDATE password_reset_tokens
            SET
                used_at = UTC_TIMESTAMP(),
                consumed_by = ?
            WHERE id = ?
                AND used_at IS NULL
                AND expires_at > UTC_TIMESTAMP()`,
            [claimId, resetRecord.id]
        );

        const claimRows = await databaseQuery<ConsumedTokenRow[]>(
            `SELECT consumed_by AS consumedBy
            FROM password_reset_tokens
            WHERE id = ?
            LIMIT 1`,
            [resetRecord.id]
        );

        if (claimRows[0]?.consumedBy !== claimId) {
            response.status(400).json({
                success: false,
                message: "This password reset link has already been used or has expired. Request a new one.",
            });
            return;
        }

        const passwordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);

        await databaseQuery(
            `UPDATE users
            SET password_hash = ?
            WHERE id = ?
                AND is_active = TRUE
                AND role IN ('owner', 'admin')`,
            [passwordHash, resetRecord.userId]
        );

        await databaseQuery(
            `UPDATE password_reset_tokens
            SET used_at = COALESCE(used_at, UTC_TIMESTAMP())
            WHERE user_id = ?
                AND used_at IS NULL`,
            [resetRecord.userId]
        );

        response.clearCookie("chatabs_session", {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite: "lax",
            path: "/",
        });

        response.status(200).json({
            success: true,
            message: "Password updated successfully. Please sign in with your new password.",
        });
    } catch (error) {
        console.error(
            "Password reset failed:",
            error instanceof Error ? error.message : error
        );

        response.status(500).json({
            success: false,
            message: "Unable to reset your password. Please request a new link and try again.",
        });
    }
});

export default router;
