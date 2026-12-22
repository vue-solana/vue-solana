export default {
  navigation: {
    primary: {
      getStarted: "Commencer",
      concepts: "Concepts",
      guides: "Guides",
      demo: "Démo",
      roadmap: "Feuille de route",
    },
    sidebar: {
      ariaLabel: "Navigation de la documentation",
      start: "Démarrer",
      overview: "Vue d'ensemble",
      gettingStarted: "Premiers pas",
      agentSkill: "Compétence pour agent",
      troubleshooting: "Dépannage",
      concepts: "Concepts",
      solanaForVueDevelopers: "Solana pour les développeurs Vue",
      clusters: "Clusters",
      guides: "Guides",
      migration: "Guide de migration",
      rpcAndClusters: "RPC et clusters",
      wallets: "Wallets",
      accountReads: "Lectures de comptes",
      transactions: "Transactions",
      solanaPay: "Solana Pay",
      messageSigning: "Signature de messages",
      errors: "Erreurs",
      packages: "Packages",
      corePackage: "{'@'}vue-solana/core",
      vuePackage: "{'@'}vue-solana/vue",
      nuxtPackage: "{'@'}vue-solana/nuxt",
      examples: "Exemples",
      liveDemo: "Démo en direct",
      vueVite: "Vue Vite",
      nuxt: "Nuxt",
      showcase: "Vitrine",
      roadmap: "Feuille de route",
      roadmapPage: "Feuille de route",
      developers: "Développeurs",
      project: "Projet",
      about: "À propos",
      contact: "Contact",
      privacy: "Confidentialité",
    },
    external: {
      ariaLabel: "Liens externes",
      github: "GitHub",
      npm: "npm",
    },
    language: {
      label: "Langue",
      change: "Changer de langue, la langue actuelle est {language}",
    },
    version: {
      label: "Version",
      switchTo: "Changer la version de la documentation, la version actuelle est {version}",
      latest: "Dernière",
      archivedBannerTitle: "Vous consultez la documentation archivée pour {version}.",
      archivedBannerBody:
        "Cette version documente {packageLine} et peut ne pas correspondre au comportement le plus récent du paquet.",
      viewLatest: "Voir la dernière documentation",
    },
  },
  search: {
    placeholder: "Rechercher dans la documentation...",
  },
  common: {
    no: "Non",
    yes: "Oui",
  },
  footer: {
    releasedUnder: "Publié sous la",
    mitLicense: "licence MIT.",
  },
  showcase: {
    visitSite: "Visiter le site",
    logoAlt: "Logo de {name}",
  },
  landing: {
    eyebrow: "Vue + Solana, en toute simplicité",
    title: "Créez des apps Solana avec Vue et Nuxt.",
    description:
      "Vue Solana fournit des composables typés et réactifs pour les lectures RPC, la connexion de wallets, la signature et les flux Solana Pay — construits sur Solana Kit, pas sur un wrapper web3.js.",
    primaryAction: "Commencer",
    secondaryAction: "Démo en direct",
    docsAction: "Lire la documentation",
    starAction: "Mettre une étoile sur GitHub",
    install: "pnpm add {'@'}vue-solana/vue {'@'}solana/kit",
    packages: {
      eyebrow: "Les paquets",
      title: "Trois paquets, un écosystème",
      description:
        "Choisissez la couche dont vous avez besoin. Chaque paquet s'appuie sur le précédent et reste léger, typé et natif Kit.",
      downloads: "{count} téléchargements par semaine",
      core: {
        description:
          "Configuration agnostique, clients RPC, utilitaires wallet, transactions et erreurs.",
      },
      vue: {
        description: "Plugin Vue et composables pour wallets, lectures, signature et transactions.",
      },
      nuxt: {
        description:
          "Module Nuxt avec auto-imports, configuration runtime sûre pour le SSR et plugin prêt à l'emploi.",
      },
    },
    features: {
      eyebrow: "Pourquoi Vue Solana",
      title: "Tout ce qu'il faut, rien de superflu",
      kit: {
        title: "Kit-first",
        description:
          "Construit sur {'@'}solana/kit avec des types modernes, pas un wrapper web3.js hérité.",
      },
      reactive: {
        title: "Réactif par conception",
        description:
          "Les composables renvoient des refs Vue qui suivent la connexion, le wallet et les requêtes.",
      },
      wallets: {
        title: "De vrais flux wallet",
        description:
          "Wallet Standard, Mobile Wallet Adapter et wallets navigateur iOS derrière une seule API.",
      },
      typed: {
        title: "Typé et léger",
        description: "TypeScript strict, exports tree-shakeables et aucun runtime caché.",
      },
    },
    showcase: {
      eyebrow: "Construit avec Vue Solana",
      title: "En production dans de vraies apps",
      description: "Découvrez les paquets en action de bout en bout en production.",
      viewAll: "Voir toutes les apps",
      payvand:
        "Transformez n'importe quel téléphone en point de vente Solana. Construit avec Nuxt et les composables Solana Pay de Vue Solana.",
    },
    faq: {
      eyebrow: "FAQ",
      title: "Questions fréquentes",
      description: "Quelques questions courantes avant de se lancer.",
      items: [
        {
          question: "Quel SDK Solana Vue Solana utilise-t-il ?",
          answer:
            "Vue Solana est construit sur Solana Kit ({'@'}solana/kit). Il expose des composables Kit-first et réexporte Kit, vous n'avez donc pas à l'installer séparément.",
        },
        {
          question: "Est-ce compatible avec Vue et Nuxt ?",
          answer:
            "Oui. Utilisez {'@'}vue-solana/vue pour les apps Vue, ou {'@'}vue-solana/nuxt pour Nuxt avec auto-imports et configuration runtime compatible SSR.",
        },
        {
          question: "Quels wallets sont pris en charge ?",
          answer:
            "Les wallets navigateur via Wallet Standard, Android via Mobile Wallet Adapter, et les wallets navigateur iOS — le tout derrière une seule API wallet.",
        },
        {
          question: "Est-ce prêt pour la production ?",
          answer:
            "Les paquets sont publiés sur npm et utilisés dans de vraies apps. Consultez la roadmap et la documentation pour connaître l'état actuel de chaque fonctionnalité.",
        },
      ],
    },
  },
  demo: {
    seo: {
      title: "Démo en direct - Vue Solana",
      description:
        "Découvrez les composables Vue Solana pour le RPC devnet, la découverte de wallets, la signature de messages et les transactions.",
    },
    fallback: {
      noBalance: "Aucun solde chargé",
      noSignature: "Aucune signature pour l'instant",
      notConnected: "Non connecté",
      notLoaded: "Pas encore chargé",
      none: "Aucun",
    },
    status: {
      confirmed: "confirmé",
      connected: "connecté",
      error: "erreur",
      expired: "expiré",
      finalized: "finalisé",
      found: "trouvé",
      idle: "inactif",
      loading: "chargement",
      pending: "en attente",
      planned: "planifié",
      planning: "planification",
      ready: "prêt",
      running: "en cours",
      scanning: "analyse",
      sent: "envoyé",
      sending: "envoi",
      simulated: "simulé",
      simulating: "simulation",
      signed: "signé",
      signing: "signature",
      success: "succès",
      waiting: "attente",
    },
    hero: {
      eyebrow: "Démo devnet en direct",
      title: "Vue Solana dans une vraie application Nuxt",
      description:
        "Cette page exécute les dernières versions publiées des packages Vue Solana. Essayez les lectures RPC, la consultation de soldes, la découverte Wallet Standard, la connexion/déconnexion, la signature de messages, les signers de compte wallet Kit, un petit transfert réel sur devnet, les transactions envoyées par le client, les airdrops devnet et les demandes Solana Pay avec scan de QR codes.",
      versionsLabel: "Versions des packages Vue Solana",
    },
    rpc: {
      title: "État du module et du RPC",
      checkAgain: "Vérifier à nouveau le RPC",
      labels: {
        pluginInstalled: "Plugin installé",
        cluster: "Cluster",
        endpoint: "Endpoint RPC",
        wsEndpoint: "Endpoint WebSocket",
        latestBlockhash: "Dernier blockhash",
        error: "Erreur RPC",
      },
    },
    directConnection: {
      title: "Appel direct au client Kit",
      description: "Appelle {method} directement depuis le RPC du client Kit.",
      load: "Charger le blockhash",
      blockhash: "Blockhash :",
    },
    balance: {
      title: "Consultation du solde",
      publicKey: "Adresse",
      publicKeyPlaceholder: "Saisissez une adresse Solana",
      refresh: "Actualiser le solde",
      lamports: "Lamports :",
      sol: "SOL :",
    },
    wallet: {
      title: "Wallets",
      description:
        "Cliquez sur {loadWallets} pour découvrir les wallets de navigateur Solana Wallet Standard et les wallets mobiles pris en charge. Installez Phantom, Solflare, Backpack ou un autre wallet standard, puis basculez-le sur devnet.",
      loadWallets: "Charger les wallets",
      refreshWallets: "Actualiser les wallets",
      connect: "Connecter",
      disconnect: "Déconnecter",
      deselect: "Désélectionner le wallet",
      copyAddress: "Copier l'adresse",
      copyAddressAria: "Copier l'adresse du wallet",
      notLoaded: "La découverte des wallets n'a pas encore été chargée.",
      noneDetected:
        "Aucun wallet détecté. Installez une extension de wallet Solana ou utilisez un wallet mobile pris en charge, puis actualisez les wallets.",
      iconAlt: "Icône {name}",
      labels: {
        discoveredWallets: "Wallets découverts",
        selectedWallet: "Wallet sélectionné",
        configured: "Wallet configuré",
        publicKey: "Adresse",
      },
      status: {
        connecting: "connexion",
        disconnecting: "déconnexion",
        connected: "connecté",
        notConnected: "non connecté",
      },
      toast: {
        connected: "Wallet connecté",
        connectedFallback: "Connecté au wallet sélectionné.",
        connectionFailed: "Échec de la connexion du wallet",
        connectionFailedFallback: "Impossible de se connecter au wallet sélectionné.",
        disconnected: "Wallet déconnecté",
        disconnectedFallback: "Déconnecté du wallet sélectionné.",
        disconnectionFailed: "Échec de la déconnexion du wallet",
        disconnectionFailedFallback: "Impossible de se déconnecter du wallet sélectionné.",
        copied: "Adresse du wallet copiée",
        copyFailed: "Échec de la copie",
        copyFailedFallback: "Impossible de copier l'adresse du wallet.",
      },
    },
    mockTransaction: {
      title: "État de transaction générique",
      description:
        "Exécute un gestionnaire asynchrone simulé pour tester les états de chargement, d'erreur et de signature.",
      run: "Lancer la transaction simulée",
      signature: "Signature :",
    },
    simulateTransaction: {
      title: "Simuler une transaction",
      description:
        "Affiche un aperçu d'une transaction mémo de démonstration sans l'envoyer, sans dépenser de SOL et sans wallet ni payeur client. Inspectez les erreurs du programme, les frais, les journaux et les changements de solde avant l'envoi.",
      run: "Simuler la transaction",
      notRun: "Pas encore exécutée",
      lamports: "lamports",
      labels: {
        err: "Erreur du programme",
        fee: "Frais",
        units: "Unités de calcul",
        logs: "Journaux",
        balanceChanges: "Changements de solde",
      },
    },
    sendPolicy: {
      title: "Politique d’envoi",
      description:
        "Résout un budget de frais indicatif, la fraîcheur du blockhash et l’intention de confirmation à partir d’une transaction mémo simulée. Rien n’est signé ni envoyé.",
      run: "Résoudre la politique d’envoi",
      noCaps: "aucune",
      labels: {
        feeBudget: "Budget de frais",
        computeUnitLimit: "Limite d’unités de calcul",
        computeUnitPrice: "Prix (µlamports/CU)",
        estimatedFee: "Frais estimés",
        lifetime: "Validité du blockhash",
        confirmation: "Intention de confirmation",
        cappedBy: "Plafonné par",
        notes: "Notes",
      },
    },
    messageSigning: {
      title: "Signature de messages",
      description:
        "Signe un message arbitraire avec le wallet connecté. Cela prouve la possession du wallet sans soumettre de transaction ni toucher aux soldes devnet.",
      walletReady: "Wallet prêt",
      capability: "Signature de messages",
      messageLabel: "Message à signer",
      messagePlaceholder: "Saisissez un message à faire signer par le wallet",
      sign: "Signer le message",
      signature: "Signature :",
      signedMessage: "Message signé :",
      defaultMessage: "Connexion à Vue Solana sur devnet",
      disabled: {
        selectWallet: "Sélectionnez d'abord un wallet découvert.",
        connectWallet: "Connectez le wallet sélectionné pour activer la signature de messages.",
        unsupported: "Le wallet sélectionné ne prend pas en charge la signature de messages.",
        enterMessage: "Saisissez un message à signer.",
      },
    },
    walletAccountSigners: {
      title: "Signers de compte wallet (Kit)",
      description:
        "Expose le compte wallet sélectionné sous forme d'interfaces de signer Kit. Cela signe un message via un MessageModifyingSigner et montre le parcours d'intégration natif de Kit.",
      account: "Compte sélectionné",
      messageSigner: "MessageModifyingSigner",
      chain: "Chaîne",
      sameAccountNote:
        "Les trois adaptateurs enveloppent le même compte connecté, leurs adresses sont donc identiques.",
      messageLabel: "Message à signer",
      messagePlaceholder: "Saisissez un message à faire signer par le signer Kit",
      sign: "Signer avec le signer Kit",
      signature: "Signature :",
      signedMessage: "Message signé :",
      defaultMessage: "Connexion à Vue Solana avec un signer Kit",
      disabled: {
        selectAccount: "Sélectionnez et connectez d'abord un compte wallet.",
        connectWallet:
          "Connectez le wallet sélectionné pour utiliser les signers de compte wallet.",
        enterMessage: "Saisissez un message à signer.",
      },
    },
    tokenAccounts: {
      title: "Comptes de tokens SPL",
      description:
        "Charge les comptes de tokens SPL du wallet connecté et vérifie le solde d'un token précis par adresse de mint. Une connexion de wallet est nécessaire pour la liste des comptes.",
      refresh: "Actualiser les comptes",
      mintLabel: "Adresse du mint",
      mintPlaceholder: "Saisissez l'adresse d'un mint de token",
      refreshBalance: "Vérifier le solde",
      labels: {
        accounts: "Comptes de tokens :",
        balance: "Solde :",
      },
    },
    transfer: {
      title: "Transfert réel sur devnet",
      description:
        "Envoie un transfert réel depuis le wallet connecté, puis attend la confirmation à l'engagement confirmed. Utilisez devnet, saisissez une adresse de destinataire et commencez par un petit montant tel que {amount} SOL.",
      recipient: "Adresse du destinataire",
      recipientPlaceholder: "Saisissez une adresse de destinataire",
      amount: "Montant en SOL",
      send: "Envoyer le transfert devnet",
      signature: "Signature :",
      explorer: "Explorateur :",
      whenToUse:
        "Quand l'utiliser : l'utilisateur paie et doit approuver dans son wallet — transferts personnels et toute action effectuée pour le compte d'un utilisateur connecté.",
      viewTransaction: "Voir la transaction",
      labels: {
        walletReady: "Wallet prêt",
        submittedSignature: "Signature soumise",
        confirmationState: "État de confirmation",
      },
      disabled: {
        selectWallet: "Sélectionnez d'abord un wallet découvert.",
        connectWallet: "Connectez le wallet sélectionné pour activer les transferts.",
        recipient: "Saisissez une adresse de destinataire Solana valide.",
        amount: "Saisissez un montant supérieur à 0 SOL.",
      },
    },
    sections: {
      connection: {
        eyebrow: "RPC devnet",
        title: "Connexion et RPC",
        description: "État du plugin, détails du cluster et appel direct au client Kit.",
      },
      balances: {
        eyebrow: "Soldes",
        title: "Soldes et tokens",
        description: "Soldes en lamports et en SOL, plus les comptes de tokens SPL.",
      },
      wallets: {
        eyebrow: "Wallet Standard",
        title: "Wallets",
        description:
          "Découvrez, sélectionnez, connectez et gérez les wallets Solana Wallet Standard.",
      },
      signing: {
        eyebrow: "Signature",
        title: "Signature et transactions",
        description:
          "Signature de messages, Sign In With Solana, transferts, transactions envoyées par le client et état de transaction générique.",
      },
      pay: {
        eyebrow: "Solana Pay",
        title: "Solana Pay",
        description:
          "Construisez, affichez, scannez et vérifiez des demandes de transfert Solana Pay sur devnet.",
      },
      live: {
        eyebrow: "Réactivité Kit",
        title: "Données en direct",
        description:
          "Composables réactifs Kit : requêtes ponctuelles, abonnements websocket, données suivies par slot et cache SWR.",
      },
    },
    liveData: {
      trackedAddressEyebrow: "Compte suivi",
      trackedAddress: "Adresse suivie",
      noData: "Aucune donnée pour l'instant",
      request: {
        title: "useSolanaRequest",
        description:
          "Requête RPC HTTP ponctuelle relancée lorsque sa source change, avec stale-while-revalidate.",
      },
      subscription: {
        title: "useSolanaSubscription",
        description: "Notifications de slot en direct via le RPC websocket.",
      },
      tracked: {
        title: "useSolanaTrackedData",
        description:
          "Récupération et abonnement combinés, dédupliqués par slot entre les deux sources.",
      },
      swr: {
        title: "useSolanaRequestSwr",
        description:
          "Requête indexée par clé de cache avec stale-while-revalidate. Masquer puis réafficher la carte la remonte : les données en cache apparaissent immédiatement pendant que la requête se revalide.",
        toggleHide: "Masquer la carte",
        toggleShow: "Afficher la carte",
        hidden: "Carte masquée",
      },
    },
    signIn: {
      title: "Sign In With Solana",
      description:
        "Déclenche la fonctionnalité Sign In With Solana du wallet. Le résultat doit être vérifié sur un serveur avant de faire confiance à l'identité.",
      button: "Se connecter avec le wallet",
      signingIn: "Connexion...",
      notSignedIn: "Non connecté",
      signedInAs: "Connecté en tant que {address}",
    },
    clientSend: {
      title: "Envoyer via le client",
      description:
        "Planifie, signe et soumet des transactions SPL Memo via la capacité d'envoi de transactions du client — sans popup et sans intervention du wallet. Le signer payer du client est le payeur des frais, donc l'application signe et paie elle-même.",
      payer: "Payeur des frais (signer du client)",
      noPayer: "indisponible",
      payerHint:
        "Le signer du client est encore en cours de chargement. Il démarre aussi avec un solde nul — utilisez la carte d'airdrop ci-dessous pour l'alimenter avant d'envoyer.",
      single: "useSolanaSendTransaction",
      batch: "useSolanaSendTransactions",
      sendSingle: "Envoyer 1 via le client",
      sendBatch: "Envoyer 2 via le client",
      noSend: "Aucun envoi client pour l'instant",
      whenToUse:
        "Quand l'utiliser : votre application possède les clés de signature — relais, côté serveur ou flux de signature backend où le client signe et paie sans wallet dans la boucle.",
    },
    solanaPay: {
      request: {
        title: "Demande Solana Pay et QR",
        description:
          "Côté marchand : construisez une demande de transfert solana:, générez une référence de paiement et affichez-la sous forme de QR code. La référence permet de retrouver le paiement on-chain plus tard, donc le QR et la vérification du règlement doivent utiliser la même demande.",
        networkNotice:
          "Cette démo tourne sur devnet, et une URL solana: n'indique pas le réseau à utiliser : passez donc le wallet payeur sur devnet avant de scanner. Phantom sur Android peut alors afficher « Failed to simulate the results of this request » et qualifier la demande de non sûre. Cet avertissement vient de la simulation propre à Phantom, pas de cette demande : le même transfert se simule sans erreur sur devnet et est réglé une fois approuvé. Avant de confirmer, vérifiez que le destinataire et le montant affichés par Phantom correspondent à cette page.",
        recipient: "Adresse du destinataire",
        recipientPlaceholder: "Saisissez la clé publique du marchand",
        useConnectedWallet: "Utiliser le wallet connecté",
        amount: "Montant en SOL",
        splToken: "Mint de token SPL (facultatif)",
        splTokenPlaceholder: "Laisser vide pour du SOL natif",
        label: "Libellé",
        labelPlaceholder: "Boutique Vue Solana",
        message: "Message",
        messagePlaceholder: "Commande 1042",
        memo: "Mémo",
        memoPlaceholder: "order-1042",
        create: "Créer la demande de paiement",
        creating: "Création...",
        verify: "Vérifier le règlement",
        watch: "Suivre le statut",
        stopWatching: "Arrêter le suivi",
        reset: "Réinitialiser",
        labels: {
          requestUrl: "URL de la demande",
          reference: "Référence",
          parsedRecipient: "Destinataire analysé",
          parsedAmount: "Montant analysé",
          parsedLabel: "Libellé analysé",
          parsedMemo: "Mémo analysé",
          referenceCount: "Références dans l'URL",
          polling: "Interrogation de statut légère",
          verificationStatus: "État de la vérification",
          verified: "Vérifié",
          signature: "Signature",
          reason: "Raison",
        },
        fallback: {
          noRequest: "Aucune demande pour l'instant",
          noReference: "Aucune référence pour l'instant",
          noRecipient: "Aucun destinataire pour l'instant",
          notSet: "Non défini",
          noLabel: "Aucun libellé",
          noMemo: "Aucun mémo",
          notPolling: "aucune interrogation",
          noSignature: "Aucune signature",
          noReason: "aucune",
        },
        disabled: {
          recipient: "Saisissez une adresse de destinataire valide.",
          splToken: "Saisissez un mint de token SPL valide ou laissez le champ vide.",
          amount: "Saisissez un montant supérieur à 0 SOL.",
        },
        hint: "La vérification interroge getSignaturesForAddress(reference) pendant cinq secondes au maximum, puis confirme que la transaction paie le destinataire et le montant attendus. Une demande jamais payée est signalée comme expirée, car rien n'a été réglé sous cette référence.",
      },
      scanner: {
        title: "Scanner et prévisualiser un paiement",
        description:
          "Côté payeur : scannez le QR code d'un marchand ou collez l'URL, vérifiez exactement ce que le wallet devra payer, puis payez avec le wallet connecté. Les données scannées ne sont pas fiables : rien n'est envoyé avant que vous appuyiez sur Payer, et le wallet vous demande toujours votre approbation.",
        start: "Démarrer la caméra",
        stop: "Arrêter la caméra",
        reset: "Réinitialiser",
        cameraUnsupported:
          "Ce navigateur n'expose aucune API caméra. Collez plutôt l'URL de paiement ci-dessous.",
        barcodeUnsupported:
          "Ce navigateur n'a pas de BarcodeDetector, donc la caméra ne peut pas décoder de QR code. Collez plutôt l'URL de paiement ci-dessous.",
        urlLabel: "URL de paiement",
        urlPlaceholder: "solana:RECIPIENT?amount=0.001&label=Example",
        validate: "Valider l'URL",
        openInWallet: "Ouvrir la demande de paiement dans un wallet",
        pasteFirst: "Collez d'abord une URL Solana Pay.",
        pay: "Payer avec le wallet connecté",
        paid: "Paiement confirmé.",
        viewPayment: "Voir la transaction",
        payDisabled: {
          connectWallet: "Connectez un wallet pour payer cette demande.",
          transactionRequest:
            "Les demandes de transaction sont construites par le serveur du marchand ; ouvrez-les plutôt dans un wallet.",
          splToken: "Cette démo ne paie qu'en SOL ; ouvrez les paiements en tokens dans un wallet.",
          amount: "Cette demande n'a pas de montant, la démo ne peut donc pas la payer.",
        },
        payFailed: {
          accountNotFound:
            "Votre compte de wallet n'a pas de SOL sur {cluster}. Approvisionnez-le (par exemple avec un airdrop devnet) et payez à nouveau.",
          insufficientFundsForFee:
            "Votre wallet n'a pas assez de SOL sur {cluster} pour payer les frais de réseau.",
          blockhashNotFound:
            "La transaction a expiré avant d'atteindre le réseau. Payez à nouveau.",
        },
        labels: {
          scanResult: "Résultat du scan",
          kind: "Type",
          link: "Lien",
          recipient: "Destinataire",
          amount: "Montant",
          splToken: "Mint de token SPL",
          label: "Libellé",
          message: "Message",
          memo: "Mémo",
          references: "Références",
        },
        values: {
          transactionRequest: "demande de transaction",
          transferRequest: "demande de transfert",
          nativeSol: "SOL natif",
          tokenUnits: "unités de token",
          none: "aucune",
        },
        fallback: {
          notSet: "Non défini",
          noLabel: "Aucun libellé",
          noMessage: "Aucun message",
          noMemo: "Aucun mémo",
        },
        hint: "N'envoyez jamais automatiquement une demande scannée. Affichez le destinataire, le montant, le token et le mémo, puis laissez l'utilisateur approuver l'invite du wallet. Le règlement n'est réel qu'une fois la transaction confirmée on-chain sous la référence.",
      },
    },
    airdrop: {
      title: "Airdrop de SOL",
      description:
        "Demande un airdrop devnet vers le signer payer du client via la capacité d'airdrop du client. Les faucets devnet sont limités en débit, donc les erreurs ici sont généralement temporaires.",
      request: "Airdrop de 1 SOL",
      connectHint: "En attente que le signer du client soit prêt.",
      signature: "Signature : {signature}",
      noSignature: "Aucun airdrop pour l'instant",
    },
  },
};
