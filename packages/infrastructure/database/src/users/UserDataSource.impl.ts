import { and, eq, isNull } from 'drizzle-orm';
import type { Database } from '../client.js';
// import { users } from '../../drizzle/migrations/schema.js';
import { users } from '../../drizzle/index.js';
import type { NewUserRow, UserDataSource, UserRow } from './UserDataSource.js';

export class UserDataSourceImpl implements UserDataSource {
  constructor(private readonly db: Database) { }

  async insert(row: NewUserRow): Promise<boolean> {
    const result = await this.db.insert(users).values(row);
    return result[0].affectedRows === 1;
  }

  async findAll(): Promise<UserRow[]> {
    return this.db.select().from(users).where(isNull(users.deletedAt));
  }

  async findById(id: number): Promise<UserRow | null> {
    const [row] = await this.db
      .select()
      .from(users)
      .where(and(eq(users.id, id), isNull(users.deletedAt)));
    return row ?? null;
  }

  // ToDo: users.uuid is type Buffer<ArrayBufferLike>, needs utils function to convert to string for comparison
  findByUuid(uuid: string): Promise<UserRow | null> {
    throw new Error('Method not implemented.');
  }
  // async findByUuid(uuid: string): Promise<UserRow | null> {
  //   try {
  //     const [row] = await this.db
  //       .select()
  //       .from(users)
  //       .where(and(eq(users.uuid, uuid), isNull(users.deletedAt)));

  //     return row ?? null;
  //   }
  //   catch {
  //     throw new Error("Error in UserDataSourceImpl.findByUuid()")

  //   }
  // }

  async updateById(id: number, row: Partial<NewUserRow>): Promise<UserRow> {
    await this.db.update(users).set(row).where(eq(users.id, id));
    const updated = await this.findById(id);
    if (!updated) throw new Error(`User ${id} not found after update`);
    return updated;
  }
}
