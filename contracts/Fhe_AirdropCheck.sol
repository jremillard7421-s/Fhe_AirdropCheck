pragma solidity ^0.8.24;

import { FHE, euint32, externalEuint32 } from "@fhevm/solidity/lib/FHE.sol";
import { ZamaEthereumConfig } from "@fhevm/solidity/config/ZamaConfig.sol";

contract Fhe_AirdropCheck is ZamaEthereumConfig {
    
    // Struct to store encrypted airdrop eligibility data
    struct AirdropData {
        euint32 encryptedEligibility;  // Encrypted eligibility status
        uint256 snapshotBlock;         // Block number for snapshot
        address creator;               // Address that created the data
        uint256 timestamp;             // Creation timestamp
        bool isVerified;               // Verification status
    }
    
    // Mapping to store airdrop data by user ID
    mapping(string => AirdropData) public airdropData;
    
    // Array to store all user IDs
    string[] public userIds;
    
    // Events for data creation and verification
    event AirdropDataCreated(string indexed userId, address indexed creator);
    event EligibilityVerified(string indexed userId);
    
    constructor() ZamaEthereumConfig() {
    }
    
    // Function to create encrypted airdrop eligibility data
    function createAirdropData(
        string calldata userId,
        externalEuint32 encryptedEligibility,
        bytes calldata inputProof,
        uint256 snapshotBlock
    ) external {
        // Check if data already exists for this user ID
        require(bytes(airdropData[userId].creator).length == 0, "Data already exists");
        
        // Validate the encrypted input
        require(FHE.isInitialized(FHE.fromExternal(encryptedEligibility, inputProof)), "Invalid encrypted input");
        
        // Store the airdrop data
        airdropData[userId] = AirdropData({
            encryptedEligibility: FHE.fromExternal(encryptedEligibility, inputProof),
            snapshotBlock: snapshotBlock,
            creator: msg.sender,
            timestamp: block.timestamp,
            isVerified: false
        });
        
        // Allow this contract to use the encrypted data
        FHE.allowThis(airdropData[userId].encryptedEligibility);
        
        // Make the encrypted data publicly decryptable
        FHE.makePubliclyDecryptable(airdropData[userId].encryptedEligibility);
        
        // Add user ID to the array
        userIds.push(userId);
        
        // Emit event for data creation
        emit AirdropDataCreated(userId, msg.sender);
    }
    
    // Function to verify the decryption of eligibility data
    function verifyEligibility(
        string calldata userId, 
        bytes memory abiEncodedEligibility,
        bytes memory decryptionProof
    ) external {
        // Check if data exists for this user ID
        require(bytes(airdropData[userId].creator).length > 0, "Data does not exist");
        // Check if data is already verified
        require(!airdropData[userId].isVerified, "Data already verified");
        
        // Prepare ciphertexts for verification
        bytes32[] memory cts = new bytes32[](1);
        cts[0] = FHE.toBytes32(airdropData[userId].encryptedEligibility);
        
        // Verify the decryption proof
        FHE.checkSignatures(cts, abiEncodedEligibility, decryptionProof);
        
        // Mark data as verified
        airdropData[userId].isVerified = true;
        
        // Emit event for verification
        emit EligibilityVerified(userId);
    }
    
    // Function to get encrypted eligibility data for a user
    function getEncryptedEligibility(string calldata userId) external view returns (euint32) {
        // Check if data exists for this user ID
        require(bytes(airdropData[userId].creator).length > 0, "Data does not exist");
        return airdropData[userId].encryptedEligibility;
    }
    
    // Function to get airdrop data for a user
    function getAirdropData(string calldata userId) external view returns (
        uint256 snapshotBlock,
        address creator,
        uint256 timestamp,
        bool isVerified
    ) {
        // Check if data exists for this user ID
        require(bytes(airdropData[userId].creator).length > 0, "Data does not exist");
        AirdropData storage data = airdropData[userId];
        
        return (
            data.snapshotBlock,
            data.creator,
            data.timestamp,
            data.isVerified
        );
    }
    
    // Function to get all user IDs
    function getAllUserIds() external view returns (string[] memory) {
        return userIds;
    }
    
    // Function to check if the contract is available
    function isAvailable() public pure returns (bool) {
        return true;
    }
}