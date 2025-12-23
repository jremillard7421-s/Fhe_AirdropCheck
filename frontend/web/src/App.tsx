import { ConnectButton } from '@rainbow-me/rainbowkit';
import '@rainbow-me/rainbowkit/styles.css';
import React, { useEffect, useState } from "react";
import { getContractReadOnly, getContractWithSigner } from "./components/useContract";
import "./App.css";
import { useAccount } from 'wagmi';
import { useFhevm, useEncrypt, useDecrypt } from '../fhevm-src';

interface AirdropData {
  id: string;
  name: string;
  snapshotScore: number;
  socialScore: number;
  eligibilityScore: number;
  timestamp: number;
  creator: string;
  publicValue1: number;
  publicValue2: number;
  isVerified: boolean;
  decryptedValue: number;
  encryptedValueHandle?: string;
}

interface UserHistory {
  action: string;
  timestamp: number;
  details: string;
  status: string;
}

const App: React.FC = () => {
  const { address, isConnected } = useAccount();
  const [loading, setLoading] = useState(true);
  const [airdropList, setAirdropList] = useState<AirdropData[]>([]);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [showSearch, setShowSearch] = useState(true);
  const [searchInput, setSearchInput] = useState("");
  const [showResults, setShowResults] = useState(false);
  const [transactionStatus, setTransactionStatus] = useState<{ visible: boolean; status: "pending" | "success" | "error"; message: string; }>({ 
    visible: false, 
    status: "pending", 
    message: "" 
  });
  const [selectedAirdrop, setSelectedAirdrop] = useState<AirdropData | null>(null);
  const [userHistory, setUserHistory] = useState<UserHistory[]>([]);
  const [contractAddress, setContractAddress] = useState("");
  const [fhevmInitializing, setFhevmInitializing] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [creatingAirdrop, setCreatingAirdrop] = useState(false);
  const [newAirdropData, setNewAirdropData] = useState({ name: "", snapshotScore: "", socialScore: "" });
  const [stats, setStats] = useState({ total: 0, verified: 0, averageScore: 0 });
  const [showFlowChart, setShowFlowChart] = useState(false);
  const [filteredList, setFilteredList] = useState<AirdropData[]>([]);

  const { status, initialize, isInitialized } = useFhevm();
  const { encrypt, isEncrypting } = useEncrypt();
  const { verifyDecryption, isDecrypting: fheIsDecrypting } = useDecrypt();

  useEffect(() => {
    const initFhevmAfterConnection = async () => {
      if (!isConnected) return;
      if (isInitialized || fhevmInitializing) return;
      
      try {
        setFhevmInitializing(true);
        await initialize();
      } catch (error) {
        console.error('Failed to initialize FHEVM:', error);
        setTransactionStatus({ 
          visible: true, 
          status: "error", 
          message: "FHEVM initialization failed" 
        });
        setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      } finally {
        setFhevmInitializing(false);
      }
    };

    initFhevmAfterConnection();
  }, [isConnected, isInitialized, initialize, fhevmInitializing]);

  useEffect(() => {
    const loadDataAndContract = async () => {
      try {
        await loadData();
        if (isConnected) {
          const contract = await getContractReadOnly();
          if (contract) setContractAddress(await contract.getAddress());
        }
      } catch (error) {
        console.error('Failed to load data:', error);
      } finally {
        setLoading(false);
      }
    };

    loadDataAndContract();
  }, [isConnected]);

  useEffect(() => {
    const filtered = airdropList.filter(item =>
      item.name.toLowerCase().includes(searchInput.toLowerCase()) ||
      item.id.toLowerCase().includes(searchInput.toLowerCase())
    );
    setFilteredList(filtered);
  }, [searchInput, airdropList]);

  const loadData = async () => {
    setIsRefreshing(true);
    try {
      const contract = await getContractReadOnly();
      if (!contract) {
        setAirdropList([]);
        return;
      }
      
      const businessIds = await contract.getAllBusinessIds();
      const airdropData: AirdropData[] = [];
      
      for (const businessId of businessIds) {
        try {
          const businessData = await contract.getBusinessData(businessId);
          airdropData.push({
            id: businessId,
            name: businessData.name,
            snapshotScore: 0,
            socialScore: 0,
            eligibilityScore: Number(businessData.decryptedValue) || 0,
            timestamp: Number(businessData.timestamp),
            creator: businessData.creator,
            publicValue1: Number(businessData.publicValue1) || 0,
            publicValue2: Number(businessData.publicValue2) || 0,
            isVerified: businessData.isVerified,
            decryptedValue: Number(businessData.decryptedValue) || 0
          });
        } catch (e) {
          console.error('Error loading business data:', e);
        }
      }
      
      setAirdropList(airdropData);
      
      const total = airdropData.length;
      const verified = airdropData.filter(item => item.isVerified).length;
      const avgScore = total > 0 
        ? airdropData.reduce((sum, item) => sum + (item.decryptedValue || 0), 0) / total 
        : 0;
      
      setStats({ total, verified, averageScore: avgScore });
      
      if (isConnected && address) {
        addHistory("Data Loaded", `Loaded ${total} airdrop records`);
      }
    } catch (e) {
      console.error('Failed to load data from blockchain:', e);
      setTransactionStatus({ 
        visible: true, 
        status: "error", 
        message: "Failed to load data" 
      });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      setAirdropList([]);
    } finally { 
      setIsRefreshing(false); 
    }
  };

  const addHistory = (action: string, details: string) => {
    const newHistory: UserHistory = {
      action,
      timestamp: Date.now(),
      details,
      status: "success"
    };
    setUserHistory(prev => [newHistory, ...prev.slice(0, 9)]);
  };

  const handleSearch = () => {
    if (!searchInput.trim()) return;
    
    setShowResults(true);
    addHistory("Search", `Searched for: ${searchInput}`);
    
    if (!isConnected) {
      setTransactionStatus({ 
        visible: true, 
        status: "error", 
        message: "Connect wallet for FHE operations" 
      });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
    }
  };

  const handleCheckAvailability = async () => {
    try {
      const contract = await getContractReadOnly();
      if (!contract) return;
      
      const isAvailable = await contract.isAvailable();
      
      setTransactionStatus({ 
        visible: true, 
        status: "success", 
        message: "Contract is available" 
      });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 2000);
      
      addHistory("Availability Check", "Contract isAvailable called successfully");
    } catch (e) {
      console.error('Availability check failed:', e);
      setTransactionStatus({ 
        visible: true, 
        status: "error", 
        message: "Availability check failed" 
      });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
    }
  };

  const handleCreateAirdrop = async () => {
    if (!isConnected || !address) { 
      setTransactionStatus({ visible: true, status: "error", message: "Connect wallet first" });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      return; 
    }
    
    if (!isInitialized) {
      setTransactionStatus({ 
        visible: true, 
        status: "error", 
        message: "FHEVM not initialized" 
      });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      return;
    }
    
    setCreatingAirdrop(true);
    setTransactionStatus({ visible: true, status: "pending", message: "Creating airdrop with FHE..." });
    
    try {
      const contract = await getContractWithSigner();
      if (!contract) throw new Error("Failed to get contract with signer");
      
      const snapshotScore = parseInt(newAirdropData.snapshotScore) || 0;
      const businessId = `airdrop-${Date.now()}`;
      
      const encryptedResult = await encrypt(contractAddress, address, snapshotScore);
      
      const tx = await contract.createBusinessData(
        businessId,
        newAirdropData.name,
        encryptedResult.encryptedData,
        encryptedResult.proof,
        parseInt(newAirdropData.socialScore) || 0,
        0,
        "Airdrop Eligibility Data"
      );
      
      setTransactionStatus({ visible: true, status: "pending", message: "Waiting for confirmation..." });
      await tx.wait();
      
      setTransactionStatus({ visible: true, status: "success", message: "Airdrop created!" });
      setTimeout(() => {
        setTransactionStatus({ visible: false, status: "pending", message: "" });
      }, 2000);
      
      await loadData();
      setShowCreateModal(false);
      setNewAirdropData({ name: "", snapshotScore: "", socialScore: "" });
      addHistory("Create Airdrop", `Created: ${newAirdropData.name}`);
    } catch (e: any) {
      const errorMessage = e.message?.includes("user rejected transaction") 
        ? "Transaction rejected" 
        : "Creation failed: " + (e.message || "Unknown error");
      setTransactionStatus({ visible: true, status: "error", message: errorMessage });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
    } finally { 
      setCreatingAirdrop(false); 
    }
  };

  const handleDecryptClick = async (airdropId: string) => {
    if (!isConnected) {
      setTransactionStatus({ 
        visible: true, 
        status: "error", 
        message: "Connect wallet to decrypt" 
      });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      return null;
    }
    
    if (!isInitialized) {
      setTransactionStatus({ 
        visible: true, 
        status: "error", 
        message: "FHEVM not initialized" 
      });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      return null;
    }
    
    return await decryptData(airdropId);
  };

  const decryptData = async (airdropId: string): Promise<number | null> => {
    if (!isConnected || !address) { 
      setTransactionStatus({ visible: true, status: "error", message: "Connect wallet first" });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      return null; 
    }
    
    try {
      const contractRead = await getContractReadOnly();
      if (!contractRead) return null;
      
      const businessData = await contractRead.getBusinessData(airdropId);
      if (businessData.isVerified) {
        const storedValue = Number(businessData.decryptedValue) || 0;
        
        setTransactionStatus({ 
          visible: true, 
          status: "success", 
          message: "Data already verified" 
        });
        setTimeout(() => {
          setTransactionStatus({ visible: false, status: "pending", message: "" });
        }, 2000);
        
        addHistory("Decrypt", `Already verified: ${storedValue}`);
        return storedValue;
      }
      
      const contractWrite = await getContractWithSigner();
      if (!contractWrite) return null;
      
      const encryptedValueHandle = await contractRead.getEncryptedValue(airdropId);
      
      const result = await verifyDecryption(
        [encryptedValueHandle],
        contractAddress,
        (abiEncodedClearValues: string, decryptionProof: string) => 
          contractWrite.verifyDecryption(airdropId, abiEncodedClearValues, decryptionProof)
      );
      
      setTransactionStatus({ visible: true, status: "pending", message: "Verifying decryption..." });
      
      const clearValue = result.decryptionResult.clearValues[encryptedValueHandle];
      
      await loadData();
      
      setTransactionStatus({ visible: true, status: "success", message: "Data decrypted successfully!" });
      setTimeout(() => {
        setTransactionStatus({ visible: false, status: "pending", message: "" });
      }, 2000);
      
      addHistory("Decrypt", `Decrypted value: ${clearValue}`);
      return Number(clearValue);
      
    } catch (e: any) { 
      if (e.message?.includes("Data already verified")) {
        setTransactionStatus({ 
          visible: true, 
          status: "success", 
          message: "Data is already verified" 
        });
        setTimeout(() => {
          setTransactionStatus({ visible: false, status: "pending", message: "" });
        }, 2000);
        
        await loadData();
        return null;
      }
      
      setTransactionStatus({ 
        visible: true, 
        status: "error", 
        message: "Decryption failed: " + (e.message || "Unknown error") 
      });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      return null; 
    }
  };

  const getEligibilityStatus = (score: number) => {
    if (score >= 80) return { text: "Eligible", color: "#4CAF50", emoji: "🎉" };
    if (score >= 60) return { text: "Conditional", color: "#FF9800", emoji: "🤔" };
    return { text: "Not Eligible", color: "#F44336", emoji: "❌" };
  };

  const renderStats = () => {
    return (
      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-emoji">📊</div>
          <div className="stat-value">{stats.total}</div>
          <div className="stat-label">Total Records</div>
        </div>
        <div className="stat-card">
          <div className="stat-emoji">✅</div>
          <div className="stat-value">{stats.verified}</div>
          <div className="stat-label">Verified</div>
        </div>
        <div className="stat-card">
          <div className="stat-emoji">⭐</div>
          <div className="stat-value">{stats.averageScore.toFixed(1)}</div>
          <div className="stat-label">Avg Score</div>
        </div>
      </div>
    );
  };

  const renderFlowChart = () => {
    return (
      <div className="flow-chart">
        <div className="flow-step">
          <div className="step-number">1</div>
          <div className="step-content">
            <h4>Encrypt Data</h4>
            <p>User data encrypted with FHE 🔐</p>
          </div>
        </div>
        <div className="flow-arrow">→</div>
        <div className="flow-step">
          <div className="step-number">2</div>
          <div className="step-content">
            <h4>Private Comparison</h4>
            <p>Encrypted set intersection</p>
          </div>
        </div>
        <div className="flow-arrow">→</div>
        <div className="flow-step">
          <div className="step-number">3</div>
          <div className="step-content">
            <h4>Generate Proof</h4>
            <p>Create privacy credential</p>
          </div>
        </div>
        <div className="flow-arrow">→</div>
        <div className="flow-step">
          <div className="step-number">4</div>
          <div className="step-content">
            <h4>Anonymous Claim</h4>
            <p>Claim without exposing data</p>
          </div>
        </div>
      </div>
    );
  };

  if (loading) return (
    <div className="loading-screen">
      <div className="spinner"></div>
      <p>Loading Airdrop Checker...</p>
    </div>
  );

  return (
    <div className="app-container">
      <header className="app-header">
        <div className="logo-section">
          <div className="logo">🔐</div>
          <h1>Private Airdrop Checker</h1>
        </div>
        
        <div className="header-actions">
          <button 
            onClick={() => setShowCreateModal(true)} 
            className={`action-btn create-btn ${!isConnected || !isInitialized ? 'disabled' : ''}`}
            disabled={!isConnected || !isInitialized}
          >
            + Create
          </button>
          <button 
            onClick={handleCheckAvailability} 
            className="action-btn check-btn"
          >
            Check Contract
          </button>
          <div className="wallet-connect-wrapper">
            <ConnectButton accountStatus="address" chainStatus="icon" showBalance={false}/>
          </div>
        </div>
      </header>
      
      <div className="main-content">
        {!isConnected && (
          <div className="connection-banner">
            <div className="banner-icon">🔐</div>
            <div className="banner-text">
              <strong>Connect Wallet</strong> to use FHE encryption features
            </div>
          </div>
        )}
        
        <div className="search-section">
          <div className="search-container">
            <div className="search-icon">🔍</div>
            <input
              type="text"
              className="search-input"
              placeholder="Search airdrop eligibility..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
            />
            <button 
              className="search-button"
              onClick={handleSearch}
              disabled={!searchInput.trim()}
            >
              Search
            </button>
          </div>
          
          {searchInput && (
            <div className="search-hint">
              Searching for: <strong>{searchInput}</strong> • Found: {filteredList.length} records
            </div>
          )}
        </div>
        
        <div className="content-grid">
          <div className="left-panel">
            <div className="panel">
              <h2 className="panel-title">📈 Statistics</h2>
              {renderStats()}
            </div>
            
            <div className="panel">
              <h2 className="panel-title" onClick={() => setShowFlowChart(!showFlowChart)}>
                🔄 FHE Flow {showFlowChart ? '▲' : '▼'}
              </h2>
              {showFlowChart && renderFlowChart()}
            </div>
            
            {isConnected && userHistory.length > 0 && (
              <div className="panel">
                <h2 className="panel-title">📋 Your History</h2>
                <div className="history-list">
                  {userHistory.map((item, index) => (
                    <div className="history-item" key={index}>
                      <div className="history-action">{item.action}</div>
                      <div className="history-details">{item.details}</div>
                      <div className="history-time">
                        {new Date(item.timestamp).toLocaleTimeString()}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
          
          <div className="center-panel">
            <div className="panel main-panel">
              <div className="panel-header">
                <h2>🌐 Airdrop Records</h2>
                <button 
                  onClick={loadData} 
                  className="refresh-btn" 
                  disabled={isRefreshing}
                >
                  {isRefreshing ? "🔄 Refreshing..." : "🔄 Refresh"}
                </button>
              </div>
              
              {!isConnected && (
                <div className="view-only-notice">
                  <div className="notice-icon">👀</div>
                  <div className="notice-content">
                    <h4>View Only Mode</h4>
                    <p>Connect wallet to enable FHE features</p>
                  </div>
                </div>
              )}
              
              <div className="records-list">
                {airdropList.length === 0 ? (
                  <div className="empty-state">
                    <div className="empty-icon">📭</div>
                    <p>No airdrop records found</p>
                    <button 
                      className="create-btn"
                      onClick={() => setShowCreateModal(true)}
                      disabled={!isConnected || !isInitialized}
                    >
                      {!isConnected ? "Connect to Create" : "Create First Record"}
                    </button>
                  </div>
                ) : (
                  (searchInput ? filteredList : airdropList).map((item, index) => {
                    const status = getEligibilityStatus(item.eligibilityScore);
                    return (
                      <div 
                        className={`record-item ${selectedAirdrop?.id === item.id ? "selected" : ""}`} 
                        key={index}
                        onClick={() => setSelectedAirdrop(item)}
                      >
                        <div className="record-header">
                          <div className="record-name">{item.name}</div>
                          <div className="record-score" style={{ color: status.color }}>
                            {status.emoji} {item.eligibilityScore}
                          </div>
                        </div>
                        <div className="record-details">
                          <div className="detail-item">
                            <span>ID:</span> 
                            <span className="detail-value">{item.id.substring(0, 12)}...</span>
                          </div>
                          <div className="detail-item">
                            <span>Status:</span> 
                            <span className="detail-value" style={{ color: status.color }}>
                              {status.text}
                            </span>
                          </div>
                          <div className="detail-item">
                            <span>Created:</span> 
                            <span className="detail-value">
                              {new Date(item.timestamp * 1000).toLocaleDateString()}
                            </span>
                          </div>
                        </div>
                        <div className="record-actions">
                          {item.isVerified ? (
                            <div className="verified-badge">✅ Verified</div>
                          ) : (
                            <button 
                              className="verify-btn"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleDecryptClick(item.id);
                              }}
                              disabled={!isConnected || !isInitialized}
                            >
                              🔓 Verify
                            </button>
                          )}
                          <button 
                            className="view-btn"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedAirdrop(item);
                            }}
                          >
                            👁 View
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
            
            <div className="panel info-panel">
              <h2 className="panel-title">ℹ️ About FHE Airdrop</h2>
              <div className="info-content">
                <p>This system uses Fully Homomorphic Encryption (FHE) to:</p>
                <ul>
                  <li>🔐 Encrypt snapshot data privately</li>
                  <li>🤝 Compare sets without exposing data</li>
                  <li>🎫 Generate privacy-preserving credentials</li>
                  <li>🚀 Enable anonymous airdrop claims</li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </div>
      
      {showCreateModal && (
        <div className="modal-overlay">
          <div className="modal">
            <div className="modal-header">
              <h2>Create Airdrop Record</h2>
              <button onClick={() => setShowCreateModal(false)} className="close-modal">×</button>
            </div>
            
            <div className="modal-body">
              <div className="form-group">
                <label>Record Name *</label>
                <input 
                  type="text" 
                  value={newAirdropData.name} 
                  onChange={(e) => setNewAirdropData({...newAirdropData, name: e.target.value})} 
                  placeholder="Enter record name..." 
                />
              </div>
              
              <div className="form-group">
                <label>Snapshot Score (FHE Encrypted) *</label>
                <input 
                  type="number" 
                  value={newAirdropData.snapshotScore} 
                  onChange={(e) => setNewAirdropData({...newAirdropData, snapshotScore: e.target.value})} 
                  placeholder="Enter snapshot score (integer)" 
                  min="0"
                  step="1"
                />
                <div className="input-hint">This will be FHE encrypted 🔐</div>
              </div>
              
              <div className="form-group">
                <label>Social Score (Public) *</label>
                <input 
                  type="number" 
                  value={newAirdropData.socialScore} 
                  onChange={(e) => setNewAirdropData({...newAirdropData, socialScore: e.target.value})} 
                  placeholder="Enter social score" 
                  min="0"
                  max="100"
                />
                <div className="input-hint">Stored as public data</div>
              </div>
              
              <div className="fhe-notice">
                <strong>FHE Protection:</strong> Snapshot score will be encrypted using Zama FHE technology
              </div>
            </div>
            
            <div className="modal-footer">
              <button onClick={() => setShowCreateModal(false)} className="cancel-btn">Cancel</button>
              <button 
                onClick={handleCreateAirdrop} 
                disabled={creatingAirdrop || isEncrypting || !newAirdropData.name || !newAirdropData.snapshotScore || !newAirdropData.socialScore}
                className="submit-btn"
              >
                {creatingAirdrop || isEncrypting ? "Encrypting..." : "Create Record"}
              </button>
            </div>
          </div>
        </div>
      )}
      
      {selectedAirdrop && (
        <div className="modal-overlay">
          <div className="modal detail-modal">
            <div className="modal-header">
              <h2>Airdrop Details</h2>
              <button onClick={() => setSelectedAirdrop(null)} className="close-modal">×</button>
            </div>
            
            <div className="modal-body">
              <div className="detail-grid">
                <div className="detail-item">
                  <span>Name:</span>
                  <strong>{selectedAirdrop.name}</strong>
                </div>
                <div className="detail-item">
                  <span>ID:</span>
                  <strong>{selectedAirdrop.id}</strong>
                </div>
                <div className="detail-item">
                  <span>Creator:</span>
                  <strong>
                    {selectedAirdrop.creator.substring(0, 8)}...{selectedAirdrop.creator.substring(36)}
                  </strong>
                </div>
                <div className="detail-item">
                  <span>Created:</span>
                  <strong>{new Date(selectedAirdrop.timestamp * 1000).toLocaleString()}</strong>
                </div>
                <div className="detail-item">
                  <span>Social Score:</span>
                  <strong>{selectedAirdrop.publicValue1}/100</strong>
                </div>
              </div>
              
              <div className="data-section">
                <h3>Encrypted Eligibility Data</h3>
                <div className="encrypted-data">
                  <div className="data-status">
                    <span>Status:</span>
                    {selectedAirdrop.isVerified ? (
                      <span className="verified-status">✅ Verified On-chain</span>
                    ) : (
                      <span className="encrypted-status">🔐 FHE Encrypted</span>
                    )}
                  </div>
                  
                  {selectedAirdrop.isVerified ? (
                    <div className="decrypted-value">
                      <div className="value-label">Decrypted Eligibility Score:</div>
                      <div className="value-display">{selectedAirdrop.decryptedValue}</div>
                      <div className="status-badge eligible">
                        {getEligibilityStatus(selectedAirdrop.decryptedValue).text}
                      </div>
                    </div>
                  ) : (
                    <div className="encrypted-info">
                      <div className="encrypted-icon">🔐</div>
                      <div className="encrypted-text">
                        <p>This data is encrypted using FHE</p>
                        <button 
                          className="decrypt-btn"
                          onClick={() => handleDecryptClick(selectedAirdrop.id)}
                          disabled={!isConnected || !isInitialized}
                        >
                          🔓 Decrypt & Verify
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
            
            <div className="modal-footer">
              <button onClick={() => setSelectedAirdrop(null)} className="cancel-btn">Close</button>
              {!selectedAirdrop.isVerified && isConnected && isInitialized && (
                <button 
                  className="verify-btn"
                  onClick={() => handleDecryptClick(selectedAirdrop.id)}
                >
                  🔓 Verify On-chain
                </button>
              )}
            </div>
          </div>
        </div>
      )}
      
      {transactionStatus.visible && (
        <div className="notification">
          <div className={`notification-content ${transactionStatus.status}`}>
            {transactionStatus.status === "pending" && <div className="spinner small"></div>}
            {transactionStatus.status === "success" && <div className="notification-icon">✓</div>}
            {transactionStatus.status === "error" && <div className="notification-icon">✗</div>}
            <div className="notification-message">{transactionStatus.message}</div>
          </div>
        </div>
      )}
    </div>
  );
};

export default App;