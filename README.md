# Private Airdrop Eligibility Checker

The **Private Airdrop Eligibility Checker** is a secure, user-centric tool designed to verify eligibility for airdrop claims without revealing your wallet address or associating it with social accounts. This revolutionary functionality is powered by **Zama's Fully Homomorphic Encryption (FHE) technology**, ensuring both privacy and security throughout the verification process. 

## The Challenge: Privacy in Web3

In the rapidly evolving landscape of Web3, privacy concerns are paramount. Users often face the dilemma of having to disclose sensitive information to validate their eligibility for various blockchain rewards, including airdrops. This requirement not only raises privacy issues but also exposes users to potential malicious activities. The inability to verify eligibility privately can deter participation and undermine trust in blockchain ecosystems.

## The FHE Solution

Our solution leverages Zama's state-of-the-art FHE libraries, including the **Concrete** and **zama-fhe SDK**, to create a comprehensive framework for verifying airdrop eligibility. By utilizing FHE, we can perform calculations on encrypted data without ever needing to decrypt it. This allows users to validate their eligibility without ever exposing their wallet addresses or linking them to their social profiles. 

The process is seamless: users simply input their information, and our system performs all necessary checks on encrypted snapshots, generating a privacy certificate confirming eligibility that maintains the confidentiality of their input data.

## Key Features

- **Encrypted Snapshot Database**: Securely stores user data without compromising privacy.
- **FHE Private Set Intersection**: Cross-reference eligibility data while keeping user identities confidential.
- **Privacy Certificate Generation**: Automatically issues certificates that validate eligibility without revealing personal information.
- **One-Click Anonymous Claiming**: Simplifies the process for users to claim their rewards without revealing sensitive data.

## Technology Stack

The Private Airdrop Eligibility Checker is built using the following technologies:

- **Zama FHE SDK**: Core component for implementing confidential computing.
- **Node.js**: A JavaScript runtime for building scalable network applications.
- **Hardhat**: A powerful Ethereum development environment for smart contract compilation and deployment.

## Directory Structure

Below is the structure of the project for better understanding:
Fhe_AirdropCheck/
│
├── contracts/
│   └── Fhe_AirdropCheck.sol
│
├── scripts/
│   └── deploy.js
│
├── test/
│   └── testFheAirdropCheck.js
│
├── package.json
├── hardhat.config.js
└── README.md

## Installation Guide

To set up the Private Airdrop Eligibility Checker locally, follow these instructions:

1. Ensure that you have **Node.js** installed on your machine. If not, download and install it from the official Node.js website.
2. Install **Hardhat** globally by running the following command in your terminal:bash
   npm install --global hardhat
3. Navigate to the project directory where you downloaded the project files.
4. Run the following command to install all dependencies, including Zama FHE libraries:bash
   npm install
   
*Please avoid using `git clone` or any repository URLs to obtain the project files.*

## Build & Run Guide

To compile, test, and run the Private Airdrop Eligibility Checker, execute the following commands:

1. **Compile the Smart Contract**:bash
   npx hardhat compile

2. **Run Tests** (make sure your local blockchain is running):bash
   npx hardhat test

3. **Deploy the Contract**:bash
   npx hardhat run scripts/deploy.js --network localhost

This will deploy the smart contract to your local Ethereum network, allowing you to interact with it directly.

## Example Usage

Here’s a simple code snippet to demonstrate how to check eligibility using the Private Airdrop Eligibility Checker:javascript
const { ethers } = require("hardhat");

async function main() {
    const AirdropChecker = await ethers.getContractFactory("Fhe_AirdropCheck");
    const checker = await AirdropChecker.deploy();
    await checker.deployed();

    console.log("Airdrop Eligibility Checker deployed to:", checker.address);

    // Example function to check eligibility (assuming data is already encrypted)
    const eligibility = await checker.checkEligibility(encryptedData);
    console.log("Eligibility Certificate:", eligibility);
}

main()
    .then(() => process.exit(0))
    .catch((error) => {
        console.error(error);
        process.exit(1);
    });

This script initializes the eligibility checker contract and demonstrates how to call the eligibility checking function.

## Acknowledgements

This project is **Powered by Zama**. We extend our heartfelt gratitude to the Zama team for their pioneering efforts in developing cutting-edge open-source tools that enable the creation of confidential blockchain applications. Their commitment to enhancing privacy and security in the Web3 space inspires us to push the boundaries of what is possible in decentralized systems.