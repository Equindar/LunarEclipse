export type RoomId = string & { readonly __brand: "RoomId" };

export const publicRoom = (slug: string) => `room:${slug}` as RoomId;

// Sortiert, damit (a, b) und (b, a) denselben Raum ergeben
export const directRoom = (a: string, b: string) =>
  `dm:${[a, b].sort().join(":")}` as RoomId;
