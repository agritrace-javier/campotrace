export type Lang = "en" | "es";

export const t = {
  en: {
    // global
    back: "Back",
    cancel: "Cancel",
    confirm: "Confirm",

    // catalog
    catalogTitle: "Catalog",
    catalogSub: "Click a lot to view details.",
    lotsCount: "lots",
    createLot: "Create Lot",
    delete: "Delete",
    deleteLotQ: "Delete lot?",
    deleteLotBody: "This will permanently remove",
    deleted: "Deleted",
    removedFromCatalog: "removed from catalog.",
    openDetailsHint: "Open Details →",

    // create lot
    createLotTitle: "Create Lot",
    createLotSub: "Fill fields and Save.",
    product: "Product",
    origin: "Origin",
    harvestDate: "Harvest Date",
    batch: "Batch",
    notesOptional: "Notes (optional)",
    saveLot: "Save Lot",
    missingFields: "Missing fields",
    fillRequired: "Please fill: Product, Origin, Harvest Date, Batch.",
    invalidDate: "Invalid date",
    dateFormatHint: "Use format YYYY-MM-DD (example: 2026-01-06).",
    saved: "Saved",
    lotCreated: "Lot created:",

    // lot details
    lotDetailsTitle: "Lot Details",
    missingLotId: "Missing lot id.",
    lotNotFound: "Lot not found:",
    copyId: "Copy ID",
    share: "Share",
    copied: "Copied",
    lotIdCopied: "Lot ID copied:",
    shareNotAvailable: "Share not available",
    copyInstead: "Copy the Lot ID instead.",

    // verification
    verificationTitle: "Verification",
    verificationDesc:
      "The demo compares lot records locally. Cardano integration is planned.",

    // ⭐ rating + reviews
    ratingTitle: "Rating",
    ratingDesc: "Tap a star to rate product quality.",
    yourRating: "Your rating",

    reviewsTitle: "Reviews",
    reviewPlaceholder: "Write a short comment…",
    submitReview: "Post Review",
    noReviewsYet: "No reviews yet.",
    reviewEmpty: "Please write a comment.",
    deleteReviewQ: "Delete review?",
    deleteReviewBody: "This will permanently remove the review.",

    // about
    aboutTitle: "About CampoTrace",
    aboutIntro: "CampoTrace helps agricultural producers record where each lot comes from and share that information with buyers through a QR code.",
    aboutHowTitle: "From origin to buyer",
    aboutHowBody: "The producer records the origin and harvest details, links them to a lot, and can publish the lot with a QR code. The QR code shows the product, origin, harvest date, batch and lot ID. Photos, notes and farm history stay in the team’s private workspace.",
    aboutRegionTitle: "El Salvador first, with Central America in mind",
    aboutRegionBody: "Coffee in El Salvador is the starting point. CampoTrace is being built for producers of fruit, vegetables, and other crops across Central America.",
    aboutFounderTitle: "About the founder",
    aboutFounderBody: "For 12 years, I worked as a cultivation director and manager in the United States. That experience showed me how essential traceability is to running a cultivation operation. Knowing where a lot came from, what happened to it, and who recorded the information helped our teams make informed decisions, investigate discrepancies, and share reliable records with buyers.\n\nI founded CampoTrace to bring that same discipline to agricultural traceability in El Salvador. We’re starting with coffee and building a practical tool that helps producers document each lot at the source and lets buyers view published lot details through a QR code. My goal is to strengthen trust between producers and buyers in El Salvador and extend that work to other crops across Central America.",
    aboutIntegrityTitle: "Record integrity and Cardano",
    aboutIntegrityBody: "CampoTrace calculates a SHA-256 fingerprint for each lot record. The current demo simulates verification. Anchoring lot fingerprints on Cardano is planned.",
    aboutGoCatalog: "Open catalog",
  },

  es: {
    // global
    back: "Atrás",
    cancel: "Cancelar",
    confirm: "Confirmar",

    // catalog
    catalogTitle: "Catálogo",
    catalogSub: "Haz clic en un lote para ver detalles.",
    lotsCount: "lotes",
    createLot: "Crear Lote",
    delete: "Borrar",
    deleteLotQ: "¿Borrar lote?",
    deleteLotBody: "Esto eliminará permanentemente",
    deleted: "Borrado",
    removedFromCatalog: "eliminado del catálogo.",
    openDetailsHint: "Abrir detalles →",

    // create lot
    createLotTitle: "Crear Lote",
    createLotSub: "Llena los campos y guarda.",
    product: "Producto",
    origin: "Origen",
    harvestDate: "Fecha de cosecha",
    batch: "Lote / Batch",
    notesOptional: "Notas (opcional)",
    saveLot: "Guardar Lote",
    missingFields: "Faltan campos",
    fillRequired: "Completa: Producto, Origen, Fecha de cosecha, Batch.",
    invalidDate: "Fecha inválida",
    dateFormatHint: "Usa formato YYYY-MM-DD (ej: 2026-01-06).",
    saved: "Guardado",
    lotCreated: "Lote creado:",

    // lot details
    lotDetailsTitle: "Detalles del lote",
    missingLotId: "Falta el id del lote.",
    lotNotFound: "Lote no encontrado:",
    copyId: "Copiar ID",
    share: "Compartir",
    copied: "Copiado",
    lotIdCopied: "ID copiado:",
    shareNotAvailable: "Compartir no disponible",
    copyInstead: "Mejor copia el ID del lote.",

    // verification
    verificationTitle: "Verificación",
    verificationDesc:
      "La demo compara registros de lotes en este dispositivo. La integración con Cardano está prevista.",

    // ⭐ rating + reviews
    ratingTitle: "Calificación",
    ratingDesc: "Toca una estrella para calificar la calidad.",
    yourRating: "Tu calificación",

    reviewsTitle: "Comentarios",
    reviewPlaceholder: "Escribe un comentario corto…",
    submitReview: "Publicar",
    noReviewsYet: "Todavía no hay comentarios.",
    reviewEmpty: "Escribe un comentario.",
    deleteReviewQ: "¿Borrar comentario?",
    deleteReviewBody: "Esto eliminará permanentemente el comentario.",

    // about
    aboutTitle: "Sobre CampoTrace",
    aboutIntro: "CampoTrace ayuda a los productores agrícolas a registrar de dónde viene cada lote y a compartir esa información con compradores mediante un código QR.",
    aboutHowTitle: "Del origen al comprador",
    aboutHowBody: "El productor registra el origen y los datos de cosecha, los vincula a un lote y puede publicarlo con un código QR. El QR muestra el producto, el origen, la fecha de cosecha, el código y el ID. Las fotos, las notas y el historial agrícola quedan en el espacio privado del equipo.",
    aboutRegionTitle: "Empezamos en El Salvador con la mirada en Centroamérica",
    aboutRegionBody: "El café en El Salvador es el punto de partida. Estamos construyendo CampoTrace para productores de frutas, hortalizas y otros cultivos de toda Centroamérica.",
    aboutFounderTitle: "Sobre el fundador",
    aboutFounderBody: "Durante 12 años trabajé como director y manager de cultivos en Estados Unidos. Esa experiencia me mostró lo indispensable que es la trazabilidad en una operación de cultivo. Saber de dónde viene un lote, qué sucedió con él y quién registró la información ayuda a tomar decisiones, investigar discrepancias y compartir registros confiables con los compradores.\n\nFundé CampoTrace para llevar esa misma disciplina a la trazabilidad agrícola en El Salvador. Empezamos con el café y estamos construyendo una herramienta práctica para que los productores documenten cada lote desde su origen y los compradores consulten los datos publicados mediante un código QR. Mi objetivo es fortalecer la confianza entre productores y compradores en El Salvador y extender ese trabajo a otros cultivos de toda Centroamérica.",
    aboutIntegrityTitle: "Integridad del registro y Cardano",
    aboutIntegrityBody: "CampoTrace calcula una huella SHA-256 de cada registro de lote. El demo actual simula la verificación. El anclaje de las huellas en Cardano está previsto.",
    aboutGoCatalog: "Abrir catálogo",
  },
} as const;
