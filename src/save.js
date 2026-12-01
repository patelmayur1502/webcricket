// Versioned Player Preferences & Settings Storage (localStorage)
// Keeps state as plain data with schema version validation.

const STORAGE_KEY = 'cricket_pro_3d_prefs';
export const SAVE_VERSION = 1;

export const DEFAULT_PREFS = {
  version: SAVE_VERSION,
  mode: 'super_over',
  difficulty: 'easy',
  bowlerIndex: 0,
  cameraMode: 'BATSMAN_POV',
  batsmanName: 'Virat C.',
  batSkin: 'willow',
  handedness: 'right',
  muted: false,
  volume: 0.85,
  reduceMotion: false
};

const VALID_MODES = new Set(['super_over', 't20_chase', 'net_practice']);
const VALID_DIFFS = new Set(['easy', 'medium', 'hard', 'expert']);
const VALID_CAMS = new Set(['BATSMAN_POV', 'STUMPS_CAM', 'BROADCAST_TV', 'CHASE_CAM']);
const VALID_SKINS = new Set(['willow', 'gold', 'carbon', 'neon']);
const VALID_PLAYERS = new Set(['Virat C.', 'Rohit S.', 'MS D.', 'Ben S.']);

function validatePrefs(raw) {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_PREFS };
  }

  return {
    version: SAVE_VERSION,
    mode: VALID_MODES.has(raw.mode) ? raw.mode : DEFAULT_PREFS.mode,
    difficulty: VALID_DIFFS.has(raw.difficulty) ? raw.difficulty : DEFAULT_PREFS.difficulty,
    bowlerIndex: Number.isInteger(raw.bowlerIndex) && raw.bowlerIndex >= 0 && raw.bowlerIndex <= 3
      ? raw.bowlerIndex
      : DEFAULT_PREFS.bowlerIndex,
    cameraMode: VALID_CAMS.has(raw.cameraMode) ? raw.cameraMode : DEFAULT_PREFS.cameraMode,
    batsmanName: VALID_PLAYERS.has(raw.batsmanName) ? raw.batsmanName : DEFAULT_PREFS.batsmanName,
    batSkin: VALID_SKINS.has(raw.batSkin) ? raw.batSkin : DEFAULT_PREFS.batSkin,
    handedness: raw.handedness === 'left' ? 'left' : 'right',
    muted: Boolean(raw.muted),
    volume: typeof raw.volume === 'number' && Number.isFinite(raw.volume)
      ? Math.max(0, Math.min(1, raw.volume))
      : DEFAULT_PREFS.volume,
    reduceMotion: Boolean(raw.reduceMotion)
  };
}

export function loadPrefs() {
  try {
    const serialized = window.localStorage.getItem(STORAGE_KEY);
    if (!serialized) return { ...DEFAULT_PREFS };
    const parsed = JSON.parse(serialized);
    const v = Number(parsed?.version ?? 1);
    if (!Number.isFinite(v) || v > SAVE_VERSION) {
      return { ...DEFAULT_PREFS };
    }
    return validatePrefs(parsed);
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

export function savePrefs(partial) {
  try {
    const current = loadPrefs();
    const next = validatePrefs({ ...current, ...partial, version: SAVE_VERSION });
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    return next;
  } catch {
    return { ...DEFAULT_PREFS, ...partial };
  }
}
