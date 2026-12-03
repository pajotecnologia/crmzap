describe("playNotificationSound", () => {
  let playMock;
  let pauseMock;
  let createdInstances;
  let originalAudio;

  beforeEach(() => {
    jest.resetModules();
    createdInstances = [];
    playMock = jest.fn(() => Promise.resolve());
    pauseMock = jest.fn();
    originalAudio = global.Audio;

    global.Audio = jest.fn((src) => {
      const instance = {
        src,
        preload: "",
        volume: 1,
        muted: false,
        paused: true,
        currentTime: 0,
        play: jest.fn(() => {
          instance.paused = false;
          return playMock();
        }),
        pause: jest.fn(() => {
          instance.paused = true;
          return pauseMock();
        }),
      };
      createdInstances.push(instance);
      return instance;
    });
  });

  afterEach(() => {
    global.Audio = originalAudio;
  });

  it("toca o áudio com volume limitado e ignora rejeição de autoplay sem lançar erro", async () => {
    playMock.mockReturnValueOnce(Promise.reject(new Error("NotAllowedError")));
    const { playNotificationSound } = require("./playNotificationSound");

    const ok = playNotificationSound("/sound.mp3", 1.5);
    expect(ok).toBe(true);
    expect(createdInstances).toHaveLength(1);
    expect(createdInstances[0].volume).toBe(1);
    expect(createdInstances[0].muted).toBe(false);
    expect(playMock).toHaveBeenCalledTimes(1);

    await Promise.resolve();
  });

  it("não toca quando volume é 0", () => {
    const { playNotificationSound } = require("./playNotificationSound");

    const ok = playNotificationSound("/sound.mp3", 0);
    expect(ok).toBe(false);
    expect(playMock).not.toHaveBeenCalled();
  });

  it("desbloqueia áudios registrados no primeiro gesto do usuário", async () => {
    const {
      registerNotificationSound,
    } = require("./playNotificationSound");

    const audio = registerNotificationSound("/chat_notify.mp3");
    expect(audio).not.toBeNull();

    window.dispatchEvent(new Event("pointerdown"));
    await Promise.resolve();
    await Promise.resolve();

    expect(playMock).toHaveBeenCalledTimes(1);
    expect(pauseMock).toHaveBeenCalledTimes(1);
    expect(audio.muted).toBe(false);
  });
});
