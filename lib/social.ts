import { chainContract, roomContract, roomQuery, sepoliaReader, SOCIAL_CONTRACT, type RoomMode } from "./chain";
import { getCity } from "./board";

export const contactStatus = {sent:1,incoming:2,friend:3} as const;
export type Contact = {wallet:string;status:number};
type StoredInvite = {host:string;game:string;room:bigint;dismissed:boolean};
const lobbyModes:RoomMode[] = ["","lending","market","cities"];

export function socialLobby(mode:RoomMode) {
  return lobbyModes.includes(mode);
}

async function readPages<T>(request:(cursor:bigint)=>Promise<[T[],bigint]>) {
  let cursor = 0n;
  const entries:T[] = [];
  do {
    const [page,next] = await request(cursor);
    entries.push(...page);
    cursor = next;
  } while (cursor!==0n);
  return entries;
}

async function inviteView(invite:StoredInvite, id:bigint, account:string, blockTag:number) {
  const {host,game,room} = invite;
  const mode = lobbyModes.find(candidate=>roomContract(candidate).toLowerCase()===game.toLowerCase());
  const base = {id,host,room,city:"Sepolia match",status:"Unavailable",href:""};
  if (mode===undefined) return base;
  const contract = chainContract(roomContract(mode));
  try {
    const [view,city] = await Promise.all([
      contract.viewMatch(room,{blockTag}),
      mode==="cities"?contract.cityOf(room,{blockTag}):0
    ]);
    const joined = view.players.some((player:string)=>player.toLowerCase()===account.toLowerCase());
    const open = view.phase===0n&&view.seats<4n;
    return {...base,city:getCity(Number(city)).name,
      status:joined?"Joined":open?"Open":"Room closed",
      href:joined||open?`/app/lobby?${roomQuery(room,mode)}`:""};
  } catch {
    return base;
  }
}

export async function readCommunity(account:string) {
  const social = chainContract(SOCIAL_CONTRACT);
  const blockTag = await sepoliaReader.getBlockNumber();
  const [contacts,received] = await Promise.all([
    readPages<Contact>(cursor=>social.friendPage(account,cursor,{blockTag})),
    readPages<StoredInvite>(cursor=>social.invitePage(account,cursor,{blockTag}))
  ]);
  const active = received.map((invite,id)=>({invite,id:BigInt(id)})).filter(({invite})=>!invite.dismissed).reverse();
  const invites = [];
  for (let offset=0;offset<active.length;offset+=8) {
    const group = active.slice(offset,offset+8);
    invites.push(...await Promise.all(group.map(({invite,id})=>inviteView(invite,id,account,blockTag))));
  }
  return {contacts,invites};
}

export async function readLobbyFriends(account:string, game:string, room:bigint) {
  const social = chainContract(SOCIAL_CONTRACT);
  const blockTag = await sepoliaReader.getBlockNumber();
  const friends = (await readPages<Contact>(cursor=>social.friendPage(account,cursor,{blockTag})))
    .filter(contact=>Number(contact.status)===contactStatus.friend);
  const entries = [];
  for (let offset=0;offset<friends.length;offset+=12) {
    const group = friends.slice(offset,offset+12);
    entries.push(...await Promise.all(group.map(async ({wallet})=>(
      {wallet,invited:Boolean(await social.invited(wallet,game,room,{blockTag}))}
    ))));
  }
  return entries;
}
