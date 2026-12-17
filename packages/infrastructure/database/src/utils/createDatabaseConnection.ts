import { drizzle } from 'drizzle-orm/mysql2';
import mysql from 'mysql2/promise';
import * as schema from '../../drizzle/index.js';
import { Database } from '../client';
import configuration from '../config/config.js';
import logger from "./logger";

export type DatabaseConnectionOptions = {
  host: string;
  user: string;
  password: string;
  database: string;
  port?: number;
};


export const createDatabaseConnection = (options: DatabaseConnectionOptions): Database => {
  const poolOptions: mysql.PoolOptions = {
    host: options.host || configuration.database.host,
    user: options.user || configuration.database.user,
    password: options.password || configuration.database.password,
    database: options.database || configuration.database.name,
    port: options.port || configuration.database.port,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
  };

  const pool = mysql.createPool(poolOptions);

  return drizzle(pool, {
    schema,
    mode: 'default',
    logger: {
      logQuery(query, params) {
        logger.debug('SQL Query', { query, params });
      },
    },
  });
};
