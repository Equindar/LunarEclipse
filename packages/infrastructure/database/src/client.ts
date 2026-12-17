import { type MySql2Database } from 'drizzle-orm/mysql2';
import mysql from 'mysql2/promise';
import * as schema from '../drizzle/index.js';
import configuration from './config/config.js';
import { createDatabaseConnection } from './utils/createDatabaseConnection.js';

export type Database = MySql2Database<typeof schema>;

export const poolOptions: mysql.PoolOptions = {
  host: configuration.database.host,
  user: configuration.database.user,
  password: configuration.database.password,
  database: configuration.database.name,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
};

export const db = createDatabaseConnection(poolOptions);
