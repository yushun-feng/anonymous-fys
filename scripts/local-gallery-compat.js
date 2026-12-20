import { closeSync, existsSync, mkdirSync, openSync, readSync, renameSync, statSync, unlinkSync } from 'node:fs';
import { basename, dirname, extname, join } from 'node:path';
import { spawn } from 'node:child_process';
import { resolveFfmpeg } from './local-gallery-ffmpeg.js';

const CACHE_DIR = '.gallery-cache';


/** @type {Map<string, { codec: string, browser: boolean }>} */
const sniffCache = new Map();

/**
 * @typedef {{
 *   done: boolean,
 *   percent: number,
 *   error: string | null,
 *   promise: Promise<string | null>,
 * }} CompatJob
 */

/** @type {Map<string, CompatJob>} */
const jobs = new Map();

/**
 * Browser-playable renditions next to the source, under `<album>/.gallery-cache/`.
 * `.browser.*` = remuxed (`-c copy`, seconds); `.h264.mp4` = full re-encode.
 * @param {string} videoAbs
 */
export function compatCachePaths(videoAbs) {
  const dir = join(dirname(videoAbs), CACHE_DIR);
  const base = basename(videoAbs);
  return {
    mp4: join(dir, `${base}.browser.mp4`),
    webm: join(dir, `${base}.browser.webm`),
    reencode: join(dir, `${base}.h264.mp4`),
  };
}

/**
 * Legacy single-path helper (full re-encode target).
 * @param {string} videoAbs
 */
export function compatCachePath(videoAbs) {
  return compatCachePaths(videoAbs).reencode;
}

/**
 * @param {string} videoAbs
 * @returns {string | null}
 */
export function getCachedCompatPath(videoAbs) {
  const paths = compatCachePaths(videoAbs);
  const candidates = [paths.mp4, paths.webm, paths.reencode];
  try {
    const srcMtime = statSync(videoAbs).mtimeMs;
    for (const cached of candidates) {
      if (!existsSync(cached) || !statSync(cached).isFile() || statSync(cached).size <= 0) continue;
      if (statSync(cached).mtimeMs < srcMtime) continue;
      return cached;
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * @param {string} videoAbs
 * @returns {{ codec: string, browser: boolean }}
 */
export function sniffVideoCodec(videoAbs) {
  // Chrome/Edge never demux Matroska: direct playback always fails, so transcode up front.
  if (extname(videoAbs).toLowerCase() === '.mkv') {
    return { codec: 'matroska', browser: false };
  }
  let size = 0;
  let mtime = 0;
  try {
    const st = statSync(videoAbs);
    size = st.size;
    mtime = st.mtimeMs;
  } catch {
    return { codec: 'unknown', browser: true };
  }
  const key = `${videoAbs}|${size}|${mtime}`;
  const hit = sniffCache.get(key);
  if (hit) return hit;

  /** @type {{ codec: string, browser: boolean }} */
  let result = { codec: 'unknown', browser: true };
  let fd;
  try {
    fd = openSync(videoAbs, 'r');
    const moov = readMoov(fd, size);
    if (moov) result = classifyMoov(moov);
  } catch {
    result = { codec: 'unknown', browser: true };
  } finally {
    if (fd !== undefined) {
      try {
        closeSync(fd);
      } catch {
        /* ignore */
      }
    }
  }
  sniffCache.set(key, result);
  return result;
}

/**
 * Start (or reuse) an H.264 transcode. Failures stay on the job until `restart`.
 * @param {string} videoAbs
 * @param {{ restart?: boolean }} [opts]
 * @returns {CompatJob}
 */
export function kickCompatVideo(videoAbs, opts = {}) {
  const cached = getCachedCompatPath(videoAbs);
  if (cached && !opts.restart) {
    return {
      done: true,
      percent: 100,
      error: null,
      promise: Promise.resolve(cached),
    };
  }

  const existing = jobs.get(videoAbs);
  if (existing && !existing.done) return existing;
  if (existing?.error && !opts.restart) return existing;

  /** @type {CompatJob} */
  const job = {
    done: false,
    percent: 0,
    error: null,
    promise: Promise.resolve(null),
  };
  job.promise = runCompatJob(videoAbs, job).finally(() => {
    job.done = true;
  });
  jobs.set(videoAbs, job);
  return job;
}

/**
 * @param {number} fd
 * @param {number} size
 * @returns {Buffer | null}
 */
function readMoov(fd, size) {
  const headLen = Math.min(size, 256 * 1024);
  const head = readAt(fd, 0, headLen);
  const located = locateTopLevel(head, 'moov');
  if (located && located.size > 8 && located.offset + located.size <= size) {
    const moov = readAt(fd, located.offset, Math.min(located.size, 32 * 1024 * 1024));
    return moov.length > 8 ? moov : null;
  }

  // moov-at-end: the tail buffer starts mid-box, so walk it by locating the
  // `moov` tag and validating the 4-byte size field in front of it.
  const tailLen = Math.min(size, 8 * 1024 * 1024);
  if (tailLen <= headLen) return null;
  const tailStart = size - tailLen;
  const tail = readAt(fd, tailStart, tailLen);
  const found = findMoovInTail(tail, tailStart, size);
  if (!found) return null;
  const moov = readAt(fd, found.abs, Math.min(found.size, 32 * 1024 * 1024));
  return moov.length > 8 ? moov : null;
}

/**
 * Find a top-level `moov` box inside a buffer that may start mid-box.
 * @param {Buffer} tail
 * @param {number} tailStart absolute file offset of tail[0]
 * @param {number} fileSize
 * @returns {{ abs: number, size: number } | null}
 */
function findMoovInTail(tail, tailStart, fileSize) {
  const tag = Buffer.from('moov');
  let idx = tail.indexOf(tag);
  while (idx !== -1) {
    const boxStart = idx - 4;
    if (boxStart >= 0) {
      let boxSize = tail.readUInt32BE(boxStart);
      let header = 8;
      if (boxSize === 1 && boxStart + 16 <= tail.length) {
        const big = tail.readBigUInt64BE(boxStart + 8);
        boxSize = big > BigInt(Number.MAX_SAFE_INTEGER) ? 0 : Number(big);
        header = 16;
      }
      const abs = tailStart + boxStart;
      if (boxSize >= header && abs + boxSize <= fileSize) return { abs, size: boxSize };
    }
    idx = tail.indexOf(tag, idx + 1);
  }
  return null;
}

/**
 * @param {Buffer} buf
 * @param {string} want
 * @returns {{ offset: number, size: number } | null}
 */
function locateTopLevel(buf, want) {
  let off = 0;
  while (off + 8 <= buf.length) {
    let size = buf.readUInt32BE(off);
    const type = buf.toString('latin1', off + 4, off + 8);
    let header = 8;
    if (size === 1 && off + 16 <= buf.length) {
      const big = buf.readBigUInt64BE(off + 8);
      size = big > BigInt(Number.MAX_SAFE_INTEGER) ? Number.MAX_SAFE_INTEGER : Number(big);
      header = 16;
    } else if (size === 0) {
      size = buf.length - off;
    }
    if (!Number.isFinite(size) || size < header) return null;
    if (type === want) return { offset: off, size };
    if (off + size > buf.length) return null;
    off += size;
  }
  return null;
}

/**
 * @param {Buffer} moov
 * @returns {{ codec: string, browser: boolean }}
 */
function classifyMoov(moov) {
  const has = (tag) => moov.includes(Buffer.from(tag));
  if (has('hvc1') || has('hev1') || has('dvh1') || has('dvhe')) {
    return { codec: 'hevc', browser: false };
  }
  if (has('av01')) return { codec: 'av1', browser: true };
  if (has('vp09') || has('vp08')) return { codec: 'vp9', browser: true };
  if (has('avc1') || has('avc3')) {
    const hi = avcProfileUnsupported(moov);
    return { codec: hi ? 'avc-hi10' : 'avc', browser: !hi };
  }
  if (has('mp4v')) return { codec: 'mpeg4', browser: false };
  return { codec: 'other', browser: false };
}

/**
 * Chrome/Edge reject AVC High 10 / 4:2:2 / 4:4:4.
 * @param {Buffer} moov
 */
function avcProfileUnsupported(moov) {
  const tag = Buffer.from('avcC');
  let i = 0;
  while ((i = moov.indexOf(tag, i)) !== -1) {
    const profile = moov[i + 5];
    if (profile === 110 || profile === 122 || profile === 144) return true;
    i += 4;
  }
  return false;
}

/**
 * @param {number} fd
 * @param {number} pos
 * @param {number} len
 */
function readAt(fd, pos, len) {
  const buf = Buffer.alloc(len);
  const n = readSync(fd, buf, 0, len, pos);
  return buf.subarray(0, n);
}

/**
 * Remux when only the container is the problem (`.mkv`), re-encode only when the
 * codec itself is unplayable (HEVC / 10-bit / MPEG-4).
 * @param {string} videoAbs
 * @param {CompatJob} job
 * @returns {Promise<string | null>}
 */
async function runCompatJob(videoAbs, job) {
  const info = await probeStreams(videoAbs);
  const plan = planRemux(info);
  if (plan) {
    const remuxed = await runRemux(videoAbs, job, plan);
    if (remuxed) return remuxed;
    job.error = null;
  }
  return runTranscode(videoAbs, job);
}

/**
 * @param {{ video: string, audio: string | null, pixFmt: string } | null} info
 * @returns {{ ext: '.mp4' | '.webm', copyAudio: boolean } | null}
 */
function planRemux(info) {
  if (!info || !info.video) return null;
  if (info.video === 'vp8' || info.video === 'vp9' || info.video === 'av1') {
    return { ext: '.webm', copyAudio: info.audio === 'opus' || info.audio === 'vorbis' };
  }
  // 8-bit 4:2:0 AVC is the only H.264 Chrome/Edge decode reliably.
  if (info.video === 'h264' && /^yuvj?420p$/.test(info.pixFmt || '')) {
    const copyAudio =
      !info.audio || ['aac', 'mp3', 'ac3', 'eac3', 'alac'].includes(info.audio);
    return { ext: '.mp4', copyAudio };
  }
  return null;
}

/**
 * Read codec info from `ffmpeg -i` (exits 1 after printing the header).
 * @param {string} videoAbs
 * @returns {Promise<{ video: string, audio: string | null, pixFmt: string } | null>}
 */
function probeStreams(videoAbs) {
  return new Promise((resolvePromise) => {
    const child = spawn(resolveFfmpeg(), ['-hide_banner', '-i', videoAbs], {
      windowsHide: true,
      shell: false,
    });
    let stderr = '';
    let settled = false;
    const finish = (/** @type {{ video: string, audio: string | null, pixFmt: string } | null} */ v) => {
      if (settled) return;
      settled = true;
      resolvePromise(v);
    };
    child.stderr?.on('data', (chunk) => {
      stderr = (stderr + String(chunk)).slice(-8000);
    });
    child.on('error', () => finish(null));
    child.on('close', () => finish(parseStreams(stderr)));
  });
}

/**
 * @param {string} text
 * @returns {{ video: string, audio: string | null, pixFmt: string } | null}
 */
function parseStreams(text) {
  const video = /Stream #\d+:\d+[^:]*: Video: ([\w-]+)/.exec(text);
  if (!video) return null;
  const audio = /Stream #\d+:\d+[^:]*: Audio: ([\w-]+)/.exec(text);
  const pix = /Video: [\w-]+[^,]*,\s*([a-z0-9]+)/i.exec(text);
  return {
    video: video[1].toLowerCase(),
    audio: audio ? audio[1].toLowerCase() : null,
    pixFmt: pix ? pix[1].toLowerCase() : '',
  };
}

/**
 * Container swap with `-c copy` — only the audio may need re-encoding.
 * @param {string} videoAbs
 * @param {CompatJob} job
 * @param {{ ext: '.mp4' | '.webm', copyAudio: boolean }} plan
 * @returns {Promise<string | null>}
 */
function runRemux(videoAbs, job, plan) {
  const paths = compatCachePaths(videoAbs);
  const out = plan.ext === '.webm' ? paths.webm : paths.mp4;
  mkdirSync(dirname(out), { recursive: true });
  const tmp = `${out}.${process.pid}.${Date.now()}.tmp${plan.ext}`;
  const args = ['-hide_banner', '-y', '-i', videoAbs, '-map', '0:v:0', '-map', '0:a:0?', '-c:v', 'copy'];
  if (plan.copyAudio) {
    args.push('-c:a', 'copy');
  } else if (plan.ext === '.webm') {
    args.push('-c:a', 'libopus', '-b:a', '128k');
  } else {
    args.push('-c:a', 'aac', '-b:a', '160k');
  }
  if (plan.ext === '.mp4') args.push('-movflags', '+faststart');
  args.push('-progress', 'pipe:1', '-nostats', tmp);
  return runFfmpeg(args, tmp, out, job);
}

/**
 * @param {string} videoAbs
 * @param {CompatJob} job
 * @returns {Promise<string | null>}
 */
function runTranscode(videoAbs, job) {
  const cached = compatCachePath(videoAbs);
  mkdirSync(dirname(cached), { recursive: true });
  const tmp = `${cached}.${process.pid}.${Date.now()}.tmp.mp4`;
  const args = [
    '-hide_banner',
    '-y',
    '-i',
    videoAbs,
    '-map',
    '0:v:0',
    '-map',
    '0:a:0?',
    '-c:v',
    'libx264',
    '-preset',
    'veryfast',
    '-crf',
    '23',
    '-pix_fmt',
    'yuv420p',
    '-vf',
    'scale=trunc(iw/2)*2:trunc(ih/2)*2',
    '-c:a',
    'aac',
    '-b:a',
    '160k',
    '-movflags',
    '+faststart',
    '-progress',
    'pipe:1',
    '-nostats',
    tmp,
  ];
  return runFfmpeg(args, tmp, cached, job);
}

/**
 * @param {string[]} args ffmpeg args ending with the temp output path
 * @param {string} tmp
 * @param {string} finalPath
 * @param {CompatJob} job
 * @returns {Promise<string | null>}
 */
function runFfmpeg(args, tmp, finalPath, job) {
  return new Promise((resolvePromise) => {
    const child = spawn(resolveFfmpeg(), args, { windowsHide: true, shell: false });
    let durationMs = 0;
    let stderr = '';
    let stdoutBuf = '';
    let settled = false;

    const finish = (/** @type {string | null} */ path) => {
      if (settled) return;
      settled = true;
      resolvePromise(path);
    };

    child.stdout?.on('data', (chunk) => {
      stdoutBuf = (stdoutBuf + String(chunk)).slice(-4000);
      const times = [...stdoutBuf.matchAll(/out_time=(\d+):(\d+):(\d+(?:\.\d+)?)/g)];
      const last = times[times.length - 1];
      if (!last || durationMs <= 0) return;
      const outMs = (Number(last[1]) * 3600 + Number(last[2]) * 60 + Number(last[3])) * 1000;
      job.percent = Math.max(0, Math.min(99, Math.round((outMs / durationMs) * 100)));
    });
    child.stderr?.on('data', (chunk) => {
      stderr = (stderr + String(chunk)).slice(-1500);
      const d = /Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/.exec(stderr);
      if (d) {
        durationMs = (Number(d[1]) * 3600 + Number(d[2]) * 60 + Number(d[3])) * 1000;
      }
    });
    child.on('error', () => {
      job.error = '没有找到 ffmpeg，无法生成浏览器可播的版本。';
      cleanupTmp(tmp);
      finish(null);
    });
    child.on('close', (code) => {
      if (settled) return;
      if (code !== 0 || !existsSync(tmp) || statSync(tmp).size <= 0) {
        console.error('[local-gallery] ffmpeg failed', code, stderr.slice(-800));
        job.error = '转换失败。文件可能损坏，或 ffmpeg 不支持这个编码。';
        cleanupTmp(tmp);
        finish(null);
        return;
      }
      try {
        renameSync(tmp, finalPath);
      } catch {
        cleanupTmp(tmp);
        job.error = '转换结果无法写入缓存。';
        finish(null);
        return;
      }
      job.percent = 100;
      job.error = null;
      finish(finalPath);
    });
  });
}

/** @param {string} tmp */
function cleanupTmp(tmp) {
  try {
    unlinkSync(tmp);
  } catch {
    /* ignore */
  }
}
