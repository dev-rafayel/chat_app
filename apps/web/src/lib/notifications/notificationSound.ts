import { logger } from '../logger';
import {
  SOUND_NOTES_HZ,
  SOUND_NOTE_GAP_S,
  SOUND_VOLUME,
  SOUND_NOTE_LENGTH_S,
} from './constants';

// The notification sound: two short notes, made by the browser (Web Audio),
// so there's no sound file to load. Browsers only allow sound after the
// user has clicked something on the page; before that it stays silent.
let audio: AudioContext | null = null;

export function playNotificationSound() {
  try {
    audio ??= new AudioContext();
    if (audio.state === 'suspended') void audio.resume();
    const now = audio.currentTime;
    SOUND_NOTES_HZ.forEach((hz, i) => {
      const start = now + i * SOUND_NOTE_GAP_S;
      const note = audio!.createOscillator();
      const gain = audio!.createGain();
      note.frequency.value = hz;
      // fade in and out: a sudden start/stop clicks
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(SOUND_VOLUME, start + 0.01);
      gain.gain.exponentialRampToValueAtTime(
        0.0001,
        start + SOUND_NOTE_LENGTH_S,
      );
      note.connect(gain).connect(audio!.destination);
      note.start(start);
      note.stop(start + SOUND_NOTE_LENGTH_S + 0.02);
    });
  } catch (err) {
    logger.debug('notification sound failed', { error: String(err) });
  }
}
