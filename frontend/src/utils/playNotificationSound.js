const audioCache = new Map();
let unlockInstalled = false;
let audioUnlocked = false;

function clampVolume(volume) {
  if (typeof volume !== "number" || !Number.isFinite(volume)) return 1;
  if (volume <= 0) return 0;
  if (volume >= 1) return 1;
  return volume;
}

function getOrCreateAudio(src) {
  if (!src || typeof Audio !== "function") return null;
  let audio = audioCache.get(src);
  if (!audio) {
    audio = new Audio(src);
    audio.preload = "auto";
    audioCache.set(src, audio);
  }
  return audio;
}

function unlockRegisteredAudios() {
  if (audioUnlocked) return;
  audioUnlocked = true;

  audioCache.forEach((audio) => {
    if (!audio || !audio.paused) return;
    try {
      audio.muted = true;
      const res = audio.play();
      if (res && typeof res.then === "function") {
        res
          .then(() => {
            audio.pause();
            audio.currentTime = 0;
            audio.muted = false;
          })
          .catch(() => {
            audio.muted = false;
            audioUnlocked = false;
          });
      } else {
        audio.pause();
        audio.currentTime = 0;
        audio.muted = false;
      }
    } catch {
      audio.muted = false;
      audioUnlocked = false;
    }
  });
}

/**
 * Registra desbloqueio único de autoplay no primeiro gesto do usuário na página
 * (necessário em Safari/iOS e útil quando WebAudio/HTMLAudio começa bloqueado).
 */
export function installAudioAutoplayUnlock() {
  if (unlockInstalled || typeof window === "undefined") return;
  unlockInstalled = true;

  const events = ["pointerdown", "keydown", "touchstart"];
  const handleFirstGesture = () => {
    unlockRegisteredAudios();
    if (audioUnlocked) {
      events.forEach((evt) =>
        window.removeEventListener(evt, handleFirstGesture, true)
      );
      unlockInstalled = false;
    }
  };

  events.forEach((evt) =>
    window.addEventListener(evt, handleFirstGesture, {
      capture: true,
      passive: true,
    })
  );
}

/** Pré-carrega o áudio e instala o listener de desbloqueio de autoplay. */
export function registerNotificationSound(src) {
  installAudioAutoplayUnlock();
  return getOrCreateAudio(src);
}

/**
 * Toca um som de notificação sem lançar exceções caso o navegador bloqueie autoplay
 * ou o ambiente (ex.: jsdom) não implemente mídia.
 */
export function playNotificationSound(src, volume = 1) {
  const safeVolume = clampVolume(volume);
  if (safeVolume === 0) return false;

  const audio = registerNotificationSound(src);
  if (!audio) return false;

  try {
    audio.muted = false;
    audio.volume = safeVolume;
    if (!audio.paused) {
      audio.currentTime = 0;
    }
    const playResult = audio.play();
    if (playResult && typeof playResult.catch === "function") {
      playResult.catch(() => {});
    }
    return true;
  } catch {
    return false;
  }
}
