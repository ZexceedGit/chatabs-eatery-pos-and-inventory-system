
import { Router, type Request } from "express";
import jwt from "jsonwebtoken";
import { databaseQuery } from "../database/query";

const router = Router();

const SESSION_COOKIE = "chatabs_session";

interface DatabaseUserRow {
    id: string;
    role: "owner" | "admin" | "cashier";
}

interface AddOnAvailabilityRow {
    id: string;
    name: string;
    price: string | number;
    isActive: boolean | number;
    sortOrder: number | string;
    ingredientId: string | null;
    inventoryItemId: string | null;
    ingredientName: string | null;
    unit: string | null;
    quantity: string | number | null;
    ingredientIsActive: boolean | number | null;
    currentStock: string | number | null;
}

const getSessionUser = async (
    request: Request
): Promise<DatabaseUserRow | null> => {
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

router.get("/available", async (request, response) => {
    try {
        const user = await getSessionUser(request);

        if (!user) {
            response.status(401).json({
                success: false,
                message: "Please log in to view available add-ons."
            });

            return;
        }

        const rows = await databaseQuery<AddOnAvailabilityRow[]>(
            `SELECT
                CAST(ao.id AS CHAR) AS id,
                ao.name,
                ao.price,
                CAST(ao.is_active AS UNSIGNED) AS isActive,
                CAST(ao.sort_order AS UNSIGNED) AS sortOrder,
                CAST(ai.id AS CHAR) AS ingredientId,
                CAST(ai.inventory_item_id AS CHAR) AS inventoryItemId,
                ii.name AS ingredientName,
                ii.unit,
                ai.quantity_required AS quantity,
                CAST(ii.is_active AS UNSIGNED) AS ingredientIsActive,
                ii.current_stock AS currentStock
            FROM add_ons ao
            LEFT JOIN add_on_ingredients ai
                ON ai.add_on_id = ao.id
            LEFT JOIN inventory_items ii
                ON ii.id = ai.inventory_item_id
            WHERE ao.is_active = TRUE
            ORDER BY
                ao.sort_order ASC,
                ao.name ASC,
                ao.id ASC,
                ai.id ASC`
        );

        const addOnMap = new Map<
            string,
            {
                id: string;
                name: string;
                price: number;
                isActive: boolean;
                sortOrder: number;
                ingredients: {
                    id: string;
                    inventoryItemId: string;
                    ingredientName: string;
                    unit: string;
                    quantity: number | null;
                    isActive: boolean;
                    currentStock: number | null;
                }[];
            }
        >();

        for (const row of rows) {
            let addOn = addOnMap.get(row.id);

            if (!addOn) {
                addOn = {
                    id: String(row.id),
                    name: row.name,
                    price: Number(row.price) || 0,
                    isActive: Boolean(row.isActive),
                    sortOrder: Number(row.sortOrder) || 0,
                    ingredients: []
                };

                addOnMap.set(row.id, addOn);
            }

            if (row.ingredientId !== null) {
                addOn.ingredients.push({
                    id: String(row.ingredientId),
                    inventoryItemId: String(row.inventoryItemId || ""),
                    ingredientName:
                        row.ingredientName || "Unknown ingredient",
                    unit: row.unit || "",
                    quantity:
                        row.quantity === null
                            ? null
                            : Number(row.quantity),
                    isActive:
                        row.ingredientIsActive === null
                            ? false
                            : Boolean(row.ingredientIsActive),
                    currentStock:
                        row.currentStock === null
                            ? null
                            : Number(row.currentStock)
                });
            }
        }

        response.status(200).json({
            success: true,
            addOns: Array.from(addOnMap.values())
        });
    } catch (error) {
        console.error(
            "Failed to retrieve add-on ingredient availability:",
            error
        );

        response.status(500).json({
            success: false,
            message: "Failed to retrieve add-on ingredient availability."
        });
    }
});

export default router;
