
import { databasePool } from "../config/database";

export type DatabaseValue =
  | string
  | number
  | boolean
  | Date
  | null;

export const databaseQuery = async <T = unknown>(
  sql: string,
  values: DatabaseValue[] = []
): Promise<T> => {
  return databasePool.query<T>(sql, values);
};
