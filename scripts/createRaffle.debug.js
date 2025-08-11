// scripts/createRaffle.debug.js
require("dotenv").config();
const hre = require("hardhat");
const { ethers } = hre;

async function main() {
  const {
    RAFFLE_ADDRESS,
    TITLE,
    IMAGE,
    MINS,
    MAX_TICKETS,
    WALLET_CAP,
    TICKET_POINTS,
    PRIZE_NFT,
    PRIZE_TOKEN_ID,
  } = process.env;

  // Validation
  const required = {
    RAFFLE_ADDRESS, TITLE, MINS, MAX_TICKETS, WALLET_CAP, 
    TICKET_POINTS, PRIZE_NFT, PRIZE_TOKEN_ID
  };
  
  for (const [key, value] of Object.entries(required)) {
    if (!value) throw new Error(`${key} env var is required`);
  }

  const signer = (await ethers.getSigners())[0];
  console.log("=== CREATE RAFFLE ===");
  console.log("Using signer:", signer.address);
  console.log("RaffleManager:", RAFFLE_ADDRESS);

  const abi = require("../artifacts/contracts/RaffleManager.sol/RaffleManager.json").abi;
  const mgr = new ethers.Contract(RAFFLE_ADDRESS, abi, signer);

  try {
    const beforeNextId = await mgr.nextRaffleId();
    console.log("nextRaffleId (before):", beforeNextId.toString());

    const seconds = Number(MINS) * 60;
    const end = BigInt(Math.floor(Date.now() / 1000) + seconds);
    const maxTickets = BigInt(parseInt(MAX_TICKETS, 10));
    const walletCap = BigInt(parseInt(WALLET_CAP, 10));
    
    // Validation checks
    if (walletCap <= 0n) throw new Error("WALLET_CAP must be >= 1");
    if (walletCap > maxTickets) throw new Error("WALLET_CAP cannot be > MAX_TICKETS");

    // Price in wei (assuming 18 decimals for points token)
    const price = ethers.parseUnits(String(TICKET_POINTS), 18);
    const prizeNft = PRIZE_NFT;
    const prizeTokenId = BigInt(parseInt(PRIZE_TOKEN_ID, 10));

    const args = [
      String(TITLE),            // string title
      String(IMAGE ?? ""),      // string image
      end,                      // uint64 endTime
      maxTickets,               // uint32 maxTickets
      walletCap,                // uint32 walletCap
      price,                    // uint256 ticketPrice
      prizeNft,                 // address prizeNft
      prizeTokenId,             // uint256 prizeTokenId
    ];

    console.log("\n=== RAFFLE PARAMETERS ===");
    console.log("Title:", args[0]);
    console.log("Image:", args[1] || "(none)");
    console.log("End time:", args[2].toString(), `(${new Date(Number(args[2]) * 1000).toISOString()})`);
    console.log("Max tickets:", args[3].toString());
    console.log("Wallet cap:", args[4].toString());
    console.log("Ticket price:", args[5].toString(), "wei");
    console.log("Prize NFT:", args[6]);
    console.log("Prize token ID:", args[7].toString());

    // Static call first to catch any revert reasons
    try {
      await mgr.createRaffleERC721.staticCall(...args);
      console.log("Static call OK — sending tx…");
    } catch (e) {
      console.error("❌ Create would fail:", e.reason || e.message);
      return;
    }

    const tx = await mgr.createRaffleERC721(...args);
    console.log("Tx hash:", tx.hash);
    const rcpt = await tx.wait();
    console.log("Mined in block:", rcpt.blockNumber);

    const afterNextId = await mgr.nextRaffleId();
    console.log("nextRaffleId (after):", afterNextId.toString());
    const createdId = afterNextId - 1n;
    console.log("✅ Raffle created with ID:", createdId.toString());
    
    console.log("\n=== NEXT STEPS ===");
    console.log("1. Set RAFFLE_ID:", `set RAFFLE_ID=${createdId}`);
    console.log("2. Deposit prize:", "npx hardhat run scripts/depositPrize.debug.js --network baseSepolia");

  } catch (error) {
    console.error("❌ Error:", error.message);
    if (error.reason) console.error("Reason:", error.reason);
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});