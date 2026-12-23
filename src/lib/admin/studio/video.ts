// Writes an MP4 (H.264 + AAC, what Instagram and TikTok ask for) from a canvas
// animation and one of the shop's songs, all in the browser. Browsers without
// their own AAC encoder (Firefox, Chrome on Linux) use a small WebAssembly one.

import { registerAacEncoder } from "@mediabunny/aac-encoder";
import { AudioBufferSource, BufferTarget, CanvasSource, Mp4OutputFormat, Output, canEncodeAudio, canEncodeVideo } from "mediabunny";

export const FPS = 30;
let aacReady = false;

export async function videoSupport(width: number, height: number) {
  if (typeof VideoEncoder === "undefined") return false;
  return canEncodeVideo("avc", { width, height, bitrate: 8e6 });
}

/** The song, cut to the video's length with a short fade in and a longer fade out. */
async function soundtrack(url: string, seconds: number) {
  const res = await fetch(url);
  if (!res.ok) throw new Error("No se ha podido cargar la música.");
  const rate = 48000;
  const ctx = new OfflineAudioContext(2, Math.round(seconds * rate), rate);
  const source = ctx.createBufferSource();
  source.buffer = await ctx.decodeAudioData(await res.arrayBuffer());
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0, 0);
  gain.gain.linearRampToValueAtTime(1, 0.1);
  gain.gain.setValueAtTime(1, Math.max(0.1, seconds - 1.3));
  gain.gain.linearRampToValueAtTime(0, seconds);
  source.connect(gain).connect(ctx.destination);
  source.start();
  return ctx.startRendering();
}

export async function recordVideo(canvas: HTMLCanvasElement, frames: number, draw: (frame: number) => void, song: string, onProgress?: (part: number) => void) {
  if (!aacReady) {
    if (!(await canEncodeAudio("aac", { numberOfChannels: 2, sampleRate: 48000, bitrate: 192e3 }))) registerAacEncoder();
    aacReady = true;
  }
  const output = new Output({ format: new Mp4OutputFormat({ fastStart: "in-memory" }), target: new BufferTarget() });
  const video = new CanvasSource(canvas, { codec: "avc", bitrate: 8e6, keyFrameInterval: 2 });
  const audio = new AudioBufferSource({ codec: "aac", bitrate: 192e3 });
  output.addVideoTrack(video, { frameRate: FPS });
  output.addAudioTrack(audio);
  const music = await soundtrack(song, frames / FPS);
  await output.start();
  await audio.add(music);
  for (let i = 0; i < frames; i++) {
    draw(i);
    await video.add(i / FPS, 1 / FPS);
    if (i % 10 === 0) onProgress?.(i / frames);
  }
  await output.finalize();
  return new Blob([output.target.buffer!], { type: "video/mp4" });
}
