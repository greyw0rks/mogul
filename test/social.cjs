const assert=require("node:assert/strict");
const {ethers}=require("hardhat");

describe("Wallet friends and match invitations",function(){
  this.timeout(120000);
  let game,social,host,friend,other,guest;

  beforeEach(async()=>{
    [host,friend,other,guest]=await ethers.getSigners();
    game=await ethers.deployContract("CityMogul");
    await game.waitForDeployment();
    social=await ethers.deployContract("MogulSocial",[ethers.ZeroAddress,[await game.getAddress()]]);
    await social.waitForDeployment();
  });

  async function contacts(wallet){
    const [page]=await social.friendPage(wallet.address,0);
    return page.map(entry=>[entry.wallet,Number(entry.status)]);
  }

  it("requires the recipient’s consent and keeps both wallet lists consistent",async()=>{
    await assert.rejects(social.requestFriend(host.address));
    await assert.rejects(social.requestFriend(ethers.ZeroAddress));
    await (await social.requestFriend(friend.address)).wait();
    await (await social.requestFriend(other.address)).wait();
    assert.deepEqual(await contacts(host),[[friend.address,1],[other.address,1]]);
    assert.deepEqual(await contacts(friend),[[host.address,2]]);
    await assert.rejects(social.connect(friend).requestFriend(host.address));
    await assert.rejects(social.respondFriend(friend.address,true));
    await assert.rejects(social.connect(friend).removeFriend(host.address));
    await (await social.connect(friend).respondFriend(host.address,true)).wait();
    assert.deepEqual(await contacts(friend),[[host.address,3]]);
    await (await social.connect(friend).removeFriend(host.address)).wait();
    assert.deepEqual(await contacts(host),[[other.address,1]]);
    await (await social.connect(other).respondFriend(host.address,false)).wait();
    assert.deepEqual(await contacts(host),[]);
    await (await social.connect(other).requestFriend(host.address)).wait();
    assert.deepEqual(await contacts(host),[[other.address,2]]);
    await (await social.connect(other).removeFriend(host.address)).wait();
    assert.deepEqual(await contacts(other),[]);
    assert.deepEqual(await contacts(host),[]);
  });

  it("allows one invite per friend in a hosted normal lobby and keeps invites scoped to the recipient",async()=>{
    const target=await game.getAddress();
    await (await game.createCityMatch(1)).wait();
    await assert.rejects(social.sendInvite(friend.address,target,1));
    await (await social.requestFriend(friend.address)).wait();
    await assert.rejects(social.sendInvite(friend.address,target,1));
    await (await social.connect(friend).respondFriend(host.address,true)).wait();
    await assert.rejects(social.connect(friend).sendInvite(host.address,target,1));
    await assert.rejects(social.sendInvite(friend.address,other.address,1));
    await assert.rejects(social.sendInvite(friend.address,target,6));

    await (await game.createCityQuickMatch(2,[friend.address,other.address,guest.address])).wait();
    await assert.rejects(social.sendInvite(friend.address,target,2));
    await (await social.sendInvite(friend.address,target,1)).wait();
    await assert.rejects(social.sendInvite(friend.address,target,1));
    const [received,next]=await social.invitePage(friend.address,0);
    assert.equal(next,0n);
    assert.deepEqual([...received[0]],[host.address,target,1n,false]);
    assert.equal((await social.invitePage(other.address,0))[0].length,0);
    await assert.rejects(social.connect(other).dismissInvite(0));
    await (await social.connect(friend).dismissInvite(0)).wait();
    assert.equal((await social.invitePage(friend.address,0))[0][0].dismissed,true);
    assert.equal(await social.invited(friend.address,target,1),true);

    for(const entrant of [friend,other,guest]) await (await game.connect(entrant).joinMatch(1)).wait();
    await (await social.requestFriend(guest.address)).wait();
    await (await social.connect(guest).respondFriend(host.address,true)).wait();
    await assert.rejects(social.sendInvite(guest.address,target,1));
    await (await game.createCityMatch(0)).wait();
    await (await game.connect(guest).joinMatch(3)).wait();
    await assert.rejects(social.sendInvite(guest.address,target,3));
  });
});
