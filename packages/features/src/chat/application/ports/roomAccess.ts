import type { RoomId } from "../../core/entities/Room";

export interface RoomAccess {
  canJoin(room: RoomId, userId: string): Promise<boolean>;
}
