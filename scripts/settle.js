require("dotenv/config");
const { ethers, network } = require("hardhat");
const fs = require("fs");
const path = require("path");

async function main() {
  const RAFFLE_ADDRESS = process.env.RAFFLE_ADDRESS;
  const RAFFLE_ID_RAW = process.env.RAFFLE_ID;
  
  if (!RAFFLE_ADDRESS || !RAFFLE_ID_RAW) {
    throw new Error("RAFFLE_ADDRESS and RAFFLE_ID required in .env");
  }

  const raffleId = BigInt(RAFFLE_ID_RAW);

  // Load ABI from artifacts
  const artifactPath = path.join(
    __dirname, "..", "artifacts", "contracts", "RaffleManager.sol", "RaffleManager.json"
  );
  const { abi } = JSON.parse(fs.readFileSync(artifactPath, "utf8"));

  const [signer] = await ethers.getSigners();
  const rm = new ethers.Contract(RAFFLE_ADDRESS, abi, signer);

  console.log("=== SETTLE RAFFLE ===");
  console.log("Signer:", signer.address);
  console.log("Raffle ID:", raffleId.toString());

  try {
    // Get raffle state
    const r = await rm.raffles(raffleId);
    
    const endTime = BigInt(r[2]);
    const ticketsSold = BigInt(r[4]);
    const settled = BigInt(r[6]) !== 0n;
    const prizeDeposited = Boolean(r[10]);

    const nowSec = BigInt(Math.floor(Date.now() / 1000));

    console.log("\n=== RAFFLE STATE ===");
    console.log("End time:", endTime.toString(), `(${new Date(Number(endTime) * 1000).toISOString()})`);
    console.log("Now:", nowSec.toString(), `(${new Date(Number(nowSec) * 1000).toISOString()})`);
    console.log("Tickets sold:", ticketsSold.toString());
    console.log("Settled:", settled);
    console.log("Prize deposited:", prizeDeposited);

    // Validation checks
    if (settled) {
      console.log("⚠️ Already settled/cancelled.");
      return;
    }
    if (nowSec < endTime) {
      const secsLeft = endTime - nowSec;
      console.log(`❌ Too early to settle. Wait ${secsLeft} seconds (${Math.ceil(Number(secsLeft) / 60)} minutes)`);
      return;
    }
    if (!prizeDeposited) {
      console.log("❌ Prize not deposited");
      return;
    }
    if (ticketsSold === 0n) {
      console.log("❌ No tickets sold - use cancelIfNoTickets instead");
      console.log("Run: npx hardhat run scripts/cancelIfNoTickets.js --network baseSepolia");
      return;
    }

    // Determine which settle function to use
    let useStringSalt = false;
    let useBytes32Salt = false;
    
    try {
      rm.interface.getFunction("settle(uint256,string)");
      useStringSalt = true;
      console.log("Using settle(uint256,string)");
    } catch {
      try {
        rm.interface.getFunction("settle(uint256,bytes32)");
        useBytes32Salt = true;
        console.log("Using settle(uint256,bytes32)");
      } catch {
        throw new Error("No compatible settle function found in ABI");
      }
    }

    // Create appropriate salt
    let salt;
    if (useStringSalt) {
      salt = `${signer.address}-${raffleId}-${nowSec}-${network.name}`;
      console.log("Salt (string):", salt);
    } else {
      salt = ethers.keccak256(
        ethers.solidityPacked(
          ["address", "uint256", "uint256", "string"],
          [signer.address, raffleId, nowSec, network.name]
        )
      );
      console.log("Salt (bytes32):", salt);
    }

    // Static call first to check for revert reasons
    try {
      console.log("\nTesting with static call...");
      await rm.settle.staticCall(raffleId, salt);
      console.log("Static call OK - proceeding with settle...");
    } catch (e) {
      console.error("❌ Settle would fail:", e.reason || e.message);
      return;
    }

    console.log("Sending settle transaction...");
    const tx = await rm.settle(raffleId, salt);
    console.log("tx:", tx.hash);
    
    const rcpt = await tx.wait();
    console.log(`✅ settled in block ${rcpt.blockNumber}`);

    // Try to get winner info
    try {
      const updatedRaffle = await rm.raffles(raffleId);
      const winner = updatedRaffle[12];
      console.log("Winner:", winner);
    } catch {
      console.log("Could not retrieve winner immediately");
    }

  } catch (error) {
    console.error("❌ Error:", error.message);
    if (error.reason) console.error("Reason:", error.reason);
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});