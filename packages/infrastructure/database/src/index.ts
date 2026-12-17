import { MySql2Database } from 'drizzle-orm/mysql2';
import * as schema from '../drizzle/index.js';

export type Database = MySql2Database<typeof schema>;
export type { DatabaseConnectionOptions } from './utils/createDatabaseConnection.js';

export { createDatabaseConnection } from './utils/createDatabaseConnection.js';
