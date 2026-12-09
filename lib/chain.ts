import { BrowserProvider, Contract, JsonRpcProvider, hexlify, isAddress, ZeroAddress, type Eip1193Provider, type TransactionReceipt } from "ethers";
import abi from "./mogul.abi.json";

export const SEPOLIA = 11155111;
export const RPC = process.env.NEXT_PUBLIC_SEPOLIA_RPC_URL || "https://ethereum-sepolia-rpc.publicnode.com";
const bundled = process.env.NEXT_PUBLIC_MOGUL_ADDRESS || "";
export const CONTRACT = isAddress(bundled) && bundled !== ZeroAddress ? bundled : "";
const quickBundled = process.env.NEXT_PUBLIC_MOGUL_QUICK_WAIT_ADDRESS || "";
export const QUICK_WAIT_CONTRACT = isAddress(quickBundled) && quickBundled !== ZeroAddress ? quickBundled : "";
const timedBundled = process.env.NEXT_PUBLIC_MOGUL_QUICK_TIMED_ADDRESS || "";
export const QUICK_TIMED_CONTRACT = isAddress(timedBundled) && timedBundled !== ZeroAddress ? timedBundled : "";
export type QuickMode = "" | "1" | "2";
export const roomContract = (mode: QuickMode) => mode==="2" ? QUICK_TIMED_CONTRACT : mode==="1" ? QUICK_WAIT_CONTRACT : CONTRACT;
export const roomQuery = (id: bigint, mode: QuickMode) => `room=${id}${mode?`&quick=${mode}`:""}`;
export const ACTIVE_ROOM_MODE_KEY = "mogul-online-room-mode";
export const ACTIVE_ROOM_KEY = "mogul-online-room";
const reader = new JsonRpcProvider(RPC, SEPOLIA, { staticNetwork: true });

type Wallet = Eip1193Provider & { on?: (event: string, listener: () => void) => void; removeListener?: (event: string, listener: () => void) => void };
export const wallet = () => (window as Window & {ethereum?:Wallet}).ethereum;

export async function connectWallet() {
  const injected = wallet();
  if (!injected) throw new Error("Open MOGUL in a browser with an Ethereum wallet.");
  await injected.request({method:"eth_requestAccounts"});
  await injected.request({method:"wallet_switchEthereumChain",params:[{chainId:"0xaa36a7"}]});
}
export function chainContract(target = CONTRACT) {
  if (!target) throw new Error("A Sepolia contract has not been configured for this build.");
  return new Contract(target,abi,reader);
}

export async function writeAt(target: string, name: string, ...args: unknown[]): Promise<TransactionReceipt> {
  const injected = wallet();
  if (!injected) throw new Error("Connect an Ethereum wallet first.");
  const provider = new BrowserProvider(injected);
  if (Number((await provider.getNetwork()).chainId)!==SEPOLIA) throw new Error("Switch your wallet to Sepolia.");
  const contract = new Contract(target,abi,await provider.getSigner());
  const receipt = await (await contract.getFunction(name)(...args)).wait();
  if (!receipt) throw new Error("The transaction is still unconfirmed.");
  return receipt as TransactionReceipt;
}

export const write = (name: string, ...args: unknown[]) => writeAt(CONTRACT,name,...args);

export async function connectedAddress() {
  const injected = wallet();
  if (!injected) return "";
  const [accounts, chain] = await Promise.all([injected.request({method:"eth_accounts"}),injected.request({method:"eth_chainId"})]);
  return Number(chain)===SEPOLIA ? ((accounts as string[])[0] || "") : "";
}

async function setupRelayer() {
  const { createInstance, initSDK, SepoliaConfig } = await import("@zama-fhe/relayer-sdk/web");
  await initSDK({thread:1});
  return createInstance({...SepoliaConfig, network:RPC});
}

let relayer: ReturnType<typeof setupRelayer> | undefined;
function getRelayer() {
  relayer ??= setupRelayer().catch(error => { relayer=undefined; throw error; });
  return relayer;
}

export async function seal(address: string, amount: number, target = CONTRACT) {
  if (!Number.isSafeInteger(amount) || amount < 0 || amount > 0xffffffff) throw new Error("Enter a valid whole number of Mogul Cash.");
  const input = (await getRelayer()).createEncryptedInput(target,address);
  input.add32(amount);
  const encrypted = await input.encrypt();
  return [hexlify(encrypted.handles[0]),hexlify(encrypted.inputProof)] as const;
}

export async function reveal(handle: string, address: string, target = CONTRACT): Promise<bigint> {
  const injected = wallet();
  if (!injected) throw new Error("Connect an Ethereum wallet first.");
  const sdk = await getRelayer();
  const keys = sdk.generateKeypair();
  const block = await reader.getBlock("latest");
  if (!block) throw new Error("Could not read Sepolia time. Try opening the vault again.");
  const issued = block.timestamp - 60;
  const days = 1;
  const authorization = sdk.createEIP712(keys.publicKey,[target],issued,days);
  const signer = await new BrowserProvider(injected).getSigner(address);
  const signature = await signer.signTypedData(authorization.domain,
    {UserDecryptRequestVerification:[...authorization.types.UserDecryptRequestVerification]},authorization.message);
  const result = await sdk.userDecrypt([{handle, contractAddress:target}],keys.privateKey,keys.publicKey,
    signature,[target],address,issued,days);
  const value = result[handle as keyof typeof result];
  if (typeof value !== "bigint") throw new Error("The relayer did not return a balance or price for this wallet.");
  return value;
}

export async function verifyRoom(room: bigint, handle: string, target = CONTRACT) {
  const result = await (await getRelayer()).publicDecrypt([handle]);
  return writeAt(target,"resolve",room,result.abiEncodedClearValues,result.decryptionProof);
}

export function readRoom(value: string | null) {
  return value && /^[1-9]\d{0,19}$/.test(value) ? BigInt(value) : null;
}

export async function fetchRoom(id: bigint, address: string, dealPage: number | null, target = CONTRACT) {
  const contract = chainContract(target);
  const blockTag = await reader.getBlockNumber();
  const at = {blockTag};
  const [view, job] = await Promise.all([contract.viewMatch(id,at),contract.pendingJob(id,at)]);
  const phase = Number(view.phase);
  const players = Array.from(view.players) as string[];
  const seat = address ? players.findIndex(p=>p.toLowerCase()===address.toLowerCase()) : -1;
  const [auction, triedPurchase, score, ids, ownHandle] = await Promise.all([
    phase===4 ? contract.viewAuction(id,at) : null,
    phase===2 ? contract.purchaseAttempted(id,at) : false,
    phase===5 ? contract.scoringProgress(id,at) : 0,
    dealPage===null ? [] : contract.recentDeals(id,dealPage,at),
    seat<0 ? undefined : contract.viewBalance(id,seat+1,at) as Promise<string>
  ]);
  const balanceHandles = players.map((_,i)=>i===seat ? ownHandle : undefined);
  const deals = await Promise.all((Array.from(ids) as bigint[]).map(async dealId => {
    const d = await contract.viewDeal(dealId,at);
    return {id:dealId,seller:Number(d.seller)-1,buyer:Number(d.buyer)-1,tile:Number(d.tile),expires:Number(d.expires),state:Number(d.state),handle:d.price as string};
  }));
  return {
    players, positions:Array.from(view.positions,Number),
    bankrupt:Array.from(view.bankrupt) as boolean[], owners:Array.from(view.owners,value=>Number(value)-1),
    levels:Array.from(view.levels,Number), seats:Number(view.seats), turn:Number(view.turn)-1,
    turns:Number(view.turns), winner:Number(view.winner)-1, dice:Number(view.lastDice), phase:Number(view.phase),
    deadline:Number(view.deadline), job:Number(job.kind), jobHandle:job.handle as string,
    auction:{tile:Number(auction?.tile ?? 0), mask:Number(auction?.submittedMask ?? 0), resolved:Boolean(auction?.resolved),
      winner:Number(auction?.winner ?? 0)-1, refunds:Number(auction?.refundCursor ?? 0)},
    triedPurchase:Boolean(triedPurchase), score:Number(score), deals, balanceHandles
  };
}
export type Room = Awaited<ReturnType<typeof fetchRoom>>;
export const shortAddress = (address: string) => address.slice(0,6) + "…" + address.slice(-4);
export function describe(error: unknown) {
  const err = error as { code?: string | number; shortMessage?: string; message?: string };
  if (err.code==="ACTION_REJECTED" || err.code===4001) return "You declined the wallet request.";
  if (err.code==="CALL_EXCEPTION") return "The contract rejected this action. The room may have advanced, or the action is unavailable.";
  if (err.code==="INSUFFICIENT_FUNDS") return "This wallet needs Sepolia ETH for gas.";
  return err.shortMessage || err.message || "Something went wrong. Try again.";
}
