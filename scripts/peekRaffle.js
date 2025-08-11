// scripts/peekRaffle.js
const { ethers } = require("hardhat");
require("dotenv").config();

async function main() {
  const RAFFLE = process.env.RAFFLE_ADDRESS;
  const ID = BigInt(process.env.RAFFLE_ID ?? "0");

  if (!RAFFLE) throw new Error("RAFFLE_ADDRESS required in .env");

  const abi = require("../artifacts/contracts/RaffleManager.sol/RaffleManager.json").abi;
  const R = new ethers.Contract(RAFFLE, abi, (await ethers.getSigners())[0]);

  console.log("=== RAFFLE PEEK ===");
  console.log("Raffle Address:", RAFFLE);
  console.log("Raffle ID:", ID.toString());

  try {
    // Get raw struct data
    const raw = await R.raffles(ID);
    console.log("\n=== RAW STRUCT DATA ===");
    console.log("raffles(id) raw:", raw);

    // Try raffleBasic if it exists
    try {
      const info = await R.raffleBasic(ID);
      console.log("\n=== RAFFLE BASIC VIEW ===");
      console.log("raffleBasic tuple:", info);
    } catch (e) {
      console.log("\nraffleBasic view not available or failed");
    }

    // Decode the main fields we care about
    console.log("\n=== DECODED FIELDS ===");
    const decoded = {
      title: raw[0],
      image: raw[1] || "(none)",
      endTime: BigInt(raw[2]),
      maxTickets: BigInt(raw[3]),
      ticketsSold: BigInt(raw[4]),
      ticketPrice: BigInt(raw[5]),
      settled: BigInt(raw[6]) !== 0n,
      prizeToken: raw[7],
      prizeTokenId: BigInt(raw[8]),
      ptype: BigInt(raw[9]),
      prizeDeposited: Boolean(raw[10]),
      prizeClaimed: Boolean(raw[11]),
      winner: raw[12],
      walletCap: BigInt(raw[13])
    };

    Object.entries(decoded).forEach(([key, value]) => {
      if (typeof value === 'bigint') {
        console.log(`${key}: ${value.toString()}`);
      } else {
        console.log(`${key}: ${value}`);
      }
    });

    // Time analysis
    const now = BigInt(Math.floor(Date.now() / 1000));
    const secsLeft = decoded.endTime > now ? decoded.endTime - now : 0n;
    
    console.log("\n=== TIME INFO ===");
    console.log("Current time:", now.toString());
    console.log("End time:", decoded.endTime.toString());
    console.log("Seconds left:", secsLeft.toString());
    console.log("Status:", secsLeft > 0n ? "ACTIVE" : "ENDED");
    console.log("End date:", new Date(Number(decoded.endTime) * 1000).toISOString());

    // Show constants if available
    try {
      const PRIZE_ERC721 = await R.PRIZE_ERC721();
      console.log("\n=== CONSTANTS ===");
      console.log("PRIZE_ERC721 constant:", PRIZE_ERC721.toString());
    } catch {
      console.log("\nPRIZE_ERC721 constant not available");
    }

  } catch (error) {
    console.error("❌ Error:", error.message);
    if (error.reason) console.error("Reason:", error.reason);
    process.exit(1);
  }
}

main().catch((e) => { console.error(e); process.exit(1); });