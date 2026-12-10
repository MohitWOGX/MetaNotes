export function prepareMilestoneChime() {
  let audio: AudioContext;
  try {
    audio = new AudioContext();
  } catch {
    return;
  }

  const ready = audio.resume().catch(() => undefined);
  return async (completed: boolean) => {
    if (completed) {
      await ready;
      if (audio.state === "running") {
        for (const [index, frequency] of [659.25, 880].entries()) {
          const start = audio.currentTime + index * 0.075;
          const tone = audio.createOscillator();
          const volume = audio.createGain();
          tone.frequency.value = frequency;
          volume.gain.setValueAtTime(0.0001, start);
          volume.gain.exponentialRampToValueAtTime(0.065, start + 0.018);
          volume.gain.exponentialRampToValueAtTime(0.0001, start + 0.18);
          tone.connect(volume).connect(audio.destination);
          tone.start(start);
          tone.stop(start + 0.19);
        }
        await new Promise((resolve) => setTimeout(resolve, 300));
      }
    }
    await audio.close().catch(() => undefined);
  };
}
