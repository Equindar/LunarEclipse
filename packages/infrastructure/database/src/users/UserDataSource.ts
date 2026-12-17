import type { InferInsertModel, InferSelectModel } from 'drizzle-orm';
import { users } from '../../drizzle/index.js';

export type UserRow = InferSelectModel<typeof users>;

export type NewUserRow = InferInsertModel<typeof users>;

export interface UserDataSource {
  insert(row: NewUserRow): Promise<boolean>;
  findAll(): Promise<UserRow[]>;
  findById(id: number): Promise<UserRow | null>;
  findByUuid(uuid: string): Promise<UserRow | null>;
  updateById(id: number, row: Partial<NewUserRow>): Promise<UserRow>;
}
