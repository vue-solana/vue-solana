export default {
  navigation: {
    primary: {
      getStarted: "Comenzar",
      concepts: "Conceptos",
      guides: "Guías",
      demo: "Demo",
      roadmap: "Hoja de ruta",
    },
    sidebar: {
      ariaLabel: "Navegación de documentación",
      start: "Inicio",
      overview: "Resumen",
      gettingStarted: "Comenzar",
      agentSkill: "Skill para agentes",
      troubleshooting: "Solución de problemas",
      concepts: "Conceptos",
      solanaForVueDevelopers: "Solana para desarrolladores Vue",
      clusters: "Clústeres",
      guides: "Guías",
      migration: "Guía de Migración",
      rpcAndClusters: "RPC y clústeres",
      wallets: "Wallets",
      accountReads: "Lecturas de cuentas",
      transactions: "Transacciones",
      solanaPay: "Solana Pay",
      messageSigning: "Firma de mensajes",
      errors: "Errores",
      packages: "Paquetes",
      corePackage: "{'@'}vue-solana/core",
      vuePackage: "{'@'}vue-solana/vue",
      nuxtPackage: "{'@'}vue-solana/nuxt",
      examples: "Ejemplos",
      liveDemo: "Demo en vivo",
      vueVite: "Vue Vite",
      nuxt: "Nuxt",
      showcase: "Galería",
      roadmap: "Hoja de ruta",
      roadmapPage: "Hoja de ruta",
      developers: "Desarrolladores",
      project: "Proyecto",
      about: "Acerca de",
      contact: "Contacto",
      privacy: "Privacidad",
    },
    external: {
      ariaLabel: "Enlaces externos",
      github: "GitHub",
      npm: "npm",
    },
    language: {
      label: "Idioma",
      change: "Cambiar idioma, el idioma actual es {language}",
    },
    version: {
      label: "Versión",
      switchTo: "Cambiar versión de la documentación, la versión actual es {version}",
      latest: "Última",
      archivedBannerTitle: "Estás viendo documentación archivada para {version}.",
      archivedBannerBody:
        "Esta versión documenta {packageLine} y puede no coincidir con el comportamiento más reciente del paquete.",
      viewLatest: "Ver la documentación más reciente",
    },
  },
  search: {
    placeholder: "Buscar en la documentación...",
  },
  common: {
    no: "No",
    yes: "Sí",
  },
  footer: {
    releasedUnder: "Publicado bajo la",
    mitLicense: "Licencia MIT.",
  },
  showcase: {
    visitSite: "Visitar el sitio",
    logoAlt: "Logotipo de {name}",
  },
  landing: {
    eyebrow: "Vue + Solana, la forma fácil",
    title: "Crea apps de Solana en Vue y Nuxt.",
    description:
      "Vue Solana te da composables tipados y reactivos para lecturas RPC, conexión de wallets, firma y flujos de Solana Pay, construidos sobre Solana Kit, no sobre un wrapper de web3.js.",
    primaryAction: "Empezar",
    secondaryAction: "Demo en vivo",
    docsAction: "Leer la documentación",
    starAction: "Dar estrella en GitHub",
    install: "pnpm add {'@'}vue-solana/vue {'@'}solana/kit",
    packages: {
      eyebrow: "Los paquetes",
      title: "Tres paquetes, un ecosistema",
      description:
        "Elige la capa que necesitas. Cada paquete se basa en el inferior y se mantiene pequeño, tipado y nativo de Kit.",
      downloads: "{count} descargas semanales",
      core: {
        description:
          "Configuración agnóstica al framework, clientes RPC, utilidades de wallet, transacciones y errores.",
      },
      vue: {
        description: "Plugin de Vue y composables para wallets, lecturas, firma y transacciones.",
      },
      nuxt: {
        description:
          "Módulo de Nuxt con auto-imports, configuración en tiempo de ejecución segura para SSR y un plugin listo.",
      },
    },
    features: {
      eyebrow: "Por qué Vue Solana",
      title: "Todo lo que necesitas, nada de más",
      kit: {
        title: "Kit primero",
        description:
          "Construido sobre {'@'}solana/kit con tipos modernos, no un wrapper heredado de web3.js.",
      },
      reactive: {
        title: "Reactivo por diseño",
        description:
          "Los composables devuelven refs de Vue que siguen el estado de conexión, wallet y solicitudes.",
      },
      wallets: {
        title: "Flujos reales de wallet",
        description:
          "Wallet Standard, Mobile Wallet Adapter y wallets de navegador en iOS detrás de una sola API.",
      },
      typed: {
        title: "Tipado y ligero",
        description: "TypeScript estricto, exports tree-shakeables y sin runtime oculto.",
      },
    },
    showcase: {
      eyebrow: "Hecho con Vue Solana",
      title: "Funcionando en apps reales",
      description: "Mira los paquetes funcionando de punta a punta en producción.",
      viewAll: "Ver todas las apps",
      payvand:
        "Convierte cualquier teléfono en un punto de venta de Solana. Creado con Nuxt y los composables de Solana Pay de Vue Solana.",
    },
    faq: {
      eyebrow: "FAQ",
      title: "Preguntas frecuentes",
      description: "Algunas cosas que la gente suele preguntar antes de empezar.",
      items: [
        {
          question: "¿Qué SDK de Solana usa Vue Solana?",
          answer:
            "Vue Solana está construido sobre Solana Kit ({'@'}solana/kit). Expone composables Kit-first y reexporta Kit, así que no tienes que instalarlo por separado.",
        },
        {
          question: "¿Funciona con Vue y Nuxt?",
          answer:
            "Sí. Usa {'@'}vue-solana/vue para apps de Vue, o {'@'}vue-solana/nuxt para Nuxt con auto-imports y configuración en tiempo de ejecución segura para SSR.",
        },
        {
          question: "¿Qué wallets son compatibles?",
          answer:
            "Wallets de navegador mediante Wallet Standard, Android mediante Mobile Wallet Adapter y wallets de navegador en iOS, todo detrás de una sola API de wallet.",
        },
        {
          question: "¿Está listo para producción?",
          answer:
            "Los paquetes están publicados en npm y se usan en apps reales. Revisa la hoja de ruta y la documentación para ver el estado actual de cada función.",
        },
      ],
    },
  },
  demo: {
    seo: {
      title: "Demo en vivo - Vue Solana",
      description:
        "Explora los composables de Vue Solana para RPC en devnet, descubrimiento de wallets, firma de mensajes y transacciones.",
    },
    fallback: {
      noBalance: "No se ha cargado ningún balance",
      noSignature: "Aún no hay firma",
      notConnected: "No conectado",
      notLoaded: "Aún no cargado",
      none: "Ninguno",
    },
    status: {
      confirmed: "confirmado",
      connected: "conectado",
      error: "error",
      expired: "expirado",
      finalized: "finalizado",
      found: "encontrado",
      idle: "inactivo",
      loading: "cargando",
      pending: "pendiente",
      planned: "planificada",
      planning: "planificando",
      ready: "lista",
      running: "ejecutando",
      scanning: "escaneando",
      sent: "enviada",
      sending: "enviando",
      simulated: "simulada",
      simulating: "simulando",
      signed: "firmado",
      signing: "firmando",
      success: "completado",
      waiting: "esperando",
    },
    hero: {
      eyebrow: "Demo en vivo en devnet",
      title: "Vue Solana en una app Nuxt real",
      description:
        "Esta página usa los paquetes publicados más recientes de Vue Solana. Prueba lecturas RPC, consulta de balance, descubrimiento con Wallet Standard, conexión/desconexión, firma de mensajes, signers de cuenta de wallet de Kit, una pequeña transferencia real en devnet, transacciones enviadas por el cliente, airdrops de devnet y solicitudes de Solana Pay con escaneo de QR.",
      versionsLabel: "Versiones de paquetes Vue Solana",
    },
    rpc: {
      title: "Estado del módulo y RPC",
      checkAgain: "Comprobar RPC otra vez",
      labels: {
        pluginInstalled: "Plugin instalado",
        cluster: "Clúster",
        endpoint: "Endpoint RPC",
        wsEndpoint: "Endpoint WebSocket",
        latestBlockhash: "Último blockhash",
        error: "Error RPC",
      },
    },
    directConnection: {
      title: "Llamada directa al cliente Kit",
      description: "Llama a {method} directamente desde el RPC del cliente Kit.",
      load: "Cargar blockhash",
      blockhash: "Blockhash:",
    },
    balance: {
      title: "Consulta de balance",
      publicKey: "Dirección",
      publicKeyPlaceholder: "Introduce una dirección de Solana",
      refresh: "Actualizar balance",
      lamports: "Lamports:",
      sol: "SOL:",
    },
    wallet: {
      title: "Wallets",
      description:
        "Haz clic en {loadWallets} para descubrir wallets de navegador compatibles con Solana Wallet Standard y wallets móviles soportadas. Instala Phantom, Solflare, Backpack u otra wallet estándar y cámbiala a devnet.",
      loadWallets: "Cargar wallets",
      refreshWallets: "Actualizar wallets",
      connect: "Conectar",
      disconnect: "Desconectar",
      deselect: "Deseleccionar wallet",
      copyAddress: "Copiar dirección",
      copyAddressAria: "Copiar dirección de la wallet",
      notLoaded: "El descubrimiento de wallets aún no se ha cargado.",
      noneDetected:
        "No se detectaron wallets. Instala una extensión de wallet de Solana o usa una wallet móvil soportada y luego actualiza las wallets.",
      iconAlt: "Icono de {name}",
      labels: {
        discoveredWallets: "Wallets descubiertas",
        selectedWallet: "Wallet seleccionada",
        configured: "Wallet configurada",
        publicKey: "Dirección",
      },
      status: {
        connecting: "conectando",
        disconnecting: "desconectando",
        connected: "conectada",
        notConnected: "no conectada",
      },
      toast: {
        connected: "Wallet conectada",
        connectedFallback: "Conectada a la wallet seleccionada.",
        connectionFailed: "Falló la conexión de la wallet",
        connectionFailedFallback: "No se pudo conectar con la wallet seleccionada.",
        disconnected: "Wallet desconectada",
        disconnectedFallback: "Desconectada de la wallet seleccionada.",
        disconnectionFailed: "Falló la desconexión de la wallet",
        disconnectionFailedFallback: "No se pudo desconectar de la wallet seleccionada.",
        copied: "Dirección de wallet copiada",
        copyFailed: "Falló la copia",
        copyFailedFallback: "No se pudo copiar la dirección de la wallet.",
      },
    },
    mockTransaction: {
      title: "Estado genérico de transacción",
      description:
        "Ejecuta un manejador asíncrono simulado para probar los estados de carga, error y firma.",
      run: "Ejecutar transacción simulada",
      signature: "Firma:",
    },
    simulateTransaction: {
      title: "Simular transacción",
      description:
        "Muestra una vista previa de una transacción memo de demostración sin enviarla, gastar SOL ni requerir una wallet o un pagador del cliente. Revisa errores del programa, comisiones, registros y cambios de balance antes de enviar.",
      run: "Simular transacción",
      notRun: "Aún no ejecutada",
      lamports: "lamports",
      labels: {
        err: "Error del programa",
        fee: "Comisión",
        units: "Unidades de cómputo",
        logs: "Registros",
        balanceChanges: "Cambios de balance",
      },
    },
    sendPolicy: {
      title: "Política de envío",
      description:
        "Resuelve un presupuesto de comisiones orientativo, la vigencia del blockhash y la intención de confirmación a partir de una transacción memo simulada. No se firma ni se envía nada.",
      run: "Resolver política de envío",
      noCaps: "ninguna",
      labels: {
        feeBudget: "Presupuesto de comisiones",
        computeUnitLimit: "Límite de unidades de cómputo",
        computeUnitPrice: "Precio (µlamports/CU)",
        estimatedFee: "Comisión estimada",
        lifetime: "Vigencia del blockhash",
        confirmation: "Intención de confirmación",
        cappedBy: "Limitado por",
        notes: "Notas",
      },
    },
    messageSigning: {
      title: "Firma de mensajes",
      description:
        "Firma un mensaje arbitrario con la wallet conectada. Esto prueba la propiedad de la wallet sin enviar una transacción ni tocar balances de devnet.",
      walletReady: "Wallet lista",
      capability: "Firma de mensajes",
      messageLabel: "Mensaje para firmar",
      messagePlaceholder: "Introduce un mensaje para que la wallet lo firme",
      sign: "Firmar mensaje",
      signature: "Firma:",
      signedMessage: "Mensaje firmado:",
      defaultMessage: "Iniciar sesión en Vue Solana en devnet",
      disabled: {
        selectWallet: "Selecciona primero una wallet descubierta.",
        connectWallet: "Conecta la wallet seleccionada para habilitar la firma de mensajes.",
        unsupported: "La wallet seleccionada no admite firma de mensajes.",
        enterMessage: "Introduce un mensaje para firmar.",
      },
    },
    walletAccountSigners: {
      title: "Signers de cuenta de wallet (Kit)",
      description:
        "Expone la cuenta de wallet seleccionada como interfaces de signer de Kit. Esto firma un mensaje mediante un MessageModifyingSigner y muestra la ruta de integración nativa de Kit.",
      account: "Cuenta seleccionada",
      messageSigner: "MessageModifyingSigner",
      chain: "Cadena",
      sameAccountNote:
        "Los tres adaptadores envuelven la misma cuenta conectada, por lo que sus direcciones son idénticas.",
      messageLabel: "Mensaje para firmar",
      messagePlaceholder: "Introduce un mensaje para que lo firme el signer de Kit",
      sign: "Firmar con signer de Kit",
      signature: "Firma:",
      signedMessage: "Mensaje firmado:",
      defaultMessage: "Iniciar sesión en Vue Solana con un signer de Kit",
      disabled: {
        selectAccount: "Selecciona y conecta primero una cuenta de wallet.",
        connectWallet: "Conecta la wallet seleccionada para usar signers de cuenta de wallet.",
        enterMessage: "Introduce un mensaje para firmar.",
      },
    },
    tokenAccounts: {
      title: "Cuentas de tokens SPL",
      description:
        "Carga las cuentas de tokens SPL de la wallet conectada y verifica el balance de un token específico por dirección de mint. Requiere una wallet conectada para la lista de cuentas.",
      refresh: "Actualizar cuentas",
      mintLabel: "Dirección del mint",
      mintPlaceholder: "Introduce la dirección del mint de token",
      refreshBalance: "Comprobar balance",
      labels: {
        accounts: "Cuentas de tokens:",
        balance: "Balance:",
      },
    },
    transfer: {
      title: "Transferencia real en devnet",
      description:
        "Envía una transferencia real desde la wallet conectada y luego espera confirmación. Usa devnet, introduce una dirección destinataria y empieza con una cantidad pequeña como {amount} SOL.",
      recipient: "Dirección destinataria",
      recipientPlaceholder: "Introduce la dirección destinataria",
      amount: "Cantidad en SOL",
      send: "Enviar transferencia en devnet",
      signature: "Firma:",
      explorer: "Explorer:",
      whenToUse:
        "Cuando usarla: el usuario paga y debe aprobar en su wallet, ideal para transferencias personales y cualquier accion en nombre de un usuario conectado.",
      viewTransaction: "Ver transacción",
      labels: {
        walletReady: "Wallet lista",
        submittedSignature: "Firma enviada",
        confirmationState: "Estado de confirmación",
      },
      disabled: {
        selectWallet: "Selecciona primero una wallet descubierta.",
        connectWallet: "Conecta la wallet seleccionada para habilitar transferencias.",
        recipient: "Introduce una dirección destinataria de Solana válida.",
        amount: "Introduce una cantidad mayor que 0 SOL.",
      },
    },
    sections: {
      connection: {
        eyebrow: "RPC en devnet",
        title: "Conexion y RPC",
        description:
          "Estado del plugin, detalles del cluster y una llamada directa al cliente Kit.",
      },
      balances: {
        eyebrow: "Balances",
        title: "Balances y tokens",
        description: "Balances en lamports y SOL, y cuentas de tokens SPL.",
      },
      wallets: {
        eyebrow: "Wallet Standard",
        title: "Wallets",
        description: "Descubre, selecciona, conecta y gestiona wallets Solana Wallet Standard.",
      },
      signing: {
        eyebrow: "Firma",
        title: "Firma y transacciones",
        description:
          "Firma de mensajes, Sign In With Solana, transferencias, transacciones enviadas por el cliente y estado genérico de transacción.",
      },
      pay: {
        eyebrow: "Solana Pay",
        title: "Solana Pay",
        description:
          "Crea, renderiza, escanea y verifica solicitudes de transferencia de Solana Pay en devnet.",
      },
      live: {
        eyebrow: "Reactivo a Kit",
        title: "Datos en vivo",
        description:
          "Composables reactivos a Kit: peticiones unicas, suscripciones websocket, datos con seguimiento de slot y cache SWR.",
      },
    },
    liveData: {
      trackedAddressEyebrow: "Cuenta rastreada",
      trackedAddress: "Direccion rastreada",
      noData: "Aun sin datos",
      request: {
        title: "useSolanaRequest",
        description:
          "Peticion RPC HTTP unica que se re-ejecuta cuando su fuente cambia, con stale-while-revalidate.",
      },
      subscription: {
        title: "useSolanaSubscription",
        description: "Notificaciones de slot en vivo sobre el RPC websocket.",
      },
      tracked: {
        title: "useSolanaTrackedData",
        description: "Fetch mas suscripcion, deduplicadas por slot entre las dos fuentes.",
      },
      swr: {
        title: "useSolanaRequestSwr",
        description:
          "Peticion con cache por clave y stale-while-revalidate. Ocultar y volver a mostrar la tarjeta la remonta: los datos en cache aparecen al instante mientras la peticion se revalida.",
        toggleHide: "Ocultar tarjeta",
        toggleShow: "Mostrar tarjeta",
        hidden: "Tarjeta oculta",
      },
    },
    signIn: {
      title: "Sign In With Solana",
      description:
        "Activa la funcion Sign In With Solana de la wallet. El resultado debe verificarse en un servidor antes de confiar en la identidad.",
      button: "Iniciar sesion con la wallet",
      signingIn: "Iniciando sesion...",
      notSignedIn: "Sesion no iniciada",
      signedInAs: "Sesion iniciada como {address}",
    },
    clientSend: {
      title: "Enviar a traves del cliente",
      description:
        "Planifica, firma y envia transacciones SPL Memo mediante la capacidad de envio del cliente, sin popup y sin intervencion de la wallet. El signer payer del propio cliente es la payer de comisiones, asi que la app firma y paga por su cuenta.",
      payer: "Payer de comisiones (signer del cliente)",
      noPayer: "no disponible",
      payerHint:
        "El signer del cliente aun esta cargando. Ademas empieza con saldo cero: usa la tarjeta de airdrop de abajo para financiarlo antes de enviar.",
      single: "useSolanaSendTransaction",
      batch: "useSolanaSendTransactions",
      sendSingle: "Enviar 1 via cliente",
      sendBatch: "Enviar 2 via cliente",
      noSend: "Aun no hay envio del cliente",
      whenToUse:
        "Cuando usarla: tu app posee las claves de firma, es decir flujos de relayer, de servidor o de backend donde el cliente firma y paga sin una wallet en el medio.",
    },
    solanaPay: {
      request: {
        title: "Solicitud de Solana Pay y QR",
        description:
          "Lado del comercio: crea una solicitud de transferencia solana:, genera una referencia de pago y represéntala como código QR. La referencia es lo que te permite encontrar el pago on chain más tarde, así que el QR y la comprobación de liquidación deben usar la misma solicitud.",
        networkNotice:
          "Esta demo funciona en devnet y una URL solana: no indica qué red usar, así que cambia la wallet que paga a devnet antes de escanear. Phantom en Android puede mostrar entonces «Failed to simulate the results of this request» y marcar la solicitud como insegura. Esa advertencia viene de la simulación propia de Phantom, no de esta solicitud: la misma transferencia se simula sin errores en devnet y se liquida al aprobarla. Antes de confirmar, comprueba que el destinatario y el importe que muestra Phantom coinciden con esta página.",
        recipient: "Dirección del destinatario",
        recipientPlaceholder: "Introduce la clave pública del comercio",
        useConnectedWallet: "Usar la wallet conectada",
        amount: "Importe en SOL",
        splToken: "Mint del token SPL (opcional)",
        splTokenPlaceholder: "Déjalo vacío para SOL nativo",
        label: "Etiqueta",
        labelPlaceholder: "Tienda Vue Solana",
        message: "Mensaje",
        messagePlaceholder: "Pedido 1042",
        memo: "Memo",
        memoPlaceholder: "pedido-1042",
        create: "Crear solicitud de pago",
        creating: "Creando...",
        verify: "Verificar la liquidación",
        watch: "Vigilar el estado",
        stopWatching: "Dejar de vigilar",
        reset: "Restablecer",
        labels: {
          requestUrl: "URL de la solicitud",
          reference: "Referencia",
          parsedRecipient: "Destinatario leído",
          parsedAmount: "Importe leído",
          parsedLabel: "Etiqueta leída",
          parsedMemo: "Memo leído",
          referenceCount: "Referencias en la URL",
          polling: "Sondeo de estado económico",
          verificationStatus: "Estado de verificación",
          verified: "Verificado",
          signature: "Firma",
          reason: "Motivo",
        },
        fallback: {
          noRequest: "Aún no hay solicitud",
          noReference: "Aún no hay referencia",
          noRecipient: "Aún no hay destinatario",
          notSet: "Sin definir",
          noLabel: "Sin etiqueta",
          noMemo: "Sin memo",
          notPolling: "sin sondeo",
          noSignature: "Sin firma",
          noReason: "ninguno",
        },
        disabled: {
          recipient: "Introduce una dirección de destinatario válida.",
          splToken: "Introduce un mint de token SPL válido o deja el campo vacío.",
          amount: "Introduce un importe mayor que 0 SOL.",
        },
        hint: "La verificación consulta getSignaturesForAddress(reference) durante un máximo de cinco segundos y luego confirma que la transacción paga al destinatario y el importe esperados. Una solicitud que nunca se pagó aparece como expired, porque no se liquidó nada con esta referencia.",
      },
      scanner: {
        title: "Escanear y previsualizar un pago",
        description:
          "Lado del pagador: escanea el código QR de un comercio o pega la URL, revisa exactamente qué se le pedirá pagar a la wallet y págalo con la wallet conectada. Los datos escaneados no son de confianza, así que no se envía nada hasta que pulses Pagar, y la wallet sigue pidiendo tu aprobación.",
        start: "Iniciar cámara",
        stop: "Detener cámara",
        reset: "Restablecer",
        cameraUnsupported:
          "Este navegador no expone ninguna API de cámara. Pega la URL de pago abajo en su lugar.",
        barcodeUnsupported:
          "Este navegador no tiene BarcodeDetector, así que la cámara no puede decodificar un código QR. Pega la URL de pago abajo en su lugar.",
        urlLabel: "URL de pago",
        urlPlaceholder: "solana:DESTINATARIO?amount=0.001&label=Ejemplo",
        validate: "Validar URL",
        openInWallet: "Abrir la solicitud de pago en una wallet",
        pasteFirst: "Primero pega una URL de Solana Pay.",
        pay: "Pagar con la wallet conectada",
        paid: "Pago confirmado.",
        viewPayment: "Ver transacción",
        payDisabled: {
          connectWallet: "Conecta una wallet para pagar esta solicitud.",
          transactionRequest:
            "Las solicitudes de transacción las crea el servidor del comercio; ábrelas en una wallet.",
          splToken: "Esta demo solo paga en SOL; abre los pagos con tokens en una wallet.",
          amount: "Esta solicitud no tiene importe, así que la demo no puede pagarla.",
        },
        payFailed: {
          accountNotFound:
            "Tu cuenta de wallet no tiene SOL en {cluster}. Añade fondos (por ejemplo, con un airdrop de devnet) y vuelve a pagar.",
          insufficientFundsForFee:
            "Tu wallet no tiene suficiente SOL en {cluster} para pagar la comisión de red.",
          blockhashNotFound: "La transacción caducó antes de llegar a la red. Vuelve a pagar.",
        },
        labels: {
          scanResult: "Resultado del escaneo",
          kind: "Tipo",
          link: "Enlace",
          recipient: "Destinatario",
          amount: "Importe",
          splToken: "Mint del token SPL",
          label: "Etiqueta",
          message: "Mensaje",
          memo: "Memo",
          references: "Referencias",
        },
        values: {
          transactionRequest: "solicitud de transacción",
          transferRequest: "solicitud de transferencia",
          nativeSol: "SOL nativo",
          tokenUnits: "unidades de token",
          none: "ninguna",
        },
        fallback: {
          notSet: "Sin definir",
          noLabel: "Sin etiqueta",
          noMessage: "Sin mensaje",
          noMemo: "Sin memo",
        },
        hint: "Nunca envíes automáticamente una solicitud escaneada. Muestra el destinatario, el importe, el token y el memo, y deja que el usuario apruebe el aviso de la wallet. La liquidación solo es real cuando la transacción se confirma on chain con esa referencia.",
      },
    },
    airdrop: {
      title: "Airdrop de SOL",
      description:
        "Solicita un airdrop en devnet hacia el signer payer del cliente mediante la capacidad de airdrop del cliente. Los faucets de devnet limitan la tasa, así que los errores suelen ser temporales.",
      request: "Airdrop de 1 SOL",
      connectHint: "Esperando a que el signer del cliente esté listo.",
      signature: "Firma: {signature}",
      noSignature: "Aún no hay airdrop",
    },
  },
};
