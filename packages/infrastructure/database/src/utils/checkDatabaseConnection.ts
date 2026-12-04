import { Database } from "../client";

export const checkDatabaseConnection = async (db: Database): Promise<void> => {
  await db.execute('SELECT 1');
}
