export const START_CASH = 3500;
export const ROUNDS = 8;
export const COLORS = ["#8052ed", "#eb7c63", "#169c83", "#397fc9"];
export const DISTRICTS = [
  { name: "Riverside", color: "#4ac7be", land: "#c3f2df" },
  { name: "Market Quarter", color: "#ed829e", land: "#f9c8d7" },
  { name: "Skyline", color: "#8974e9", land: "#e0d7ff" },
  { name: "Harbour", color: "#539ddd", land: "#c7e3ff" }
];
const names = [
  "Headquarters", "Willow Row", "Juniper Court", "Riverside Plaza", "Glasshouse Lofts", "City Grant",
  "Paper Lantern Market", "Saffron Arcade", "Orchard Exchange", "Tax Office", "Foundry Lane", "Cobalt Works",
  "Vertex Labs", "Free Zone", "Emerald Tower", "Aster Hotel", "Meridian Centre", "City Dividend",
  "Harbour Station", "Beacon Point", "Marina Terraces", "Port Authority", "Oceanview Hotel", "Crown Terminal"
];
const specials: Record<number, number> = { 0: 0, 5: 250, 9: -180, 13: 0, 17: 180, 21: -150 };
export const TILES = names.map((name, id) => {
  const property = !(id in specials);
  const price = property ? 300 + 55 * id : 0;
  return { id, name, property, price, rent: Math.floor(price / 5), district: Math.floor(id / 6), bonus: specials[id] ?? 0 };
});
export const cash = (value: number | bigint) => "M$ " + new Intl.NumberFormat("en-US").format(value);
export const upgradeCost = (id: number, level: number) => Math.floor(TILES[id].price / 2) * (level + 1);
export const propertyValue = (id: number, level: number) => TILES[id].price + Math.floor(TILES[id].price / 2) * level;
export const tileRent = (id: number, level: number) => TILES[id].rent * (level + 1);
