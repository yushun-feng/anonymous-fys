import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

/** @type {string | null | undefined} */
let cached;

/**
 * Resolve ffmpeg for gallery poster/compat jobs.
 * Prefers env, then PATH name, then common WinGet / install locations.
 * @returns {string}
 */
export function resolveFfmpeg() {
  if (cached !== undefined && cached !== null) return cached;
  if (cached === null) return 'ffmpeg';

  const fromEnv = process.env.GALLERY_FFMPEG || process.env.FFMPEG;
  if (fromEnv && existsSync(fromEnv)) {
    cached = fromEnv;
    return cached;
  }

  for (const candidate of candidatePaths()) {
    if (existsSync(candidate)) {
      cached = candidate;
      return cached;
    }
  }

  // Fall back to PATH lookup at spawn time.
  cached = null;
  return 'ffmpeg';
}

/** @returns {string[]} */
function candidatePaths() {
  /** @type {string[]} */
  const out = [];
  const local = process.env.LOCALAPPDATA || '';
  const home = process.env.USERPROFILE || '';

  if (local) {
    out.push(join(local, 'Microsoft', 'WinGet', 'Links', 'ffmpeg.exe'));
    const packages = join(local, 'Microsoft', 'WinGet', 'Packages');
    try {
      for (const pkg of readdirSync(packages)) {
        if (!/ffmpeg/i.test(pkg)) continue;
        const pkgRoot = join(packages, pkg);
        try {
          for (const child of readdirSync(pkgRoot)) {
            const bin = join(pkgRoot, child, 'bin', 'ffmpeg.exe');
            out.push(bin);
          }
        } catch {
          /* ignore */
        }
      }
    } catch {
      /* ignore */
    }
  }

  out.push(
    'C:\\ffmpeg\\bin\\ffmpeg.exe',
    'C:\\Program Files\\ffmpeg\\bin\\ffmpeg.exe',
    'C:\\Program Files\\FFmpeg\\bin\\ffmpeg.exe',
    join(home, 'scoop', 'shims', 'ffmpeg.exe'),
    join(home, 'ffmpeg', 'bin', 'ffmpeg.exe'),
  );
  return out;
}
