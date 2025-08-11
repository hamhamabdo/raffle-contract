// scripts/claim.js
require("dotenv/config");
const { ethers } = require("hardhat");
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

  console.log("=== CLAIM PRIZE ===");
  console.log("Signer:", signer.address);
  console.log("Raffle ID:", raffleId.toString());

  try {
    // Get raffle state
    const r = await rm.raffles(raffleId);

    const settled = BigInt(r[6]) !== 0n;
    const prizeDeposited = Boolean(r[10]);
    const prizeClaimed = Boolean(r[11]);
    const winner = String(r[12]).toLowerCase();

    console.log("\n=== RAFFLE STATE ===");
    console.log("Settled:", settled);
    console.log("Prize deposited:", prizeDeposited);
    console.log("Prize claimed:", prizeClaimed);
    console.log("Winner:", winner);
    console.log("Your address:", signer.address.toLowerCase());

    // Validation checks
    if (!settled) {
      console.log("❌ Not settled yet. Run settle first.");
      console.log("Run: npx hardhat run scripts/settle.js --network baseSepolia");
      return;
    }
    if (!prizeDeposited) {
      console.log("❌ Prize not deposited.");
      return;
    }
    if (prizeClaimed) {
      console.log("✅ Prize already claimed.");
      return;
    }
    if (winner === "0x0000000000000000000000000000000000000000") {
      console.log("❌ No winner recorded (possibly cancelled).");
      return;
    }
    if (winner !== signer.address.toLowerCase()) {
      console.log("❌ You are not the winner.");
      console.log("Winner is:", winner);
      return;
    }

    console.log("✅ You are the winner! Proceeding to claim...");

    // Determine which claim function to use
    let useWithAddr = false;
    try {
      rm.interface.getFunction("claim(uint256)");
      console.log("Using claim(uint256)");
    } catch {
      try {
        rm.interface.getFunction("claim(uint256,address)");
        useWithAddr = true;
        console.log("Using claim(uint256,address)");
      } catch {
        throw new Error("No compatible claim function found in ABI");
      }
    }

    // Static call first to check for revert reasons
    try {
      console.log("Testing with static call...");
      if (useWithAddr) {
        await rm.staticCall.claim(raffleId, signer.address);
      } else {
        await rm.staticCall.claim(raffleId);
      }
      console.log("Static call OK - proceeding with claim...");
    } catch (e) {
      console.error("❌ Claim would fail:", e?.errorName || e?.reason || e?.message);
      return;
    }

    // Send transaction
    console.log("Sending claim transaction...");
    const tx = useWithAddr
      ? await rm.claim(raffleId, signer.address)
      : await rm.claim(raffleId);

    console.log("tx:", tx.hash);
    const rcpt = await tx.wait();
    console.log(`✅ Prize claimed in block ${rcpt.blockNumber}`);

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