import { type IdGenerator, type UserID, asUserID } from "@lunareclipse/features/users";
import { randomUUID } from 'node:crypto';

export class Uuid7UserIDGenerator implements IdGenerator<UserID> {
  generate(): UserID {
    return asUserID(randomUUID());
  }
}
