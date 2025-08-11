// scripts/deploy.js
const { ethers } = require('hardhat');
require('dotenv').config();

async function main() {
  const [signer] = await ethers.getSigners();
  const owner = signer.address;

  const points = process.env.POINTS_ADDRESS;
  const treasury = process.env.TREASURY || owner;

  if (!points) {
    throw new Error("POINTS_ADDRESS required in .env");
  }

  console.log('=== DEPLOY RAFFLE MANAGER ===');
  console.log('Deployer/Owner:', owner);
  console.log('Points token:', points);
  console.log('Treasury:', treasury);

  const Factory = await ethers.getContractFactory('RaffleManager');
  
  console.log('\nDeploying...');
  const r = await Factory.deploy(owner, points, treasury);
  await r.waitForDeployment();

  const addr = await r.getAddress();
  console.log('✅ RaffleManager deployed to:', addr);
  
  console.log('\n=== NEXT STEPS ===');
  console.log('1. Update .env with:', `RAFFLE_ADDRESS=${addr}`);
  console.log('2. Test the deployment:', 'npx hardhat run scripts/testRaffle.js --network baseSepolia');
  
  // Test basic functionality
  try {
    const owner_check = await r.owner();
    const nextId = await r.nextRaffleId();
    console.log('\n=== DEPLOYMENT VERIFICATION ===');
    console.log('Contract owner:', owner_check);
    console.log('Initial nextRaffleId:', nextId.toString());
    console.log('✅ Deployment successful!');
  } catch (e) {
    console.log('⚠️ Deployment verification failed:', e.message);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});