import { RoomAccess, RoomId } from "@lunareclipse/features/chat";

export class RoomAccessPolicy implements RoomAccess {
  async canJoin(room: RoomId, userId: string) {
    if (room.startsWith("room:")) return true;
    if (room.startsWith("dm:")) return room.slice(3).split(":").includes(userId);
    return false;
  }
}
