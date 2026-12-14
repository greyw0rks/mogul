export function competitiveTurnAction(view, pending, auction, timestamp) {
  if (view.phase === 0n || view.phase === 6n) return null;
  if (pending.kind !== 0n) return "resolve";
  if (view.phase === 5n) return "scoreNext";
  const expired = BigInt(timestamp) > view.deadline;
  if (view.phase === 4n) {
    if (auction.resolved) return "releaseBid";
    const allBidsIn = view.bankrupt.every((out, seat) => out || (auction.submittedMask & (1n << BigInt(seat))) !== 0n);
    return expired || allBidsIn ? "requestAuction" : null;
  }
  return expired ? "endTurn" : null;
}

export async function scanRoomPage(start, last, inspect, schedule) {
  let cursor = start;
  // Bound concurrent RPC reads and checkpoint only contiguous closed rooms.
  for (let page = start; page <= last; page += 8n) {
    const count = Number(last - page < 7n ? last - page + 1n : 8n);
    const ids = Array.from({length:count}, (_, i) => page + BigInt(i));
    const rooms = await Promise.all(ids.map(inspect));
    await Promise.all(rooms.map((room, i) => room && schedule(ids[i], room)));
    for (const [index, id] of ids.entries()) {
      if (id !== cursor || rooms[index]) break;
      cursor++;
    }
  }
  return cursor;
}
