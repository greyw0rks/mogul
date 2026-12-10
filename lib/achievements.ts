import { roomKey, type MatchEvent, type SeatRecord, type VerifiedResult } from "./progression.ts";

export const ACHIEVEMENTS = [
  {id:"purchase",name:"First Investment",description:"Buy your first property from the city."},
  {id:"auction",name:"Auction Winner",description:"Win your first sealed-bid auction."},
  {id:"match",name:"Match Winner",description:"Win your first Sepolia match."},
] as const;

export type BadgeId = typeof ACHIEVEMENTS[number]["id"];
export type PropertyEvent = MatchEvent & (
  {kind:"purchase-approved"} | {kind:"acquired"|"auction";seat:number}
);

export function verifiedAchievements(
  seats:readonly SeatRecord[], propertyEvents:readonly PropertyEvent[], results:readonly VerifiedResult[]
) {
  const memberships = new Map(seats.map(seat => [roomKey(seat),seat]));
  const inOrder = [...propertyEvents,...results.map(result => ({...result,kind:"match" as const,seat:result.winner}))]
    .sort((a,b) => a.block-b.block || a.index-b.index);
  const purchaseApprovals = new Set<string>();
  const earned:Partial<Record<BadgeId,MatchEvent>> = {};

  for (const event of inOrder) {
    const room = roomKey(event);
    const approval = `${room}/${event.transaction}`;
    if (event.kind==="purchase-approved") {
      purchaseApprovals.add(approval);
      continue;
    }
    // A successful purchase approval precedes exactly one Acquired event for the room.
    // Consume it for that acquisition even if the property went to another seat.
    if (event.kind==="acquired" && !purchaseApprovals.delete(approval)) continue;
    const seat = memberships.get(room);
    if (!seat || seat.block>event.block || event.seat<1 || event.seat>4 || event.seat!==seat.seat) continue;
    const badge = event.kind==="acquired" ? "purchase" : event.kind;
    earned[badge] ??= event;
  }
  return earned;
}
