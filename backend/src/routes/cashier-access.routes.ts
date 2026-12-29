import { Router } from "express";
import { databaseQuery } from "../database/query";

const router = Router();

interface CashierRow {
  id: string;
  fullName: string;
}

router.get("/cashiers/available", async (_request, response) => {
  try {
    const cashiers = await databaseQuery<CashierRow[]>(
      `SELECT
        CAST(id AS CHAR) AS id,
        full_name AS fullName
      FROM users
      WHERE role = 'cashier'
        AND is_active = TRUE
        AND pin_hash IS NOT NULL
        AND pin_hash <> ''
      ORDER BY full_name ASC, id ASC`
    );

    response.status(200).json({
      success: true,
      cashiers,
    });
  } catch (error) {
    console.error("Available cashier retrieval failed:", error);

    response.status(500).json({
      success: false,
      message: "Unable to load cashier accounts.",
    });
  }
});

export default router;