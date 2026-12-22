export default {
  navigation: {
    primary: {
      getStarted: "Erste Schritte",
      concepts: "Konzepte",
      guides: "Anleitungen",
      demo: "Demo",
      roadmap: "Roadmap",
    },
    sidebar: {
      ariaLabel: "Dokumentationsnavigation",
      start: "Start",
      overview: "Übersicht",
      gettingStarted: "Erste Schritte",
      agentSkill: "Agent-Skill",
      troubleshooting: "Fehlerbehebung",
      concepts: "Konzepte",
      solanaForVueDevelopers: "Solana für Vue-Entwickler",
      clusters: "Cluster",
      guides: "Anleitungen",
      migration: "Migrationsleitfaden",
      rpcAndClusters: "RPC und Cluster",
      wallets: "Wallets",
      accountReads: "Kontolesevorgänge",
      transactions: "Transaktionen",
      solanaPay: "Solana Pay",
      messageSigning: "Nachrichtensignierung",
      errors: "Fehler",
      packages: "Pakete",
      corePackage: "{'@'}vue-solana/core",
      vuePackage: "{'@'}vue-solana/vue",
      nuxtPackage: "{'@'}vue-solana/nuxt",
      examples: "Beispiele",
      liveDemo: "Live-Demo",
      vueVite: "Vue Vite",
      nuxt: "Nuxt",
      showcase: "Showcase",
      roadmap: "Roadmap",
      roadmapPage: "Roadmap",
      developers: "Entwickler",
      project: "Projekt",
      about: "Über",
      contact: "Kontakt",
      privacy: "Datenschutz",
    },
    external: {
      ariaLabel: "Externe Links",
      github: "GitHub",
      npm: "npm",
    },
    language: {
      label: "Sprache",
      change: "Sprache ändern, aktuelle Sprache ist {language}",
    },
    version: {
      label: "Version",
      switchTo: "Dokumentationsversion wechseln, aktuelle Version ist {version}",
      latest: "Neueste",
      archivedBannerTitle: "Sie sehen archivierte Dokumentation für {version}.",
      archivedBannerBody:
        "Diese Version dokumentiert {packageLine} und entspricht möglicherweise nicht dem neuesten Paketverhalten.",
      viewLatest: "Neueste Dokumentation ansehen",
    },
  },
  search: {
    placeholder: "Dokumentation durchsuchen...",
  },
  common: {
    no: "Nein",
    yes: "Ja",
  },
  footer: {
    releasedUnder: "Veröffentlicht unter der",
    mitLicense: "MIT-Lizenz.",
  },
  showcase: {
    visitSite: "Seite besuchen",
    logoAlt: "{name}-Logo",
  },
  landing: {
    eyebrow: "Vue + Solana, ganz einfach",
    title: "Solana-Apps mit Vue und Nuxt bauen.",
    description:
      "Vue Solana bietet typisierte, reaktive Composables für RPC-Lesevorgänge, Wallet-Verbindungen, Signierung und Solana-Pay-Abläufe — gebaut auf Solana Kit, nicht als web3.js-Wrapper.",
    primaryAction: "Erste Schritte",
    secondaryAction: "Live-Demo",
    docsAction: "Doku lesen",
    starAction: "Auf GitHub sternen",
    install: "pnpm add {'@'}vue-solana/vue {'@'}solana/kit",
    packages: {
      eyebrow: "Die Pakete",
      title: "Drei Pakete, ein Ökosystem",
      description:
        "Wähle die Ebene, die du brauchst. Jedes Paket baut auf dem darunter auf und bleibt klein, typisiert und Kit-nativ.",
      downloads: "{count} Downloads pro Woche",
      core: {
        description:
          "Framework-agnostische Konfiguration, RPC-Clients, Wallet-Helfer, Transaktionen und Fehler.",
      },
      vue: {
        description:
          "Vue-Plugin und Composables für Wallets, Lesevorgänge, Signierung und Transaktionen.",
      },
      nuxt: {
        description:
          "Nuxt-Modul mit Auto-Imports, SSR-sicherer Laufzeitkonfiguration und fertigem Plugin.",
      },
    },
    features: {
      eyebrow: "Warum Vue Solana",
      title: "Alles, was du brauchst – nichts Überflüssiges",
      kit: {
        title: "Kit-first",
        description:
          "Auf {'@'}solana/kit mit modernen Typen aufgebaut, kein Legacy-web3.js-Wrapper.",
      },
      reactive: {
        title: "Reaktiv von Grund auf",
        description:
          "Composables liefern Vue-Refs, die Verbindungs-, Wallet- und Anfragezustand verfolgen.",
      },
      wallets: {
        title: "Echte Wallet-Abläufe",
        description:
          "Wallet Standard, Mobile Wallet Adapter und iOS-Browser-Wallets hinter einer API.",
      },
      typed: {
        title: "Typisiert und schlank",
        description: "Striktes TypeScript, tree-shakeable Exporte und keine versteckte Laufzeit.",
      },
    },
    showcase: {
      eyebrow: "Gebaut mit Vue Solana",
      title: "Im Einsatz in echten Apps",
      description: "Sieh dir die Pakete Ende-zu-Ende in Produktion an.",
      viewAll: "Alle Apps ansehen",
      payvand:
        "Verwandle jedes Handy in eine Solana-Kasse. Gebaut mit Nuxt und den Vue-Solana-Solana-Pay-Composables.",
    },
    faq: {
      eyebrow: "FAQ",
      title: "Häufige Fragen",
      description: "Ein paar Dinge, die vor dem Start oft gefragt werden.",
      items: [
        {
          question: "Welches Solana-SDK verwendet Vue Solana?",
          answer:
            "Vue Solana basiert auf Solana Kit ({'@'}solana/kit). Es stellt Kit-first-Composables bereit und re-exportiert Kit, sodass du es nicht separat installieren musst.",
        },
        {
          question: "Funktioniert es mit Vue und Nuxt?",
          answer:
            "Ja. Verwende {'@'}vue-solana/vue für Vue-Apps oder {'@'}vue-solana/nuxt für Nuxt mit Auto-Imports und SSR-sicherer Laufzeitkonfiguration.",
        },
        {
          question: "Welche Wallets werden unterstützt?",
          answer:
            "Browser-Wallets über Wallet Standard, Android über den Mobile Wallet Adapter und iOS-Browser-Wallets — alles hinter einer Wallet-API.",
        },
        {
          question: "Ist es produktionsbereit?",
          answer:
            "Die Pakete sind auf npm veröffentlicht und werden in echten Apps genutzt. Sieh in der Roadmap und Doku den aktuellen Status der einzelnen Funktionen nach.",
        },
      ],
    },
  },
  demo: {
    seo: {
      title: "Live-Demo - Vue Solana",
      description:
        "Entdecke Vue-Solana-Composables für Devnet-RPC, Wallet-Erkennung, Nachrichtensignierung und Transaktionen.",
    },
    fallback: {
      noBalance: "Kein Guthaben geladen",
      noSignature: "Noch keine Signatur",
      notConnected: "Nicht verbunden",
      notLoaded: "Noch nicht geladen",
      none: "Keine",
    },
    status: {
      confirmed: "bestätigt",
      connected: "verbunden",
      error: "Fehler",
      expired: "abgelaufen",
      finalized: "finalisiert",
      found: "gefunden",
      idle: "inaktiv",
      loading: "lädt",
      pending: "ausstehend",
      planned: "geplant",
      planning: "wird geplant",
      ready: "bereit",
      running: "läuft",
      scanning: "scannt",
      sent: "gesendet",
      sending: "wird gesendet",
      simulated: "simuliert",
      simulating: "wird simuliert",
      signed: "signiert",
      signing: "wird signiert",
      success: "Erfolg",
      waiting: "wartet",
    },
    hero: {
      eyebrow: "Live-Devnet-Demo",
      title: "Vue Solana in einer echten Nuxt-App",
      description:
        "Diese Seite verwendet die neuesten veröffentlichten Vue-Solana-Pakete. Probiere RPC-Lesevorgänge, Guthabenabfragen, Wallet-Standard-Erkennung, Verbinden/Trennen, Nachrichtensignierung, Kit-Wallet-Account-Signer, eine kleine echte Devnet-Überweisung, clientseitig gesendete Transaktionen, Devnet-Airdrops sowie Solana-Pay-Anfragen mit QR-Scan aus.",
      versionsLabel: "Versionen der Vue-Solana-Pakete",
    },
    rpc: {
      title: "Modul- und RPC-Status",
      checkAgain: "RPC erneut prüfen",
      labels: {
        pluginInstalled: "Plugin installiert",
        cluster: "Cluster",
        endpoint: "RPC-Endpunkt",
        wsEndpoint: "WebSocket-Endpunkt",
        latestBlockhash: "Neuester Blockhash",
        error: "RPC-Fehler",
      },
    },
    directConnection: {
      title: "Direkter Kit-Client-Aufruf",
      description: "Ruft {method} direkt über die RPC des Kit-Clients auf.",
      load: "Blockhash laden",
      blockhash: "Blockhash:",
    },
    balance: {
      title: "Guthabenabfrage",
      publicKey: "Adresse",
      publicKeyPlaceholder: "Solana-Adresse eingeben",
      refresh: "Guthaben aktualisieren",
      lamports: "Lamports:",
      sol: "SOL:",
    },
    wallet: {
      title: "Wallets",
      description:
        "Klicke auf {loadWallets}, um Solana-Wallet-Standard-Browser-Wallets und unterstützte mobile Wallets zu erkennen. Installiere Phantom, Solflare, Backpack oder eine andere Standard-Wallet und stelle sie auf Devnet um.",
      loadWallets: "Wallets laden",
      refreshWallets: "Wallets aktualisieren",
      connect: "Verbinden",
      disconnect: "Trennen",
      deselect: "Wallet abwählen",
      copyAddress: "Adresse kopieren",
      copyAddressAria: "Wallet-Adresse kopieren",
      notLoaded: "Die Wallet-Erkennung wurde noch nicht geladen.",
      noneDetected:
        "Keine Wallets erkannt. Installiere eine Solana-Wallet-Erweiterung oder nutze eine unterstützte mobile Wallet und aktualisiere anschließend die Wallets.",
      iconAlt: "{name}-Symbol",
      labels: {
        discoveredWallets: "Erkannte Wallets",
        selectedWallet: "Ausgewählte Wallet",
        configured: "Wallet konfiguriert",
        publicKey: "Adresse",
      },
      status: {
        connecting: "wird verbunden",
        disconnecting: "wird getrennt",
        connected: "verbunden",
        notConnected: "nicht verbunden",
      },
      toast: {
        connected: "Wallet verbunden",
        connectedFallback: "Mit der ausgewählten Wallet verbunden.",
        connectionFailed: "Wallet-Verbindung fehlgeschlagen",
        connectionFailedFallback: "Verbindung zur ausgewählten Wallet nicht möglich.",
        disconnected: "Wallet getrennt",
        disconnectedFallback: "Von der ausgewählten Wallet getrennt.",
        disconnectionFailed: "Trennen der Wallet fehlgeschlagen",
        disconnectionFailedFallback: "Trennen von der ausgewählten Wallet nicht möglich.",
        copied: "Wallet-Adresse kopiert",
        copyFailed: "Kopieren fehlgeschlagen",
        copyFailedFallback: "Wallet-Adresse konnte nicht kopiert werden.",
      },
    },
    mockTransaction: {
      title: "Generischer Transaktionsstatus",
      description:
        "Führt einen Mock-Handler aus, um Lade-, Fehler- und Signaturzustände zu testen.",
      run: "Mock-Transaktion ausführen",
      signature: "Signatur:",
    },
    simulateTransaction: {
      title: "Transaktion simulieren",
      description:
        "Zeigt eine Vorschau einer Demo-Memo-Transaktion, ohne sie zu senden, SOL auszugeben oder eine Wallet bzw. einen Client-Payer zu benötigen. Prüfe vor dem Senden Programmfehler, Gebühren, Logs und Guthabenänderungen.",
      run: "Transaktion simulieren",
      notRun: "Noch nicht ausgeführt",
      lamports: "Lamports",
      labels: {
        err: "Programmfehler",
        fee: "Gebühr",
        units: "Compute-Einheiten",
        logs: "Logs",
        balanceChanges: "Guthabenänderungen",
      },
    },
    sendPolicy: {
      title: "Sende-Richtlinie",
      description:
        "Ermittelt ein empfohlenes Gebührenbudget, die Aktualität des Blockhash und die Bestätigungsabsicht aus einer simulierten Memo-Transaktion. Es wird nichts signiert oder gesendet.",
      run: "Richtlinie auflösen",
      noCaps: "keine",
      labels: {
        feeBudget: "Gebührenbudget",
        computeUnitLimit: "Compute-Einheiten-Limit",
        computeUnitPrice: "Preis (µLamports/CU)",
        estimatedFee: "Geschätzte Gebühr",
        lifetime: "Blockhash-Lebensdauer",
        confirmation: "Bestätigungsabsicht",
        cappedBy: "Begrenzt durch",
        notes: "Hinweise",
      },
    },
    messageSigning: {
      title: "Nachrichtensignierung",
      description:
        "Signiert eine beliebige Nachricht mit der verbundenen Wallet. Damit wird der Besitz der Wallet nachgewiesen, ohne eine Transaktion zu senden oder Devnet-Guthaben zu berühren.",
      walletReady: "Wallet bereit",
      capability: "Nachrichtensignierung",
      messageLabel: "Zu signierende Nachricht",
      messagePlaceholder: "Nachricht eingeben, die die Wallet signieren soll",
      sign: "Nachricht signieren",
      signature: "Signatur:",
      signedMessage: "Signierte Nachricht:",
      defaultMessage: "Bei Vue Solana auf Devnet anmelden",
      disabled: {
        selectWallet: "Wähle zuerst eine erkannte Wallet aus.",
        connectWallet:
          "Verbinde die ausgewählte Wallet, um die Nachrichtensignierung zu aktivieren.",
        unsupported: "Die ausgewählte Wallet unterstützt keine Nachrichtensignierung.",
        enterMessage: "Gib eine Nachricht zum Signieren ein.",
      },
    },
    walletAccountSigners: {
      title: "Wallet-Account-Signer (Kit)",
      description:
        "Stellt das ausgewählte Wallet-Konto als Kit-Signer-Interfaces bereit. Dies signiert eine Nachricht über einen MessageModifyingSigner und zeigt den Kit-nativen Integrationspfad.",
      account: "Ausgewähltes Konto",
      messageSigner: "MessageModifyingSigner",
      chain: "Chain",
      sameAccountNote:
        "Alle drei Adapter umschließen dasselbe verbundene Konto, daher sind ihre Adressen identisch.",
      messageLabel: "Zu signierende Nachricht",
      messagePlaceholder: "Nachricht eingeben, die der Kit-Signer signieren soll",
      sign: "Mit Kit-Signer signieren",
      signature: "Signatur:",
      signedMessage: "Signierte Nachricht:",
      defaultMessage: "Bei Vue Solana mit einem Kit-Signer anmelden",
      disabled: {
        selectAccount: "Wähle zuerst ein Wallet-Konto aus und verbinde es.",
        connectWallet: "Verbinde die ausgewählte Wallet, um Wallet-Account-Signer zu verwenden.",
        enterMessage: "Gib eine Nachricht zum Signieren ein.",
      },
    },
    tokenAccounts: {
      title: "SPL-Token-Konten",
      description:
        "Lädt die SPL-Token-Konten der verbundenen Wallet und prüft das Guthaben eines bestimmten Tokens anhand der Mint-Adresse. Für die Kontoliste ist eine verbundene Wallet erforderlich.",
      refresh: "Konten aktualisieren",
      mintLabel: "Mint-Adresse",
      mintPlaceholder: "Token-Mint-Adresse eingeben",
      refreshBalance: "Guthaben prüfen",
      labels: {
        accounts: "Token-Konten:",
        balance: "Guthaben:",
      },
    },
    transfer: {
      title: "Echte Devnet-Überweisung",
      description:
        "Sendet eine echte Überweisung von der verbundenen Wallet und wartet auf die Bestätigung. Nutze Devnet, gib eine Empfängeradresse ein und beginne mit einem kleinen Betrag wie {amount} SOL.",
      recipient: "Empfängeradresse",
      recipientPlaceholder: "Empfängeradresse eingeben",
      amount: "Betrag in SOL",
      send: "Devnet-Überweisung senden",
      signature: "Signatur:",
      explorer: "Explorer:",
      whenToUse:
        "Wann verwenden: Wenn der Nutzer zahlt und in seiner Wallet zustimmen muss — persönliche Überweisungen und alle Aktionen, die im Namen eines verbundenen Nutzers ausgeführt werden.",
      viewTransaction: "Transaktion ansehen",
      labels: {
        walletReady: "Wallet bereit",
        submittedSignature: "Gesendete Signatur",
        confirmationState: "Bestätigungsstatus",
      },
      disabled: {
        selectWallet: "Wähle zuerst eine erkannte Wallet aus.",
        connectWallet: "Verbinde die ausgewählte Wallet, um Überweisungen zu aktivieren.",
        recipient: "Gib eine gültige Solana-Empfängeradresse ein.",
        amount: "Gib einen Betrag größer als 0 SOL ein.",
      },
    },
    sections: {
      connection: {
        eyebrow: "Devnet-RPC",
        title: "Verbindung & RPC",
        description: "Plugin-Status, Cluster-Details und ein direkter Kit-Client-Aufruf.",
      },
      balances: {
        eyebrow: "Guthaben",
        title: "Guthaben & Token",
        description: "Lamport- und SOL-Guthaben sowie SPL-Token-Konten.",
      },
      wallets: {
        eyebrow: "Wallet-Standard",
        title: "Wallets",
        description: "Solana-Wallet-Standard-Wallets erkennen, auswählen, verbinden und verwalten.",
      },
      signing: {
        eyebrow: "Signierung",
        title: "Signierung & Transaktionen",
        description:
          "Nachrichtensignierung, Sign In With Solana, Überweisungen, clientseitig gesendete Transaktionen und generischer Transaktionsstatus.",
      },
      pay: {
        eyebrow: "Solana Pay",
        title: "Solana Pay",
        description:
          "Solana-Pay-Überweisungsanfragen auf devnet erstellen, als QR-Code darstellen, scannen und verifizieren.",
      },
      live: {
        eyebrow: "Kit-reaktiv",
        title: "Live-Daten",
        description:
          "Kit-reaktive Composables: einmalige Anfragen, WebSocket-Subscriptions, slot-verfolgte Daten und SWR-Caching.",
      },
    },
    liveData: {
      trackedAddressEyebrow: "Verfolgtes Konto",
      trackedAddress: "Verfolgte Adresse",
      noData: "Noch keine Daten",
      request: {
        title: "useSolanaRequest",
        description:
          "Einmalige HTTP-RPC-Anfrage, die bei Änderung ihrer Quelle erneut ausgelöst wird, mit Stale-While-Revalidate.",
      },
      subscription: {
        title: "useSolanaSubscription",
        description: "Live-Slot-Benachrichtigungen über die WebSocket-RPC.",
      },
      tracked: {
        title: "useSolanaTrackedData",
        description: "Abruf plus Subscription, zwischen beiden Quellen slot-dedupliziert.",
      },
      swr: {
        title: "useSolanaRequestSwr",
        description:
          "Cache-key-basierte Anfrage mit Stale-While-Revalidate. Wenn die Karte ausgeblendet und wieder eingeblendet wird, wird sie neu eingebunden: zwischengespeicherte Daten erscheinen sofort, während die Anfrage erneut validiert wird.",
        toggleHide: "Karte ausblenden",
        toggleShow: "Karte einblenden",
        hidden: "Karte ausgeblendet",
      },
    },
    signIn: {
      title: "Sign In With Solana",
      description:
        "Löst die Sign-In-With-Solana-Funktion der Wallet aus. Das Ergebnis muss auf einem Server verifiziert werden, bevor die Identität als vertrauenswürdig gilt.",
      button: "Mit Wallet anmelden",
      signingIn: "Anmeldung läuft...",
      notSignedIn: "Nicht angemeldet",
      signedInAs: "Angemeldet als {address}",
    },
    clientSend: {
      title: "Über den Client senden",
      description:
        "Plant, signiert und übermittelt SPL-Memo-Transaktionen über die Transaktions-Sendefunktion des Clients — ohne Popup und ohne Wallet. Der eigene Payer-Signer des Clients ist der Gebührenzahler, die App signiert und zahlt also selbst.",
      payer: "Gebührenzahler (Client-Signer)",
      noPayer: "nicht verfügbar",
      payerHint:
        "Der Client-Signer lädt noch. Er startet außerdem mit einem Guthaben von null — nutze die Airdrop-Karte unten, um ihn vor dem Senden aufzuladen.",
      single: "useSolanaSendTransaction",
      batch: "useSolanaSendTransactions",
      sendSingle: "1 über Client senden",
      sendBatch: "2 über Client senden",
      noSend: "Noch kein Client-Versand",
      whenToUse:
        "Wann verwenden: Wenn deine App die Signaturschlüssel besitzt — Relayer-, Server- oder Backend-Signaturflüsse, bei denen der Client ohne Wallet signiert und zahlt.",
    },
    solanaPay: {
      request: {
        title: "Solana-Pay-Anfrage und QR-Code",
        description:
          "Händlerseite: Erstelle eine solana:-Überweisungsanfrage, generiere eine Zahlungsreferenz und stelle sie als QR-Code dar. Über die Referenz findest du die Zahlung später on chain, deshalb müssen QR-Code und Settle-Prüfung dieselbe Anfrage verwenden.",
        networkNotice:
          "Diese Demo läuft auf Devnet, und eine solana:-URL legt kein Netzwerk fest. Stelle die zahlende Wallet deshalb vor dem Scannen auf Devnet um. Phantom auf Android kann dann „Failed to simulate the results of this request“ anzeigen und die Anfrage als unsicher einstufen. Diese Warnung stammt aus Phantoms eigener Simulation, nicht aus dieser Anfrage: Dieselbe Überweisung lässt sich auf Devnet fehlerfrei simulieren und wird nach der Bestätigung abgewickelt. Prüfe vor dem Bestätigen, ob Empfänger und Betrag in Phantom mit dieser Seite übereinstimmen.",
        recipient: "Empfängeradresse",
        recipientPlaceholder: "Öffentlichen Schlüssel des Händlers eingeben",
        useConnectedWallet: "Verbundene Wallet verwenden",
        amount: "Betrag in SOL",
        splToken: "SPL-Token-Mint (optional)",
        splTokenPlaceholder: "Für natives SOL leer lassen",
        label: "Label",
        labelPlaceholder: "Vue-Solana-Shop",
        message: "Nachricht",
        messagePlaceholder: "Bestellung 1042",
        memo: "Memo",
        memoPlaceholder: "bestellung-1042",
        create: "Zahlungsanfrage erstellen",
        creating: "Wird erstellt...",
        verify: "Zahlungseingang prüfen",
        watch: "Status beobachten",
        stopWatching: "Beobachtung stoppen",
        reset: "Zurücksetzen",
        labels: {
          requestUrl: "Anfrage-URL",
          reference: "Referenz",
          parsedRecipient: "Gelesener Empfänger",
          parsedAmount: "Gelesener Betrag",
          parsedLabel: "Gelesenes Label",
          parsedMemo: "Gelesenes Memo",
          referenceCount: "Referenzen in der URL",
          polling: "Günstiges Status-Polling",
          verificationStatus: "Prüfstatus",
          verified: "Verifiziert",
          signature: "Signatur",
          reason: "Grund",
        },
        fallback: {
          noRequest: "Noch keine Anfrage",
          noReference: "Noch keine Referenz",
          noRecipient: "Noch kein Empfänger",
          notSet: "Nicht gesetzt",
          noLabel: "Kein Label",
          noMemo: "Kein Memo",
          notPolling: "kein Polling",
          noSignature: "Keine Signatur",
          noReason: "keiner",
        },
        disabled: {
          recipient: "Gib eine gültige Empfängeradresse ein.",
          splToken: "Gib einen gültigen SPL-Token-Mint ein oder lass das Feld leer.",
          amount: "Gib einen Betrag größer als 0 SOL ein.",
        },
        hint: "Die Prüfung pollt getSignaturesForAddress(reference) bis zu fünf Sekunden lang und bestätigt dann, dass die Transaktion den erwarteten Empfänger und Betrag bezahlt. Eine nie bezahlte Anfrage meldet expired, weil unter dieser Referenz nichts abgewickelt wurde.",
      },
      scanner: {
        title: "Zahlung scannen und prüfen",
        description:
          "Zahlerseite: Scanne einen Händler-QR-Code oder füge die URL ein, prüfe genau, was die Wallet zahlen soll, und zahle dann mit der verbundenen Wallet. Gescannte Daten sind nicht vertrauenswürdig, daher wird nichts gesendet, bevor du auf Bezahlen drückst, und die Wallet fragt trotzdem nach deiner Bestätigung.",
        start: "Kamera starten",
        stop: "Kamera stoppen",
        reset: "Zurücksetzen",
        cameraUnsupported:
          "Dieser Browser bietet keine Kamera-API. Füge stattdessen die Zahlungs-URL unten ein.",
        barcodeUnsupported:
          "Dieser Browser hat keinen BarcodeDetector, daher kann die Kamera keinen QR-Code lesen. Füge stattdessen die Zahlungs-URL unten ein.",
        urlLabel: "Zahlungs-URL",
        urlPlaceholder: "solana:EMPFÄNGER?amount=0.001&label=Beispiel",
        validate: "URL prüfen",
        openInWallet: "Zahlungsanfrage in einer Wallet öffnen",
        pasteFirst: "Füge zuerst eine Solana-Pay-URL ein.",
        pay: "Mit verbundener Wallet bezahlen",
        paid: "Zahlung bestätigt.",
        viewPayment: "Transaktion ansehen",
        payDisabled: {
          connectWallet: "Verbinde eine Wallet, um diese Anfrage zu bezahlen.",
          transactionRequest:
            "Transaktionsanfragen erstellt der Server des Händlers; öffne sie stattdessen in einer Wallet.",
          splToken: "Diese Demo zahlt nur SOL; öffne Token-Zahlungen stattdessen in einer Wallet.",
          amount: "Diese Anfrage hat keinen Betrag, daher kann die Demo sie nicht bezahlen.",
        },
        payFailed: {
          accountNotFound:
            "Ihr Wallet-Konto hat kein SOL auf {cluster}. Laden Sie es auf (zum Beispiel per Devnet-Airdrop) und zahlen Sie erneut.",
          insufficientFundsForFee:
            "Ihr Wallet hat auf {cluster} nicht genug SOL für die Netzwerkgebühr.",
          blockhashNotFound:
            "Die Transaktion ist abgelaufen, bevor sie das Netzwerk erreicht hat. Zahlen Sie erneut.",
        },
        labels: {
          scanResult: "Scan-Ergebnis",
          kind: "Art",
          link: "Link",
          recipient: "Empfänger",
          amount: "Betrag",
          splToken: "SPL-Token-Mint",
          label: "Label",
          message: "Nachricht",
          memo: "Memo",
          references: "Referenzen",
        },
        values: {
          transactionRequest: "Transaktionsanfrage",
          transferRequest: "Überweisungsanfrage",
          nativeSol: "natives SOL",
          tokenUnits: "Token-Einheiten",
          none: "keine",
        },
        fallback: {
          notSet: "Nicht gesetzt",
          noLabel: "Kein Label",
          noMessage: "Keine Nachricht",
          noMemo: "Kein Memo",
        },
        hint: "Sende eine gescannte Anfrage niemals automatisch. Zeige Empfänger, Betrag, Token und Memo an und lass den Nutzer die Wallet-Abfrage bestätigen. Der Zahlungseingang ist erst echt, wenn die Transaktion unter der Referenz on chain bestätigt ist.",
      },
    },
    airdrop: {
      title: "SOL-Airdrop",
      description:
        "Fordert einen Devnet-Airdrop an den Payer-Signer des Clients über die Airdrop-Funktion des Clients an. Devnet-Faucets sind ratenbegrenzt, Fehler hier sind daher meist vorübergehend.",
      request: "1 SOL per Airdrop anfordern",
      connectHint: "Warte auf den Client-Signer.",
      signature: "Signatur: {signature}",
      noSignature: "Noch kein Airdrop",
    },
  },
};
