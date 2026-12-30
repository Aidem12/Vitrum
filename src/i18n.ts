// Spanish when Steam is in Spanish, English otherwise. Few words: the interface explains itself.

const en = {
  enabled: "Vitrum",
  look: "Look",
  topBar: "Top bar",
  more: "More",
  clock: "Clock",
  date: "Date",
  game: "Running game",
  battery: "Battery",
  batteryPercent: "Battery percentage",
  batteryInside: "Percentage inside the icon",
  wifi: "Wi-Fi",
  waves: "Waves",
  avatar: "Profile picture",
  autoContrast: "Automatic contrast",
  menus: "Glass menus",
  glassSettings: "Glass Settings",
  toasts: "Glass notifications",
  transitions: "Smooth pages",
  pages: "Home and games",
  quickStart: "Start with A (X opens the page)",
  quietFriends: "Hide friends playing",
  safeMode: "Safe mode",
  restored: "Something changed in Steam: that part has its own look back.",
  retry: "Try again",
  rightPanel: "Right panel",
  leftPanel: "Left panel",
  plugins: "Plugins",
  order: "Order",
  main: {
    home: "Home", library: "Library", store: "Store", chat: "Friends & chat",
    media: "Media", downloads: "Downloads", settings: "Settings", power: "Power",
  } as Record<string, string>,
  quick: {
    "0": "Notifications", "3": "Friends", "4": "Quick settings", "5": "Performance", "7": "Soundtracks", "6": "Help",
  } as Record<string, string>,
};

const es: typeof en = {
  enabled: "Vitrum",
  look: "Diseño",
  topBar: "Barra superior",
  more: "Más",
  clock: "Hora",
  date: "Fecha",
  game: "Juego abierto",
  battery: "Batería",
  batteryPercent: "Porcentaje de batería",
  batteryInside: "Porcentaje dentro del icono",
  wifi: "Wi-Fi",
  waves: "Waves",
  avatar: "Foto de perfil",
  autoContrast: "Contraste automático",
  menus: "Menús de vidrio",
  glassSettings: "Ajustes de vidrio",
  toasts: "Notificaciones de vidrio",
  transitions: "Páginas fluidas",
  pages: "Inicio y juegos",
  quickStart: "Iniciar con A (X abre la ficha)",
  quietFriends: "Ocultar amigos jugando",
  safeMode: "Modo seguro",
  restored: "Algo cambió en Steam: esa parte volvió a su diseño original.",
  retry: "Reintentar",
  rightPanel: "Panel derecho",
  leftPanel: "Panel izquierdo",
  plugins: "Plugins",
  order: "Orden",
  main: {
    home: "Inicio", library: "Biblioteca", store: "Tienda", chat: "Amigos y chat",
    media: "Multimedia", downloads: "Descargas", settings: "Configuraciones", power: "Encender/Apagar",
  },
  quick: {
    "0": "Notificaciones", "3": "Amigos", "4": "Configuraciones rápidas", "5": "Rendimiento", "7": "Bandas sonoras", "6": "Ayuda",
  },
};

export type Strings = typeof en;

export function strings(): Strings {
  try {
    const language = (navigator.language || "").toLowerCase();
    return language.startsWith("es") ? es : en;
  } catch {
    return en;
  }
}
