import { logger } from './logger';

// The notification sound: two short notes, made by the browser (Web Audio),
// so there's no sound file to load. Browsers only allow sound after the
// user has clicked something on the page; before that it stays silent.
let audio: AudioContext | null = null;

const NOTES_HZ = [880, 1320]; // A5, then E6
const NOTE_GAP_S = 0.12; // the 2nd note starts this much later
const NOTE_LENGTH_S = 0.18;
const VOLUME = 0.15; // quiet: 0..1

export function playNotificationSound() {
  try {
    audio ??= new AudioContext();
    if (audio.state === 'suspended') void audio.resume();
    const now = audio.currentTime;
    NOTES_HZ.forEach((hz, i) => {
      const start = now + i * NOTE_GAP_S;
      const note = audio!.createOscillator();
      const gain = audio!.createGain();
      note.frequency.value = hz;
      // fade in and out: a sudden start/stop clicks
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(VOLUME, start + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + NOTE_LENGTH_S);
      note.connect(gain).connect(audio!.destination);
      note.start(start);
      note.stop(start + NOTE_LENGTH_S + 0.02);
    });
  } catch (err) {
    logger.debug('notification sound failed', { error: String(err) });
  }
}
