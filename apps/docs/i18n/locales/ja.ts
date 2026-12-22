export default {
  navigation: {
    primary: {
      getStarted: "はじめに",
      concepts: "概念",
      guides: "ガイド",
      demo: "デモ",
      roadmap: "ロードマップ",
    },
    sidebar: {
      ariaLabel: "ドキュメントのナビゲーション",
      start: "スタート",
      overview: "概要",
      gettingStarted: "はじめに",
      agentSkill: "エージェントスキル",
      troubleshooting: "トラブルシューティング",
      concepts: "概念",
      solanaForVueDevelopers: "Vue 開発者のための Solana",
      clusters: "クラスタ",
      guides: "ガイド",
      migration: "移行ガイド",
      rpcAndClusters: "RPC とクラスタ",
      wallets: "ウォレット",
      accountReads: "アカウントの読み取り",
      transactions: "トランザクション",
      solanaPay: "Solana Pay",
      messageSigning: "メッセージ署名",
      errors: "エラー",
      packages: "パッケージ",
      corePackage: "{'@'}vue-solana/core",
      vuePackage: "{'@'}vue-solana/vue",
      nuxtPackage: "{'@'}vue-solana/nuxt",
      examples: "サンプル",
      liveDemo: "ライブデモ",
      vueVite: "Vue Vite",
      nuxt: "Nuxt",
      showcase: "ショーケース",
      roadmap: "ロードマップ",
      roadmapPage: "ロードマップ",
      developers: "開発者",
      project: "プロジェクト",
      about: "プロジェクトについて",
      contact: "お問い合わせ",
      privacy: "プライバシー",
    },
    external: {
      ariaLabel: "外部リンク",
      github: "GitHub",
      npm: "npm",
    },
    language: {
      label: "言語",
      change: "言語を変更します。現在の言語は {language} です",
    },
    version: {
      label: "バージョン",
      switchTo: "ドキュメントのバージョンを切り替えます。現在のバージョンは {version} です",
      latest: "最新",
      archivedBannerTitle: "{version} のアーカイブ済みドキュメントを表示しています。",
      archivedBannerBody:
        "このバージョンは {packageLine} を対象としており、最新パッケージの動作と一致しない場合があります。",
      viewLatest: "最新のドキュメントを見る",
    },
  },
  search: {
    placeholder: "ドキュメントを検索...",
  },
  common: {
    no: "いいえ",
    yes: "はい",
  },
  footer: {
    releasedUnder: "公開ライセンス:",
    mitLicense: "MIT ライセンス",
  },
  showcase: {
    visitSite: "サイトを見る",
    logoAlt: "{name} のロゴ",
  },
  landing: {
    eyebrow: "Vue + Solana、かんたんに",
    title: "Vue と Nuxt で Solana アプリを作ろう。",
    description:
      "Vue Solana は、RPC 読み取り、ウォレット接続、署名、Solana Pay フローのための型付きリアクティブな composable を提供します。web3.js ラッパーではなく Solana Kit 上に構築されています。",
    primaryAction: "はじめる",
    secondaryAction: "ライブデモ",
    docsAction: "ドキュメントを見る",
    starAction: "GitHub でスター",
    install: "pnpm add {'@'}vue-solana/vue {'@'}solana/kit",
    packages: {
      eyebrow: "パッケージ",
      title: "3 つのパッケージ、1 つのエコシステム",
      description:
        "必要なレイヤーを選べます。各パッケージは下のレイヤーの上に構築され、小さく、型安全で、Kit ネイティブです。",
      downloads: "週間 {count} ダウンロード",
      core: {
        description:
          "フレームワークに依存しない設定、RPC クライアント、ウォレットヘルパー、トランザクション、エラー。",
      },
      vue: {
        description:
          "ウォレット、読み取り、署名、トランザクションのための Vue プラグインと composable。",
      },
      nuxt: {
        description:
          "自動インポート、SSR セーフなランタイム設定、すぐ使えるプラグイン付きの Nuxt モジュール。",
      },
    },
    features: {
      eyebrow: "Vue Solana の特長",
      title: "必要なものだけを、過不足なく",
      kit: {
        title: "Kit-first",
        description:
          "レガシーな web3.js ラッパーではなく、モダンな型を備えた {'@'}solana/kit 上に構築。",
      },
      reactive: {
        title: "リアクティブ設計",
        description:
          "composable は接続・ウォレット・リクエストの状態を追跡する Vue ref を返します。",
      },
      wallets: {
        title: "実用的なウォレットフロー",
        description:
          "Wallet Standard、Mobile Wallet Adapter、iOS ブラウザウォレットを 1 つの API で。",
      },
      typed: {
        title: "型安全で軽量",
        description: "厳格な TypeScript、tree-shakeable なエクスポート、隠れたランタイムなし。",
      },
    },
    showcase: {
      eyebrow: "Vue Solana 製",
      title: "実際のアプリで稼働中",
      description: "本番環境でエンドツーエンドに動くパッケージを見てみましょう。",
      viewAll: "すべてのアプリを見る",
      payvand:
        "どんなスマートフォンも Solana の決済端末に。Nuxt と Vue Solana の Solana Pay composable で構築。",
    },
    faq: {
      eyebrow: "FAQ",
      title: "よくある質問",
      description: "始める前によく聞かれることをまとめました。",
      items: [
        {
          question: "Vue Solana はどの Solana SDK を使っていますか？",
          answer:
            "Vue Solana は Solana Kit ({'@'}solana/kit) 上に構築されています。Kit-first の composable を提供し、Kit を再エクスポートするため、別途インストールする必要はありません。",
        },
        {
          question: "Vue と Nuxt で使えますか？",
          answer:
            "はい。Vue アプリには {'@'}vue-solana/vue、Nuxt には自動インポートと SSR セーフなランタイム設定付きの {'@'}vue-solana/nuxt を使えます。",
        },
        {
          question: "どのウォレットに対応していますか？",
          answer:
            "Wallet Standard によるブラウザウォレット、Mobile Wallet Adapter による Android、iOS ブラウザウォレットに、1 つのウォレット API で対応します。",
        },
        {
          question: "本番環境で使えますか？",
          answer:
            "パッケージは npm に公開されており、実際のアプリでも使われています。各機能の最新状況はロードマップとドキュメントをご確認ください。",
        },
      ],
    },
  },
  demo: {
    seo: {
      title: "ライブデモ - Vue Solana",
      description:
        "devnet RPC、ウォレットの検出、メッセージ署名、トランザクションのための Vue Solana コンポーザブルを試せます。",
    },
    fallback: {
      noBalance: "残高が読み込まれていません",
      noSignature: "署名はまだありません",
      notConnected: "未接続",
      notLoaded: "まだ読み込まれていません",
      none: "なし",
    },
    status: {
      confirmed: "確認済み",
      connected: "接続済み",
      error: "エラー",
      expired: "期限切れ",
      finalized: "ファイナライズ済み",
      found: "検出済み",
      idle: "待機中",
      loading: "読み込み中",
      pending: "保留中",
      planned: "計画済み",
      planning: "計画中",
      ready: "準備完了",
      running: "実行中",
      scanning: "スキャン中",
      sent: "送信済み",
      sending: "送信中",
      simulated: "シミュレート済み",
      simulating: "シミュレート中",
      signed: "署名済み",
      signing: "署名中",
      success: "成功",
      waiting: "待機中",
    },
    hero: {
      eyebrow: "ライブ devnet デモ",
      title: "実際の Nuxt アプリで動く Vue Solana",
      description:
        "このページでは、公開されている最新の Vue Solana パッケージを実行します。RPC 読み取り、残高の取得、Wallet Standard の検出、接続/切断、メッセージ署名、Kit ウォレットアカウント署名者、小さな実際の devnet 送金、クライアントから送信するトランザクション、devnet エアドロップ、QR スキャン付きの Solana Pay リクエストを試せます。",
      versionsLabel: "Vue Solana パッケージのバージョン",
    },
    rpc: {
      title: "モジュールと RPC の状態",
      checkAgain: "RPC を再確認",
      labels: {
        pluginInstalled: "プラグイン導入済み",
        cluster: "クラスタ",
        endpoint: "RPC エンドポイント",
        wsEndpoint: "WebSocket エンドポイント",
        latestBlockhash: "最新のブロックハッシュ",
        error: "RPC エラー",
      },
    },
    directConnection: {
      title: "Kit クライアントの直接呼び出し",
      description: "Kit クライアントの RPC から {method} を直接呼び出します。",
      load: "ブロックハッシュを読み込む",
      blockhash: "ブロックハッシュ:",
    },
    balance: {
      title: "残高の取得",
      publicKey: "アドレス",
      publicKeyPlaceholder: "Solana アドレスを入力",
      refresh: "残高を更新",
      lamports: "Lamports:",
      sol: "SOL:",
    },
    wallet: {
      title: "ウォレット",
      description:
        "{loadWallets} をクリックして、Solana Wallet Standard 対応のブラウザウォレットとサポート対象のモバイルウォレットを検出します。Phantom、Solflare、Backpack、または別の標準ウォレットをインストールし、devnet に切り替えてください。",
      loadWallets: "ウォレットを読み込む",
      refreshWallets: "ウォレットを更新",
      connect: "接続",
      disconnect: "切断",
      deselect: "ウォレットの選択を解除",
      copyAddress: "アドレスをコピー",
      copyAddressAria: "ウォレットアドレスをコピー",
      notLoaded: "ウォレットの検出はまだ読み込まれていません。",
      noneDetected:
        "ウォレットが検出されませんでした。Solana ウォレットの拡張機能をインストールするか、サポート対象のモバイルウォレットを使用して、ウォレットを更新してください。",
      iconAlt: "{name} のアイコン",
      labels: {
        discoveredWallets: "検出されたウォレット",
        selectedWallet: "選択中のウォレット",
        configured: "ウォレット設定済み",
        publicKey: "アドレス",
      },
      status: {
        connecting: "接続中",
        disconnecting: "切断中",
        connected: "接続済み",
        notConnected: "未接続",
      },
      toast: {
        connected: "ウォレットに接続しました",
        connectedFallback: "選択中のウォレットに接続しました。",
        connectionFailed: "ウォレットの接続に失敗しました",
        connectionFailedFallback: "選択中のウォレットに接続できませんでした。",
        disconnected: "ウォレットを切断しました",
        disconnectedFallback: "選択中のウォレットから切断しました。",
        disconnectionFailed: "ウォレットの切断に失敗しました",
        disconnectionFailedFallback: "選択中のウォレットから切断できませんでした。",
        copied: "ウォレットアドレスをコピーしました",
        copyFailed: "コピーに失敗しました",
        copyFailedFallback: "ウォレットアドレスをコピーできませんでした。",
      },
    },
    mockTransaction: {
      title: "汎用トランザクション状態",
      description:
        "モックの非同期ハンドラーを実行して、読み込み、エラー、署名の各状態をテストします。",
      run: "モックトランザクションを実行",
      signature: "署名:",
    },
    simulateTransaction: {
      title: "トランザクションをシミュレート",
      description:
        "デモ用のメモトランザクションを送信せず、SOL を消費せず、ウォレットやクライアントの payer も不要でプレビューします。送信前にプログラムエラー、手数料、ログ、残高の変化を確認できます。",
      run: "トランザクションをシミュレート",
      notRun: "まだ実行されていません",
      lamports: "lamports",
      labels: {
        err: "プログラムエラー",
        fee: "手数料",
        units: "コンピュートユニット",
        logs: "ログ",
        balanceChanges: "残高の変化",
      },
    },
    sendPolicy: {
      title: "送信ポリシー",
      description:
        "シミュレートしたメモトランザクションから、参考用の手数料予算、ブロックハッシュの新鮮度、確認インテントを解決します。署名も送信も行いません。",
      run: "送信ポリシーを解決",
      noCaps: "なし",
      labels: {
        feeBudget: "手数料予算",
        computeUnitLimit: "コンピュートユニット上限",
        computeUnitPrice: "価格 (µlamports/CU)",
        estimatedFee: "推定手数料",
        lifetime: "ブロックハッシュの有効期間",
        confirmation: "確認インテント",
        cappedBy: "上限を適用した項目",
        notes: "メモ",
      },
    },
    messageSigning: {
      title: "メッセージ署名",
      description:
        "接続中のウォレットで任意のメッセージに署名します。トランザクションを送信したり devnet の残高を動かしたりせずに、ウォレットの所有権を証明できます。",
      walletReady: "ウォレット準備完了",
      capability: "メッセージ署名",
      messageLabel: "署名するメッセージ",
      messagePlaceholder: "ウォレットに署名させるメッセージを入力",
      sign: "メッセージに署名",
      signature: "署名:",
      signedMessage: "署名済みメッセージ:",
      defaultMessage: "devnet 上の Vue Solana にサインイン",
      disabled: {
        selectWallet: "先に検出されたウォレットを選択してください。",
        connectWallet: "選択中のウォレットに接続するとメッセージ署名を有効にできます。",
        unsupported: "選択中のウォレットはメッセージ署名に対応していません。",
        enterMessage: "署名するメッセージを入力してください。",
      },
    },
    walletAccountSigners: {
      title: "ウォレットアカウント署名者 (Kit)",
      description:
        "選択中のウォレットアカウントを Kit の signer インターフェースとして公開します。MessageModifyingSigner を通じてメッセージに署名し、Kit ネイティブな統合パスを示します。",
      account: "選択中のアカウント",
      messageSigner: "MessageModifyingSigner",
      chain: "チェーン",
      sameAccountNote:
        "3 つのアダプターは同じ接続済みアカウントをラップするため、アドレスはすべて同じです。",
      messageLabel: "署名するメッセージ",
      messagePlaceholder: "Kit signer に署名させるメッセージを入力",
      sign: "Kit signer で署名",
      signature: "署名:",
      signedMessage: "署名済みメッセージ:",
      defaultMessage: "Kit signer で Vue Solana にサインイン",
      disabled: {
        selectAccount: "先にウォレットアカウントを選択して接続してください。",
        connectWallet:
          "ウォレットアカウント署名者を使用するには、選択中のウォレットに接続してください。",
        enterMessage: "署名するメッセージを入力してください。",
      },
    },
    tokenAccounts: {
      title: "SPL トークンアカウント",
      description:
        "接続中のウォレットの SPL トークンアカウントを読み込み、ミントアドレスで特定のトークン残高を確認します。アカウント一覧にはウォレットの接続が必要です。",
      refresh: "アカウントを更新",
      mintLabel: "ミントアドレス",
      mintPlaceholder: "トークンのミントアドレスを入力",
      refreshBalance: "残高を確認",
      labels: {
        accounts: "トークンアカウント:",
        balance: "残高:",
      },
    },
    transfer: {
      title: "実際の devnet 送金",
      description:
        "接続中のウォレットから実際の送金を行い、confirmed コミットメントまで待機します。devnet を使用し、受取人のアドレスを入力して、{amount} SOL のような少額から始めてください。",
      recipient: "受取人のアドレス",
      recipientPlaceholder: "受取人のアドレスを入力",
      amount: "SOL での金額",
      send: "devnet 送金を実行",
      signature: "署名:",
      explorer: "エクスプローラー:",
      whenToUse:
        "使いどころ: ユーザーが支払い、ウォレットで承認する必要がある場合 — 個人的な送金や、接続中のユーザーに代わって行うあらゆる操作です。",
      viewTransaction: "トランザクションを表示",
      labels: {
        walletReady: "ウォレット準備完了",
        submittedSignature: "送信された署名",
        confirmationState: "確認状態",
      },
      disabled: {
        selectWallet: "先に検出されたウォレットを選択してください。",
        connectWallet: "選択中のウォレットに接続すると送金を有効にできます。",
        recipient: "有効な Solana の受取人アドレスを入力してください。",
        amount: "0 SOL より大きい金額を入力してください。",
      },
    },
    sections: {
      connection: {
        eyebrow: "devnet RPC",
        title: "接続と RPC",
        description: "プラグインの状態、クラスタの詳細、Kit クライアントの直接呼び出し。",
      },
      balances: {
        eyebrow: "残高",
        title: "残高とトークン",
        description: "Lamport と SOL の残高、および SPL トークンアカウント。",
      },
      wallets: {
        eyebrow: "Wallet Standard",
        title: "ウォレット",
        description: "Solana Wallet Standard ウォレットの検出、選択、接続、管理を行います。",
      },
      signing: {
        eyebrow: "署名",
        title: "署名とトランザクション",
        description:
          "メッセージ署名、Sign In With Solana、送金、クライアントからの送信、汎用トランザクション状態。",
      },
      pay: {
        eyebrow: "Solana Pay",
        title: "Solana Pay",
        description: "devnet 上で Solana Pay の送金リクエストを作成、表示、スキャン、検証します。",
      },
      live: {
        eyebrow: "Kit リアクティブ",
        title: "ライブデータ",
        description:
          "Kit リアクティブなコンポーザブル: 単発リクエスト、WebSocket サブスクリプション、スロット追跡データ、SWR キャッシュ。",
      },
    },
    liveData: {
      trackedAddressEyebrow: "追跡中のアカウント",
      trackedAddress: "追跡中のアドレス",
      noData: "データはまだありません",
      request: {
        title: "useSolanaRequest",
        description:
          "ソースが変わると再実行される単発の HTTP RPC リクエストです。stale-while-revalidate を備えています。",
      },
      subscription: {
        title: "useSolanaSubscription",
        description: "WebSocket RPC 経由のライブスロット通知。",
      },
      tracked: {
        title: "useSolanaTrackedData",
        description:
          "フェッチとサブスクリプションを組み合わせ、2 つのソース間でスロット単位に重複を排除します。",
      },
      swr: {
        title: "useSolanaRequestSwr",
        description:
          "キャッシュキー付きの stale-while-revalidate リクエストです。カードを非表示にして再表示すると再マウントされ、リクエストの再検証中にキャッシュ済みデータがすぐ表示されます。",
        toggleHide: "カードを隠す",
        toggleShow: "カードを表示",
        hidden: "カードを非表示中",
      },
    },
    signIn: {
      title: "Sign In With Solana",
      description:
        "ウォレットの Sign In With Solana 機能を呼び出します。ID を信頼する前に、結果をサーバー側で検証する必要があります。",
      button: "ウォレットでサインイン",
      signingIn: "サインイン中...",
      notSignedIn: "未サインイン",
      signedInAs: "{address} としてサインイン済み",
    },
    clientSend: {
      title: "クライアント経由で送信",
      description:
        "クライアントのトランザクション送信機能を使って SPL Memo トランザクションを計画、署名、送信します — ポップアップもウォレットの関与もありません。クライアント自身の payer 署名者が手数料を支払うため、アプリが自分で署名して支払います。",
      payer: "手数料支払者 (クライアント署名者)",
      noPayer: "利用不可",
      payerHint:
        "クライアント署名者はまだ読み込み中です。また残高は 0 から始まるため、送信前に下のエアドロップカードで資金を追加してください。",
      single: "useSolanaSendTransaction",
      batch: "useSolanaSendTransactions",
      sendSingle: "クライアント経由で 1 件送信",
      sendBatch: "クライアント経由で 2 件送信",
      noSend: "クライアントからの送信はまだありません",
      whenToUse:
        "使いどころ: アプリが署名鍵を所有している場合 — リレイヤー、サーバーサイド、またはバックエンド署名のフローで、ウォレットを介さずにクライアントが署名して支払います。",
    },
    solanaPay: {
      request: {
        title: "Solana Pay リクエストと QR",
        description:
          "マーチャント側: solana: 送金リクエストを作成し、支払いリファレンスを生成して、QR コードとして表示します。リファレンスを使うと後からオンチェーンで支払いを見つけられるため、QR と決済確認は同じリクエストを使う必要があります。",
        networkNotice:
          "このデモは devnet で動作し、solana: URL には使用するネットワークが含まれないため、スキャンする前に支払い側のウォレットを devnet に切り替えてください。その場合でも Android の Phantom は「Failed to simulate the results of this request」と表示し、リクエストを安全でないと警告することがあります。この警告は Phantom 独自のシミュレーションによるもので、このリクエストが原因ではありません。同じ送金は devnet で問題なくシミュレーションでき、承認すれば決済されます。確定する前に、Phantom に表示された受取人と金額がこのページと一致していることを確認してください。",
        recipient: "受取人のアドレス",
        recipientPlaceholder: "マーチャントの公開鍵を入力",
        useConnectedWallet: "接続中のウォレットを使用",
        amount: "SOL での金額",
        splToken: "SPL トークンのミント (任意)",
        splTokenPlaceholder: "ネイティブ SOL の場合は空欄",
        label: "ラベル",
        labelPlaceholder: "Vue Solana ストア",
        message: "メッセージ",
        messagePlaceholder: "注文 1042",
        memo: "メモ",
        memoPlaceholder: "order-1042",
        create: "支払いリクエストを作成",
        creating: "作成中...",
        verify: "決済を検証",
        watch: "ステータスを監視",
        stopWatching: "監視を停止",
        reset: "リセット",
        labels: {
          requestUrl: "リクエスト URL",
          reference: "リファレンス",
          parsedRecipient: "解析された受取人",
          parsedAmount: "解析された金額",
          parsedLabel: "解析されたラベル",
          parsedMemo: "解析されたメモ",
          referenceCount: "URL 内のリファレンス数",
          polling: "軽量なステータスポーリング",
          verificationStatus: "検証ステータス",
          verified: "検証済み",
          signature: "署名",
          reason: "理由",
        },
        fallback: {
          noRequest: "リクエストはまだありません",
          noReference: "リファレンスはまだありません",
          noRecipient: "受取人はまだありません",
          notSet: "未設定",
          noLabel: "ラベルなし",
          noMemo: "メモなし",
          notPolling: "ポーリングしていません",
          noSignature: "署名なし",
          noReason: "なし",
        },
        disabled: {
          recipient: "有効な受取人アドレスを入力してください。",
          splToken: "有効な SPL トークンのミントを入力するか、空欄にしてください。",
          amount: "0 SOL より大きい金額を入力してください。",
        },
        hint: "検証では最大 5 秒間 getSignaturesForAddress(reference) をポーリングし、そのトランザクションが期待どおりの受取人と金額に支払っていることを確認します。一度も支払われなかったリクエストは期限切れと報告されます。このリファレンスで何も決済されていないためです。",
      },
      scanner: {
        title: "支払いをスキャンしてプレビュー",
        description:
          "支払う側のデモです。店舗の QR コードをスキャンするか URL を貼り付け、ウォレットに求められる支払い内容を確認してから、接続中のウォレットで支払います。スキャンしたデータは信頼できない入力なので、「支払う」を押すまで何も送信されず、ウォレットでも承認が求められます。",
        start: "カメラを起動",
        stop: "カメラを停止",
        reset: "リセット",
        cameraUnsupported:
          "このブラウザはカメラ API を提供していません。代わりに下へ支払い URL を貼り付けてください。",
        barcodeUnsupported:
          "このブラウザには BarcodeDetector がないため、カメラで QR コードをデコードできません。代わりに下へ支払い URL を貼り付けてください。",
        urlLabel: "支払い URL",
        urlPlaceholder: "solana:RECIPIENT?amount=0.001&label=Example",
        validate: "URL を検証",
        openInWallet: "ウォレットで支払いリクエストを開く",
        pasteFirst: "先に Solana Pay URL を貼り付けてください。",
        pay: "接続中のウォレットで支払う",
        paid: "支払いが確認されました。",
        viewPayment: "トランザクションを表示",
        payDisabled: {
          connectWallet: "このリクエストを支払うにはウォレットを接続してください。",
          transactionRequest:
            "トランザクションリクエストは店舗のサーバーが作成します。ウォレットで開いてください。",
          splToken:
            "このデモは SOL での支払いのみ対応しています。トークンでの支払いはウォレットで開いてください。",
          amount: "このリクエストには金額がないため、デモでは支払えません。",
        },
        payFailed: {
          accountNotFound:
            "ウォレットのアカウントに {cluster} の SOL がありません。devnet のエアドロップなどで入金してから、もう一度支払ってください。",
          insufficientFundsForFee:
            "ウォレットに {cluster} のネットワーク手数料を支払うだけの SOL がありません。",
          blockhashNotFound:
            "トランザクションがネットワークに届く前に期限切れになりました。もう一度支払ってください。",
        },
        labels: {
          scanResult: "スキャン結果",
          kind: "種類",
          link: "リンク",
          recipient: "受取人",
          amount: "金額",
          splToken: "SPL トークンのミント",
          label: "ラベル",
          message: "メッセージ",
          memo: "メモ",
          references: "リファレンス",
        },
        values: {
          transactionRequest: "トランザクションリクエスト",
          transferRequest: "送金リクエスト",
          nativeSol: "ネイティブ SOL",
          tokenUnits: "トークン単位",
          none: "なし",
        },
        fallback: {
          notSet: "未設定",
          noLabel: "ラベルなし",
          noMessage: "メッセージなし",
          noMemo: "メモなし",
        },
        hint: "スキャンしたリクエストを自動送信しないでください。受取人、金額、トークン、メモを表示し、ユーザーにウォレットのプロンプトを承認してもらいましょう。決済が実際に成立するのは、リファレンスの下でトランザクションがオンチェーンで確認されたときだけです。",
      },
    },
    airdrop: {
      title: "SOL のエアドロップ",
      description:
        "クライアントのエアドロップ機能を使って、クライアントの payer 署名者に devnet エアドロップをリクエストします。devnet のフォーセットはレート制限があるため、ここでのエラーは通常一時的なものです。",
      request: "1 SOL をエアドロップ",
      connectHint: "クライアント署名者が準備できるのを待っています。",
      signature: "署名: {signature}",
      noSignature: "エアドロップはまだありません",
    },
  },
};
