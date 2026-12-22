export default {
  navigation: {
    primary: {
      getStarted: "Get Started",
      concepts: "Concepts",
      guides: "Guides",
      demo: "Demo",
      roadmap: "Roadmap",
    },
    sidebar: {
      ariaLabel: "Documentation navigation",
      start: "Start",
      overview: "Overview",
      gettingStarted: "Getting Started",
      agentSkill: "Agent Skill",
      troubleshooting: "Troubleshooting",
      concepts: "Concepts",
      solanaForVueDevelopers: "Solana For Vue Developers",
      clusters: "Clusters",
      guides: "Guides",
      migration: "Migration Guide",
      rpcAndClusters: "RPC and Clusters",
      wallets: "Wallets",
      accountReads: "Account Reads",
      transactions: "Transactions",
      solanaPay: "Solana Pay",
      messageSigning: "Message Signing",
      errors: "Errors",
      packages: "Packages",
      corePackage: "{'@'}vue-solana/core",
      vuePackage: "{'@'}vue-solana/vue",
      nuxtPackage: "{'@'}vue-solana/nuxt",
      examples: "Examples",
      liveDemo: "Live Demo",
      vueVite: "Vue Vite",
      nuxt: "Nuxt",
      showcase: "Showcase",
      roadmap: "Roadmap",
      roadmapPage: "Roadmap",
      developers: "Developers",
      project: "Project",
      about: "About",
      contact: "Contact",
      privacy: "Privacy",
    },
    external: {
      ariaLabel: "External links",
      github: "GitHub",
      npm: "npm",
    },
    language: {
      label: "Language",
      change: "Change language, current language is {language}",
    },
    version: {
      label: "Version",
      switchTo: "Switch docs version, current version is {version}",
      latest: "Latest",
      archivedBannerTitle: "You are viewing archived docs for {version}.",
      archivedBannerBody:
        "This version documents {packageLine} and may not match the latest package behavior.",
      viewLatest: "View latest docs",
    },
  },
  search: {
    placeholder: "Search documentation...",
  },
  common: {
    no: "No",
    yes: "Yes",
  },
  footer: {
    releasedUnder: "Released under the",
    mitLicense: "MIT License.",
  },
  showcase: {
    visitSite: "Visit site",
    logoAlt: "{name} logo",
  },
  landing: {
    eyebrow: "Vue + Solana, the easy way",
    title: "Build Solana apps in Vue and Nuxt.",
    description:
      "Vue Solana gives you typed, reactive composables for RPC reads, wallet connections, signing, and Solana Pay flows — built on Solana Kit, not a web3.js wrapper.",
    primaryAction: "Get started",
    secondaryAction: "Live demo",
    docsAction: "Read the docs",
    starAction: "Star on GitHub",
    install: "pnpm add {'@'}vue-solana/vue {'@'}solana/kit",
    packages: {
      eyebrow: "The packages",
      title: "Three packages, one ecosystem",
      description:
        "Pick the layer you need. Each package builds on the one below it and stays small, typed, and Kit-native.",
      downloads: "{count} weekly downloads",
      core: {
        description:
          "Framework-agnostic config, RPC clients, wallet helpers, transactions, and errors.",
      },
      vue: {
        description: "Vue plugin and composables for wallets, reads, signing, and transactions.",
      },
      nuxt: {
        description: "Nuxt module with auto-imports, SSR-safe runtime config, and a ready plugin.",
      },
    },
    features: {
      eyebrow: "Why Vue Solana",
      title: "Everything you need, nothing you don't",
      kit: {
        title: "Kit-first",
        description: "Built on {'@'}solana/kit with modern types, not a legacy web3.js wrapper.",
      },
      reactive: {
        title: "Reactive by design",
        description:
          "Composables return Vue refs that track connection, wallet, and request state.",
      },
      wallets: {
        title: "Real wallet flows",
        description:
          "Wallet Standard, Mobile Wallet Adapter, and iOS browser wallets behind one API.",
      },
      typed: {
        title: "Typed and small",
        description: "Strict TypeScript, tree-shakeable exports, and no hidden runtime.",
      },
    },
    showcase: {
      eyebrow: "Built with Vue Solana",
      title: "Shipping in real apps",
      description: "See the packages working end to end in production.",
      viewAll: "View all apps",
      payvand:
        "Turn any phone into a Solana point of sale. Built with Nuxt and the Vue Solana Solana Pay composables.",
    },
    faq: {
      eyebrow: "FAQ",
      title: "Common questions",
      description: "A few things people usually ask before getting started.",
      items: [
        {
          question: "Which Solana SDK does Vue Solana use?",
          answer:
            "Vue Solana is built on Solana Kit ({'@'}solana/kit). It exposes Kit-first composables and re-exports Kit, so you do not install it separately.",
        },
        {
          question: "Does it work with Vue and Nuxt?",
          answer:
            "Yes. Use {'@'}vue-solana/vue for Vue apps, or {'@'}vue-solana/nuxt for Nuxt with auto-imports and SSR-safe runtime config.",
        },
        {
          question: "Which wallets are supported?",
          answer:
            "Browser wallets through Wallet Standard, Android via Mobile Wallet Adapter, and iOS browser wallets — all behind one wallet API.",
        },
        {
          question: "Is it ready for production?",
          answer:
            "The packages are published on npm and used in real apps. Check the roadmap and docs for the current status of each feature.",
        },
      ],
    },
  },
  demo: {
    seo: {
      title: "Live Demo - Vue Solana",
      description:
        "Explore Vue Solana composables for devnet RPC, wallet discovery, message signing, and transactions.",
    },
    fallback: {
      noBalance: "No balance loaded",
      noSignature: "No signature yet",
      notConnected: "Not connected",
      notLoaded: "Not loaded yet",
      none: "None",
    },
    status: {
      confirmed: "confirmed",
      connected: "connected",
      error: "error",
      expired: "expired",
      finalized: "finalized",
      found: "found",
      idle: "idle",
      loading: "loading",
      pending: "pending",
      planned: "planned",
      planning: "planning",
      ready: "ready",
      running: "running",
      scanning: "scanning",
      sent: "sent",
      sending: "sending",
      simulated: "simulated",
      simulating: "simulating",
      signed: "signed",
      signing: "signing",
      success: "success",
      waiting: "waiting",
    },
    hero: {
      eyebrow: "Live Devnet Demo",
      title: "Vue Solana in a real Nuxt app",
      description:
        "This page runs the latest published Vue Solana packages. Try RPC reads, balance lookup, Wallet Standard discovery, connect/disconnect, message signing, Kit wallet account signers, a tiny real devnet transfer, client-sent transactions, devnet airdrops, and Solana Pay requests with QR scanning.",
      versionsLabel: "Vue Solana package versions",
    },
    rpc: {
      title: "Module And RPC Status",
      checkAgain: "Check RPC Again",
      labels: {
        pluginInstalled: "Plugin installed",
        cluster: "Cluster",
        endpoint: "RPC endpoint",
        wsEndpoint: "WebSocket endpoint",
        latestBlockhash: "Latest blockhash",
        error: "RPC error",
      },
    },
    directConnection: {
      title: "Direct Kit Client Call",
      description: "Calls {method} directly from the kit client RPC.",
      load: "Load Blockhash",
      blockhash: "Blockhash:",
    },
    balance: {
      title: "Balance Lookup",
      publicKey: "Address",
      publicKeyPlaceholder: "Enter a Solana address",
      refresh: "Refresh Balance",
      lamports: "Lamports:",
      sol: "SOL:",
    },
    wallet: {
      title: "Wallets",
      description:
        "Click {loadWallets} to discover Solana Wallet Standard browser wallets and supported mobile wallets. Install Phantom, Solflare, Backpack, or another standard wallet and switch it to devnet.",
      loadWallets: "Load Wallets",
      refreshWallets: "Refresh Wallets",
      connect: "Connect",
      disconnect: "Disconnect",
      deselect: "Deselect Wallet",
      copyAddress: "Copy address",
      copyAddressAria: "Copy wallet address",
      notLoaded: "Wallet discovery has not been loaded yet.",
      noneDetected:
        "No wallets detected. Install a Solana wallet extension or use a supported mobile wallet, then refresh wallets.",
      iconAlt: "{name} icon",
      labels: {
        discoveredWallets: "Discovered wallets",
        selectedWallet: "Selected wallet",
        configured: "Wallet configured",
        publicKey: "Address",
      },
      status: {
        connecting: "connecting",
        disconnecting: "disconnecting",
        connected: "connected",
        notConnected: "not connected",
      },
      toast: {
        connected: "Wallet connected",
        connectedFallback: "Connected to selected wallet.",
        connectionFailed: "Wallet connection failed",
        connectionFailedFallback: "Unable to connect to the selected wallet.",
        disconnected: "Wallet disconnected",
        disconnectedFallback: "Disconnected from selected wallet.",
        disconnectionFailed: "Wallet disconnection failed",
        disconnectionFailedFallback: "Unable to disconnect from the selected wallet.",
        copied: "Wallet address copied",
        copyFailed: "Copy failed",
        copyFailedFallback: "Unable to copy wallet address.",
      },
    },
    mockTransaction: {
      title: "Generic Transaction State",
      description: "Runs a mock async handler to test loading, error, and signature state.",
      run: "Run Mock Transaction",
      signature: "Signature:",
    },
    simulateTransaction: {
      title: "Simulate Transaction",
      description:
        "Previews a demo memo transaction without submitting it, spending SOL, or requiring a wallet or client payer. Inspect program errors, fees, logs, and balance changes before sending.",
      run: "Simulate Transaction",
      notRun: "Not run yet",
      lamports: "lamports",
      labels: {
        err: "Program error",
        fee: "Fee",
        units: "Compute units",
        logs: "Logs",
        balanceChanges: "Balance changes",
      },
    },
    sendPolicy: {
      title: "Send Policy",
      description:
        "Resolves an advisory fee budget, blockhash freshness, and confirmation intent from a simulated memo transaction. Nothing is signed or sent.",
      run: "Resolve Send Policy",
      noCaps: "none",
      labels: {
        feeBudget: "Fee budget",
        computeUnitLimit: "Compute unit limit",
        computeUnitPrice: "Price (µlamports/CU)",
        estimatedFee: "Estimated fee",
        lifetime: "Blockhash lifetime",
        confirmation: "Confirmation intent",
        cappedBy: "Capped by",
        notes: "Notes",
      },
    },
    messageSigning: {
      title: "Message Signing",
      description:
        "Signs an arbitrary message with the connected wallet. This proves wallet ownership without submitting a transaction or touching devnet balances.",
      walletReady: "Wallet ready",
      capability: "Message signing",
      messageLabel: "Message to sign",
      messagePlaceholder: "Enter a message for the wallet to sign",
      sign: "Sign Message",
      signature: "Signature:",
      signedMessage: "Signed message:",
      defaultMessage: "Sign in to Vue Solana on devnet",
      disabled: {
        selectWallet: "Select a discovered wallet first.",
        connectWallet: "Connect the selected wallet to enable message signing.",
        unsupported: "Selected wallet does not support message signing.",
        enterMessage: "Enter a message to sign.",
      },
    },
    walletAccountSigners: {
      title: "Wallet Account Signers (Kit)",
      description:
        "Exposes the selected wallet account as Kit signer interfaces. This signs a message through a MessageModifyingSigner, showing the Kit-native integration path.",
      account: "Selected account",
      messageSigner: "MessageModifyingSigner",
      chain: "Chain",
      sameAccountNote:
        "All three adapters wrap the same connected account, so their addresses are identical.",
      messageLabel: "Message to sign",
      messagePlaceholder: "Enter a message for the Kit signer to sign",
      sign: "Sign with Kit signer",
      signature: "Signature:",
      signedMessage: "Signed message:",
      defaultMessage: "Sign in to Vue Solana with a Kit signer",
      disabled: {
        selectAccount: "Select and connect a wallet account first.",
        connectWallet: "Connect the selected wallet to use wallet account signers.",
        enterMessage: "Enter a message to sign.",
      },
    },
    tokenAccounts: {
      title: "SPL Token Accounts",
      description:
        "Loads SPL token accounts for the connected wallet and checks a specific token balance by mint address. Requires a connected wallet for the account list.",
      refresh: "Refresh Accounts",
      mintLabel: "Mint address",
      mintPlaceholder: "Enter a token mint address",
      refreshBalance: "Check Balance",
      labels: {
        accounts: "Token accounts:",
        balance: "Balance:",
      },
    },
    transfer: {
      title: "Real Devnet Transfer",
      description:
        "Sends a real transfer from the connected wallet, then waits for confirmed commitment. Use devnet, enter a recipient address, and start with a tiny amount such as {amount} SOL.",
      recipient: "Recipient address",
      recipientPlaceholder: "Enter a recipient address",
      amount: "Amount in SOL",
      send: "Send Devnet Transfer",
      signature: "Signature:",
      explorer: "Explorer:",
      whenToUse:
        "When to use: the user pays and must approve in their wallet — personal transfers and any action performed on behalf of a connected user.",
      viewTransaction: "View transaction",
      labels: {
        walletReady: "Wallet ready",
        submittedSignature: "Submitted signature",
        confirmationState: "Confirmation state",
      },
      disabled: {
        selectWallet: "Select a discovered wallet first.",
        connectWallet: "Connect the selected wallet to enable transfers.",
        recipient: "Enter a valid Solana recipient address.",
        amount: "Enter an amount greater than 0 SOL.",
      },
    },
    sections: {
      connection: {
        eyebrow: "Devnet RPC",
        title: "Connection & RPC",
        description: "Plugin state, cluster details, and a direct Kit client call.",
      },
      balances: {
        eyebrow: "Balances",
        title: "Balances & Tokens",
        description: "Lamport and SOL balances plus SPL token accounts.",
      },
      wallets: {
        eyebrow: "Wallet Standard",
        title: "Wallets",
        description: "Discover, select, connect, and manage Solana Wallet Standard wallets.",
      },
      signing: {
        eyebrow: "Signing",
        title: "Signing & Transactions",
        description:
          "Message signing, Sign In With Solana, transfers, client-sent transactions, and generic transaction state.",
      },
      pay: {
        eyebrow: "Solana Pay",
        title: "Solana Pay",
        description: "Build, render, scan, and verify Solana Pay transfer requests on devnet.",
      },
      live: {
        eyebrow: "Kit reactive",
        title: "Live Data",
        description:
          "Kit-reactive composables: one-shot requests, websocket subscriptions, slot-tracked data, and SWR caching.",
      },
    },
    liveData: {
      trackedAddressEyebrow: "Tracked account",
      trackedAddress: "Tracked address",
      noData: "No data yet",
      request: {
        title: "useSolanaRequest",
        description:
          "One-shot HTTP RPC request re-fired when its source changes, with stale-while-revalidate.",
      },
      subscription: {
        title: "useSolanaSubscription",
        description: "Live slot notifications over the websocket RPC.",
      },
      tracked: {
        title: "useSolanaTrackedData",
        description: "Fetch plus subscription, slot-deduplicated between the two sources.",
      },
      swr: {
        title: "useSolanaRequestSwr",
        description:
          "Cache-keyed request with stale-while-revalidate. Hiding and re-showing the card remounts it: cached data appears immediately while the request revalidates.",
        toggleHide: "Hide card",
        toggleShow: "Show card",
        hidden: "Card hidden",
      },
    },
    signIn: {
      title: "Sign In With Solana",
      description:
        "Triggers the wallet's Sign In With Solana feature. The result must be verified on a server before trusting the identity.",
      button: "Sign In With Wallet",
      signingIn: "Signing in...",
      notSignedIn: "Not signed in",
      signedInAs: "Signed in as {address}",
    },
    clientSend: {
      title: "Send Through The Client",
      description:
        "Plans, signs, and submits SPL Memo transactions through the client's transaction-sending capability — no popup and no wallet involvement. The client's own payer signer is the fee payer, so the app signs and pays on its own.",
      payer: "Fee payer (client signer)",
      noPayer: "unavailable",
      payerHint:
        "The client signer is still loading. It also starts with a zero balance — use the airdrop card below to fund it before sending.",
      single: "useSolanaSendTransaction",
      batch: "useSolanaSendTransactions",
      sendSingle: "Send 1 Via Client",
      sendBatch: "Send 2 Via Client",
      noSend: "No client send yet",
      whenToUse:
        "When to use: your app owns the signing keys — relayer, server-side, or backend signing flows where the client signs and pays without a wallet in the loop.",
    },
    solanaPay: {
      request: {
        title: "Solana Pay Request And QR",
        description:
          "Merchant side: build a solana: transfer request, generate a payment reference, and render it as a QR code. The reference is what lets you find the payment on chain later, so the QR and the settlement check must use the same request.",
        networkNotice:
          'This demo runs on devnet, and a solana: URL does not say which network to use, so switch the paying wallet to devnet before scanning. Phantom on Android may then warn "Failed to simulate the results of this request" and call the request unsafe. That warning comes from Phantom\'s own simulation, not from this request: the same transfer simulates cleanly on devnet and settles when approved. Check that the recipient and amount Phantom shows match this page before you confirm.',
        recipient: "Recipient address",
        recipientPlaceholder: "Enter the merchant public key",
        useConnectedWallet: "Use connected wallet",
        amount: "Amount in SOL",
        splToken: "SPL token mint (optional)",
        splTokenPlaceholder: "Leave empty for native SOL",
        label: "Label",
        labelPlaceholder: "Vue Solana store",
        message: "Message",
        messagePlaceholder: "Order 1042",
        memo: "Memo",
        memoPlaceholder: "order-1042",
        create: "Create payment request",
        creating: "Creating...",
        verify: "Verify settlement",
        watch: "Watch status",
        stopWatching: "Stop watching",
        reset: "Reset",
        labels: {
          requestUrl: "Request URL",
          reference: "Reference",
          parsedRecipient: "Parsed recipient",
          parsedAmount: "Parsed amount",
          parsedLabel: "Parsed label",
          parsedMemo: "Parsed memo",
          referenceCount: "References in URL",
          polling: "Cheap status polling",
          verificationStatus: "Verification status",
          verified: "Verified",
          signature: "Signature",
          reason: "Reason",
        },
        fallback: {
          noRequest: "No request yet",
          noReference: "No reference yet",
          noRecipient: "No recipient yet",
          notSet: "Not set",
          noLabel: "No label",
          noMemo: "No memo",
          notPolling: "not polling",
          noSignature: "No signature",
          noReason: "none",
        },
        disabled: {
          recipient: "Enter a valid recipient address.",
          splToken: "Enter a valid SPL token mint or leave the field empty.",
          amount: "Enter an amount greater than 0 SOL.",
        },
        hint: "Verification polls getSignaturesForAddress(reference) for up to five seconds, then confirms the transaction pays the expected recipient and amount. A request that was never paid reports expired, because nothing settled under this reference.",
      },
      scanner: {
        title: "Scan And Preview A Payment",
        description:
          "Payer side: scan a merchant QR code or paste the URL, check exactly what the wallet will be asked to pay, then pay it from the connected wallet. Scanned data is untrusted input, so nothing is sent until you press Pay, and the wallet still asks you to approve.",
        start: "Start camera",
        stop: "Stop camera",
        reset: "Reset",
        cameraUnsupported:
          "This browser exposes no camera API. Paste the payment URL below instead.",
        barcodeUnsupported:
          "This browser has no BarcodeDetector, so the camera cannot decode a QR code. Paste the payment URL below instead.",
        urlLabel: "Payment URL",
        urlPlaceholder: "solana:RECIPIENT?amount=0.001&label=Example",
        validate: "Validate URL",
        openInWallet: "Open payment request in a wallet",
        pasteFirst: "Paste a Solana Pay URL first.",
        pay: "Pay with connected wallet",
        paid: "Payment confirmed.",
        viewPayment: "View transaction",
        payDisabled: {
          connectWallet: "Connect a wallet to pay this request.",
          transactionRequest:
            "Transaction requests are built by the merchant's server; open them in a wallet instead.",
          splToken: "This demo pays SOL only; open token payments in a wallet instead.",
          amount: "This request has no amount, so the demo cannot pay it.",
        },
        payFailed: {
          accountNotFound:
            "Your wallet account has no SOL on {cluster}. Fund it (for example with a devnet airdrop) and pay again.",
          insufficientFundsForFee:
            "Your wallet does not have enough SOL on {cluster} to pay the network fee.",
          blockhashNotFound: "The transaction expired before it reached the network. Pay again.",
        },
        labels: {
          scanResult: "Scan result",
          kind: "Kind",
          link: "Link",
          recipient: "Recipient",
          amount: "Amount",
          splToken: "SPL token mint",
          label: "Label",
          message: "Message",
          memo: "Memo",
          references: "References",
        },
        values: {
          transactionRequest: "transaction request",
          transferRequest: "transfer request",
          nativeSol: "native SOL",
          tokenUnits: "token units",
          none: "none",
        },
        fallback: {
          notSet: "Not set",
          noLabel: "No label",
          noMessage: "No message",
          noMemo: "No memo",
        },
        hint: "Never auto-send a scanned request. Show the recipient, amount, token, and memo, then let the user approve the wallet prompt. Settlement is only real once the transaction is confirmed on chain under the reference.",
      },
    },
    airdrop: {
      title: "Airdrop SOL",
      description:
        "Requests a devnet airdrop into the client's payer signer through the client's airdrop capability. Devnet faucets are rate-limited, so errors here are usually temporary.",
      request: "Airdrop 1 SOL",
      connectHint: "Waiting for the client signer to be ready.",
      signature: "Signature: {signature}",
      noSignature: "No airdrop yet",
    },
  },
};
