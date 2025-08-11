// scripts/depositPrize.debug.js
require("dotenv").config();
const hre = require("hardhat");
const { ethers } = hre;

async function main() {
  const {
    RAFFLE_ADDRESS,
    RAFFLE_ID,
    PRIZE_NFT,
    PRIZE_TOKEN_ID,
  } = process.env;

  // Validation
  const required = { RAFFLE_ADDRESS, RAFFLE_ID, PRIZE_NFT, PRIZE_TOKEN_ID };
  for (const [key, value] of Object.entries(required)) {
    if (value === undefined) throw new Error(`${key} env var is required`);
  }

  const signer = (await ethers.getSigners())[0];
  const me = signer.address;
  
  console.log("=== DEPOSIT PRIZE ===");
  console.log("Signer:", me);
  console.log("Raffle:", RAFFLE_ADDRESS);
  console.log("Raffle ID:", RAFFLE_ID);
  console.log("Prize NFT:", PRIZE_NFT);
  console.log("Token ID:", PRIZE_TOKEN_ID);

  const raffleAbi = require("../artifacts/contracts/RaffleManager.sol/RaffleManager.json").abi;
  const mgr = new ethers.Contract(RAFFLE_ADDRESS, raffleAbi, signer);

  const erc721Abi = [
    "function ownerOf(uint256) view returns (address)",
    "function getApproved(uint256) view returns (address)",
    "function isApprovedForAll(address,address) view returns (bool)",
    "function approve(address,uint256) external"
  ];
  const nft = new ethers.Contract(PRIZE_NFT, erc721Abi, signer);

  try {
    // Check raffle state first
    const raffleData = await mgr.raffles(BigInt(RAFFLE_ID));
    const prizeDeposited = Boolean(raffleData[10]);
    
    if (prizeDeposited) {
      console.log("✅ Prize already deposited!");
      return;
    }

    console.log("\n=== NFT OWNERSHIP CHECK ===");
    const owner = await nft.ownerOf(PRIZE_TOKEN_ID);
    const approved = await nft.getApproved(PRIZE_TOKEN_ID);
    const approvedForAll = await nft.isApprovedForAll(owner, RAFFLE_ADDRESS);

    console.log("NFT owner:", owner);
    console.log("Approved to:", approved);
    console.log("Approved for all:", approvedForAll);

    if (owner.toLowerCase() !== me.toLowerCase()) {
      throw new Error(`You don't own this NFT. Owner is: ${owner}`);
    }

    // Handle approval
    const needsApproval = approved.toLowerCase() !== RAFFLE_ADDRESS.toLowerCase() && !approvedForAll;
    
    if (needsApproval) {
      console.log("\nApproving NFT...");
      const txa = await nft.approve(RAFFLE_ADDRESS, PRIZE_TOKEN_ID);
      console.log("approve tx:", txa.hash);
      await txa.wait();
      console.log("✅ NFT approved");
    } else {
      console.log("✅ NFT already approved");
    }

    // Static call first
    try {
      console.log("\nTesting deposit with static call...");
      await mgr.depositPrize.staticCall(BigInt(RAFFLE_ID));
      console.log("Static call OK — sending tx…");
    } catch (e) {
      console.error("❌ Deposit would fail:", e?.shortMessage || e?.message);
      return;
    }

    const tx = await mgr.depositPrize(BigInt(RAFFLE_ID));
    console.log("depositPrize tx:", tx.hash);
    const rcpt = await tx.wait();
    console.log("✅ Prize deposited in block", rcpt.blockNumber);

    console.log("\n=== NEXT STEPS ===");
    console.log("Prize is ready! Users can now buy tickets:");
    console.log("npx hardhat run scripts/buyTickets.js --network baseSepolia");

  } catch (error) {
    console.error("❌ Error:", error.message);
    if (error.reason) console.error("Reason:", error.reason);
    process.exit(1);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});