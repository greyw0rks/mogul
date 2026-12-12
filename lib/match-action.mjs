export function matchActionDomain(relay) {
  return {name:"MOGUL Sepolia",version:"1",chainId:11155111,verifyingContract:relay};
}

export const matchActionTypes={
  MatchAction:[
    {name:"player",type:"address"},
    {name:"target",type:"address"},
    {name:"inputHash",type:"bytes32"},
    {name:"nonce",type:"uint256"},
    {name:"deadline",type:"uint64"}
  ]
};
