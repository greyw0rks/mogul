/** @param {{origin:string, contract:string, address:string, room:string, expires:number}} intent */
export function quickIntent(intent) {
  return [
    "MOGUL Quick Play",
    "Start and advance this Sepolia match with three MOGUL bots.",
    `Origin: ${intent.origin}`,
    "Chain ID: 11155111",
    `Contract: ${intent.contract.toLowerCase()}`,
    `Player: ${intent.address.toLowerCase()}`,
    `Room: ${intent.room}`,
    `Expires: ${intent.expires}`
  ].join("\n");
}
