// scripts/debugNFT.js - Check NFT ownership and raffle state
const { ethers } = require("hardhat");
require("dotenv").config();

async function main() {
  const RAFFLE_ADDRESS = process.env.RAFFLE_ADDRESS;
  const RAFFLE_ID = process.env.RAFFLE_ID;
  const PRIZE_NFT = process.env.PRIZE_NFT;
  const PRIZE_TOKEN_ID = process.env.PRIZE_TOKEN_ID;

  if (!RAFFLE_ADDRESS || !RAFFLE_ID || !PRIZE_NFT || !PRIZE_TOKEN_ID) {
    throw new Error("Missing required env vars");
  }

  const [signer] = await ethers.getSigners();
  
  console.log("=== NFT OWNERSHIP DEBUG ===");
  console.log("Your address:", signer.address);
  console.log("Raffle address:", RAFFLE_ADDRESS);
  console.log("NFT address:", PRIZE_NFT);
  console.log("Token ID:", PRIZE_TOKEN_ID);
  console.log("Raffle ID:", RAFFLE_ID);

  // NFT contract
  const erc721Abi = [
    "function ownerOf(uint256) view returns (address)",
    "function getApproved(uint256) view returns (address)",
    "function isApprovedForAll(address,address) view returns (bool)"
  ];
  const nft = new ethers.Contract(PRIZE_NFT, erc721Abi, signer);

  // Raffle contract
  const raffleAbi = require("../artifacts/contracts/RaffleManager.sol/RaffleManager.json").abi;
  const raffle = new ethers.Contract(RAFFLE_ADDRESS, raffleAbi, signer);

  try {
    console.log("\n=== NFT OWNERSHIP CHECK ===");
    const owner = await nft.ownerOf(PRIZE_TOKEN_ID);
    const approved = await nft.getApproved(PRIZE_TOKEN_ID);
    const approvedForAll = await nft.isApprovedForAll(owner, RAFFLE_ADDRESS);

    console.log("Current NFT owner:", owner);
    console.log("Approved to:", approved);
    console.log("Approved for all:", approvedForAll);
    console.log("Owner is you:", owner.toLowerCase() === signer.address.toLowerCase());
    console.log("Approved to raffle:", approved.toLowerCase() === RAFFLE_ADDRESS.toLowerCase());

    console.log("\n=== RAFFLE STATE CHECK ===");
    const raffleData = await raffle.raffles(RAFFLE_ID);
    
    console.log("Title:", raffleData[0]);
    console.log("Prize token (should match NFT):", raffleData[7]);
    console.log("Prize token ID (should match):", BigInt(raffleData[8]).toString());
    console.log("Prize deposited flag:", Boolean(raffleData[10]));
    console.log("Settled:", BigInt(raffleData[6]) !== 0n);

    console.log("\n=== ANALYSIS ===");
    
    // Check if the raffle contract thinks the prize is deposited
    const prizeDeposited = Boolean(raffleData[10]);
    
    if (prizeDeposited && owner.toLowerCase() === signer.address.toLowerCase()) {
      console.log("🚨 ISSUE FOUND:");
      console.log("   - Raffle contract thinks prize is deposited");
      console.log("   - But NFT is still in your wallet");
      console.log("   - This suggests the deposit transaction failed silently");
      console.log("   - Or there's a bug in the contract's deposit logic");
    } else if (!prizeDeposited && owner.toLowerCase() === signer.address.toLowerCase()) {
      console.log("✅ NORMAL STATE:");
      console.log("   - Prize not deposited yet");
      console.log("   - NFT still in your wallet");
      console.log("   - Need to actually deposit the prize");
    } else if (owner.toLowerCase() === RAFFLE_ADDRESS.toLowerCase()) {
      console.log("✅ CORRECTLY DEPOSITED:");
      console.log("   - NFT is now owned by the raffle contract");
      console.log("   - Prize successfully transferred");
    } else {
      console.log("❓ UNEXPECTED STATE:");
      console.log("   - NFT is owned by someone else:", owner);
    }

    // Suggest next steps
    console.log("\n=== RECOMMENDED ACTION ===");
    if (prizeDeposited && owner.toLowerCase() === signer.address.toLowerCase()) {
      console.log("The contract state is inconsistent. You may need to:");
      console.log("1. Check if there's a bug in your contract's depositPrize function");
      console.log("2. Or manually approve and call depositPrize again");
      console.log("3. Create a new raffle if this one is corrupted");
    } else if (!prizeDeposited) {
      console.log("Run the deposit command:");
      console.log("npx hardhat run scripts/depositPrize.debug.js --network baseSepolia");
    }

  } catch (error) {
    console.error("❌ Error:", error.message);
    if (error.reason) console.error("Reason:", error.reason);
  }
}

main().catch((e) => { console.error(e); process.exit(1); });