┌───────────────────────── BROWSER (React + Vite + ethers v6) ─────────────────────────┐
│ Admin page      Issuer page               Holder page        Verify page (public)    │
│ add/remove      pick PDF → hash → issue   matricule+salt     drop PDF → hash → check │
│ issuers         batch · revoke            → my credentials   or type a serial        │
│                 receipt card (download/print)                                        │
│ Activity log page (optional): reads contract events                                  │
│                                                                                      │
│ lib: hash.ts · chain.ts · errors.ts · i18n (ar / fr / en)                            │
└──────────────┬──────────────────────────────────────────────┬────────────────────────┘
               │ writes (signed in MetaMask)                  │ reads (no wallet)
               ▼                                              ▼
        BrowserProvider + Signer                      JsonRpcProvider (127.0.0.1:8545)
               └─────────────────────┬────────────────────────┘
                                     ▼
                 Hardhat node (chainId 31337)
                 CredentialRegistry.sol (OpenZeppelin AccessControl)

 Off-chain only: the PDF, student name, matricule, grade, salt