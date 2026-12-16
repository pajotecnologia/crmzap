const DEFAULT_GOOGLE_COLOR = "#4285F4";

/** Normaliza hex (#RGB ou #RRGGBB) para #RRGGBB, com fallback para o azul Google. */
export function normalizeGoogleHex(hex) {
  const raw = String(hex || "").trim();
  if (/^#[0-9a-fA-F]{6}$/.test(raw)) return raw;
  const short = raw.match(/^#([0-9a-fA-F])([0-9a-fA-F])([0-9a-fA-F])$/);
  if (short) {
    return `#${short[1]}${short[1]}${short[2]}${short[2]}${short[3]}${short[3]}`;
  }
  return DEFAULT_GOOGLE_COLOR;
}

function hexToRgb(hex) {
  const norm = normalizeGoogleHex(hex).slice(1);
  return {
    r: parseInt(norm.slice(0, 2), 16),
    g: parseInt(norm.slice(2, 4), 16),
    b: parseInt(norm.slice(4, 6), 16),
  };
}

function darkenRgbForLightText({ r, g, b }) {
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  const factor = luminance > 0.72 ? 0.38 : luminance > 0.5 ? 0.5 : 0.65;
  const dr = Math.round(r * factor);
  const dg = Math.round(g * factor);
  const db = Math.round(b * factor);
  return `rgb(${dr}, ${dg}, ${db})`;
}

/**
 * Resolve a cor efetiva de um evento/recurso do Google Agenda (evento ou agenda pai).
 */
export function resolveGoogleEventColor(resource) {
  return normalizeGoogleHex(
    resource?.backgroundColor || resource?.calendarColor || resource?.eventColor
  );
}

/**
 * Estilo visual para eventos do Google Calendar preservando a cor da agenda
 * com contraste legível nos temas claro e escuro.
 */
export function getGoogleCalendarEventStyle(colorHex, isDark = false) {
  const hex = normalizeGoogleHex(colorHex);
  const rgb = hexToRgb(hex);
  return {
    backgroundColor: `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${isDark ? 0.24 : 0.15})`,
    border: `1px solid rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${isDark ? 0.6 : 0.45})`,
    borderLeft: `4px solid ${hex}`,
    color: isDark ? "#F8FAFC" : darkenRgbForLightText(rgb),
    borderRadius: 10,
    padding: "6px 8px",
    fontSize: 12,
  };
}
