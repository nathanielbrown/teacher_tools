import { downloadBlob } from '../export';
import { playInstrumentOnContext, playDrumOnContext } from './synth';

export const audioBufferToWav = (buffer: AudioBuffer): Blob => {
  const numOfChan = buffer.numberOfChannels;
  const length = buffer.length * numOfChan * 2 + 44;
  const bufferOutput = new ArrayBuffer(length);
  const view = new DataView(bufferOutput);
  const channels: Float32Array[] = [];
  let offset = 0;
  let pos = 0;

  const setUint16 = (data: number) => {
    view.setUint16(pos, data, true);
    pos += 2;
  };
  const setUint32 = (data: number) => {
    view.setUint32(pos, data, true);
    pos += 4;
  };

  setUint32(0x46464952); // "RIFF"
  setUint32(length - 8);
  setUint32(0x45564157); // "WAVE"
  setUint32(0x20746d66); // "fmt "
  setUint32(16);
  setUint16(1); // PCM
  setUint16(numOfChan);
  setUint32(buffer.sampleRate);
  setUint32(buffer.sampleRate * 2 * numOfChan);
  setUint16(numOfChan * 2);
  setUint16(16);
  setUint32(0x61746164); // "data"
  setUint32(length - pos - 4);

  for (let i = 0; i < buffer.numberOfChannels; i++) {
    channels.push(buffer.getChannelData(i));
  }

  while (pos < length) {
    for (let i = 0; i < numOfChan; i++) {
      let sample = Math.max(-1, Math.min(1, channels[i][offset]));
      sample = (0.5 + sample < 0 ? sample * 32768 : sample * 32767) | 0;
      view.setInt16(pos, sample, true);
      pos += 2;
    }
    offset++;
  }

  return new Blob([bufferOutput], { type: 'audio/wav' });
};

export const exportSongToWav = async (
  grid: (string | null)[][],
  notes: number[],
  tempo: number,
  splits: number,
  percussionArr: { id: string }[]
): Promise<void> => {
  const OfflineCtx = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  if (!OfflineCtx) return;

  const cols = grid[0]?.length || 0;
  const interval = 60 / tempo / splits;
  const noteDuration = Math.max(0.18, Math.min(0.85, interval * 0.92));
  const totalDuration = cols * interval + 2;
  const sampleRate = 44100;
  const offlineCtx = new OfflineCtx(2, Math.ceil(sampleRate * totalDuration), sampleRate);
  const midiToFreq = (m: number) => Math.pow(2, (m - 69) / 12) * 440;

  grid.forEach((row, rIdx) => {
    row.forEach((cellVal, cIdx) => {
      if (!cellVal) return;
      const time = cIdx * interval;
      if (rIdx >= notes.length) {
        const perc = percussionArr[rIdx - notes.length];
        playDrumOnContext(offlineCtx, perc.id, time, true);
      } else {
        playInstrumentOnContext(offlineCtx, midiToFreq(notes[rIdx]), cellVal, noteDuration, time, true);
      }
    });
  });

  const renderedBuffer = await offlineCtx.startRendering();
  const wavBlob = audioBufferToWav(renderedBuffer);
  downloadBlob(wavBlob, `songmaker-${new Date().toISOString().slice(0, 10)}.wav`);
};
