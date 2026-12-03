import type { StageId } from '../types/battle';

export type BgmTrackId =
  | StageId
  | 'GIOVANNI_MMY'
  | 'N_ZEKROM'
  | 'LYSANDRE_ZYGARDE'
  | 'LYSANDRE_ZYGARDE_100'
  | 'VICTORY';

export type BgmInstrument =
  | 'pulse'
  | 'square'
  | 'saw_brass'
  | 'synth_lead'
  | 'piano'
  | 'bell'
  | 'bass_synth'
  | 'bass_slap'
  | 'organ'
  | 'flute'
  | 'pad_strings'
  | 'celesta'
  | 'soft_bass';

export interface BgmNoteEvent {
  freq: number;
  steps: number;
  vel?: number;
}

export type DrumHit = 'K' | 'S' | 'H' | 'O' | 'C' | 'KS' | '.';

export interface StageBgmTheme {
  id: BgmTrackId;
  title: string;
  bpm: number;
  totalSteps: number;
  loopStartStep: number;
  leadInst: BgmInstrument;
  leadGain: number;
  harmonyInst: BgmInstrument;
  harmonyGain: number;
  arpInst: BgmInstrument;
  arpGain: number;
  bassInst: BgmInstrument;
  bassGain: number;
  drumGain: number;
  lead: (BgmNoteEvent | null)[];
  harmony: (BgmNoteEvent | null)[];
  arp: (BgmNoteEvent | null)[];
  bass: (BgmNoteEvent | null)[];
  drums: DrumHit[];
}

const NOTE_SEMITONES: Record<string, number> = {
  C: 0,
  'C#': 1,
  Db: 1,
  D: 2,
  'D#': 3,
  Eb: 3,
  E: 4,
  F: 5,
  'F#': 6,
  Gb: 6,
  G: 7,
  'G#': 8,
  Ab: 8,
  A: 9,
  'A#': 10,
  Bb: 10,
  B: 11,
};

export function noteToFreq(note: string): number {
  const m = /^([A-G][#b]?)(-?\d)$/.exec(note.trim());
  if (!m) return 0;
  const semi = NOTE_SEMITONES[m[1]];
  const oct = Number(m[2]);
  const midi = (oct + 1) * 12 + semi;
  return 440 * Math.pow(2, (midi - 69) / 12);
}

function parseTrack(bars: string[], totalSteps: number): (BgmNoteEvent | null)[] {
  const out: (BgmNoteEvent | null)[] = new Array(totalSteps).fill(null);
  const tokens = bars
    .join(' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  let step = 0;
  for (const tok of tokens) {
    if (step >= totalSteps) break;
    const [rawNote, rawDur, rawVel] = tok.split(':');
    const dur = Math.max(1, Number(rawDur || 1));
    const vel = rawVel ? Number(rawVel) : 1;
    if (rawNote !== '-' && rawNote !== 'R') {
      const freq = noteToFreq(rawNote);
      if (freq > 0) {
        out[step] = { freq, steps: dur, vel };
      }
    }
    step += dur;
  }
  return out;
}

function repeatPattern(chunk: string, times: number): string {
  return Array.from({ length: times }, () => chunk.trim()).join(' ');
}

function parseDrums(bars: string[], totalSteps: number): DrumHit[] {
  const tokens = bars
    .join(' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean) as DrumHit[];
  const out: DrumHit[] = new Array(totalSteps).fill('.');
  for (let i = 0; i < totalSteps && i < tokens.length; i++) {
    out[i] = tokens[i];
  }
  return out;
}

// ---------------------------------------------------------------------------
// 1. GREEN (FRLG / RBY Champion & Rival Blue) - 162 BPM, 256 steps (16 bars)
// ---------------------------------------------------------------------------
const GREEN_DRUM_BAR = 'K H S H K H S H K H S K K H S O';
const GREEN_DRUM_CRASH = 'C H S H K H S H K H S K K S S O';

const GREEN_THEME: StageBgmTheme = {
  id: 'GREEN',
  title: '그린 (라이벌/챔피언 배틀)',
  bpm: 162,
  totalSteps: 256,
  loopStartStep: 0,
  leadInst: 'pulse',
  leadGain: 0.24,
  harmonyInst: 'square',
  harmonyGain: 0.11,
  arpInst: 'pulse',
  arpGain: 0.085,
  bassInst: 'bass_synth',
  bassGain: 0.24,
  drumGain: 0.16,
  lead: parseTrack(
    [
      // Part A: Bars 1-4
      'E5:2 D#5:2 E5:2 F#5:2 G5:2 F#5:2 E5:2 B4:2',
      'E5:2 F#5:2 G5:2 A5:2 B5:4 A5:2 G5:2',
      'F#5:3 G5:1 F#5:2 D5:2 E5:4 B4:4',
      'C5:2 D5:2 E5:2 F#5:2 G5:4 F#5:4',
      // Part B: Bars 5-8
      'E5:2 G5:2 B5:2 E6:2 D6:2 C6:2 B5:2 A5:2',
      'G5:2 A5:2 B5:2 G5:2 F#5:4 D#5:4',
      'E5:2 B4:2 E5:2 G5:2 F#5:2 E5:2 D#5:2 F#5:2',
      'E5:4 B5:2 G5:2 E5:4 B4:4',
      // Part C: Bars 9-12 (Soaring Champion Bridge)
      'G5:3 A5:1 B5:4 A5:2 G5:2 F#5:2 D5:2',
      'E5:3 F#5:1 G5:4 F#5:2 E5:2 D#5:2 B4:2',
      'C5:2 E5:2 G5:2 C6:2 B5:2 A5:2 G5:2 F#5:2',
      'B5:4 A5:2 G5:2 F#5:4 D#5:4',
      // Part D: Bars 13-16 (Full Climax Reprise)
      'E5:2 F#5:2 G5:2 B5:2 E6:4 D6:2 C6:2',
      'B5:2 A5:2 G5:2 F#5:2 G5:4 E5:4',
      'C5:2 D5:2 E5:2 G5:2 F#5:2 E5:2 D#5:2 F#5:2',
      'E5:4 B5:4 E6:4 B5:4',
    ],
    256
  ),
  harmony: parseTrack(
    [
      'B4:2 A4:2 B4:2 D5:2 E5:2 D5:2 B4:2 G4:2',
      'B4:2 D5:2 E5:2 F#5:2 G5:4 F#5:2 E5:2',
      'D5:3 E5:1 D5:2 A4:2 B4:4 G4:4',
      'G4:2 A4:2 C5:2 D5:2 E5:4 D#5:4',
      'B4:2 E5:2 G5:2 B5:2 B5:2 A5:2 G5:2 F#5:2',
      'E5:2 F#5:2 G5:2 E5:2 D#5:4 B4:4',
      'B4:2 G4:2 B4:2 E5:2 D5:2 C5:2 B4:2 D#5:2',
      'B4:4 G5:2 E5:2 B4:4 F#4:4',
      // Part C harmony
      'D5:3 E5:1 G5:4 F#5:2 E5:2 D5:2 A4:2',
      'C5:3 D5:1 E5:4 D5:2 C5:2 B4:2 F#4:2',
      'G4:2 C5:2 E5:2 G5:2 G5:2 F#5:2 E5:2 D5:2',
      'F#5:4 E5:2 D#5:2 B4:4 A4:4',
      // Part D harmony
      'B4:2 D5:2 E5:2 G5:2 B5:4 B5:2 A5:2',
      'G5:2 F#5:2 E5:2 D5:2 E5:4 B4:4',
      'G4:2 A4:2 C5:2 E5:2 D#5:2 C5:2 B4:2 D#5:2',
      'B4:4 G5:4 B5:4 F#5:4',
    ],
    256
  ),
  arp: parseTrack(
    [
      repeatPattern('E4:1 G4:1 B4:1 G4:1', 4),
      repeatPattern('C4:1 E4:1 G4:1 E4:1', 2) + ' ' + repeatPattern('D4:1 F#4:1 A4:1 F#4:1', 2),
      repeatPattern('D4:1 F#4:1 A4:1 F#4:1', 2) + ' ' + repeatPattern('E4:1 G4:1 B4:1 G4:1', 2),
      repeatPattern('C4:1 E4:1 G4:1 E4:1', 2) + ' ' + repeatPattern('B3:1 D#4:1 F#4:1 D#4:1', 2),
      repeatPattern('E4:1 G4:1 B4:1 E5:1', 2) + ' ' + repeatPattern('C4:1 E4:1 G4:1 C5:1', 2),
      repeatPattern('G4:1 B4:1 D5:1 B4:1', 2) + ' ' + repeatPattern('B3:1 D#4:1 F#4:1 B4:1', 2),
      repeatPattern('E4:1 G4:1 B4:1 G4:1', 2) + ' ' + repeatPattern('B3:1 D#4:1 F#4:1 D#4:1', 2),
      repeatPattern('E4:1 G4:1 B4:1 E5:1', 2) + ' ' + repeatPattern('B3:1 D#4:1 F#4:1 B4:1', 2),
      // Part C arp
      repeatPattern('G4:1 B4:1 D5:1 B4:1', 2) + ' ' + repeatPattern('D4:1 F#4:1 A4:1 F#4:1', 2),
      repeatPattern('C4:1 E4:1 G4:1 E4:1', 2) + ' ' + repeatPattern('B3:1 D#4:1 F#4:1 D#4:1', 2),
      repeatPattern('A3:1 C4:1 E4:1 A4:1', 2) + ' ' + repeatPattern('D4:1 F#4:1 A4:1 D5:1', 2),
      repeatPattern('B3:1 D#4:1 F#4:1 B4:1', 4),
      // Part D arp
      repeatPattern('E4:1 G4:1 B4:1 E5:1', 2) + ' ' + repeatPattern('C4:1 E4:1 G4:1 C5:1', 2),
      repeatPattern('D4:1 F#4:1 A4:1 D5:1', 2) + ' ' + repeatPattern('E4:1 G4:1 B4:1 E5:1', 2),
      repeatPattern('A3:1 C4:1 E4:1 A4:1', 2) + ' ' + repeatPattern('B3:1 D#4:1 F#4:1 B4:1', 2),
      repeatPattern('E4:1 G4:1 B4:1 E5:1', 2) + ' ' + repeatPattern('B3:1 D#4:1 F#4:1 B4:1', 2),
    ],
    256
  ),
  bass: parseTrack(
    [
      repeatPattern('E2:1 E3:1', 8),
      repeatPattern('C2:1 C3:1', 4) + ' ' + repeatPattern('D2:1 D3:1', 4),
      repeatPattern('D2:1 D3:1', 4) + ' ' + repeatPattern('E2:1 E3:1', 4),
      repeatPattern('C2:1 C3:1', 4) + ' ' + repeatPattern('B1:1 B2:1', 4),
      repeatPattern('E2:1 E3:1', 4) + ' ' + repeatPattern('C2:1 C3:1', 4),
      repeatPattern('G2:1 G3:1', 4) + ' ' + repeatPattern('B1:1 B2:1', 4),
      repeatPattern('E2:1 E3:1', 4) + ' ' + repeatPattern('B1:1 B2:1', 4),
      repeatPattern('E2:1 E3:1', 4) + ' ' + 'B1:2 B2:2 B1:2 D#2:2',
      // Part C bass
      repeatPattern('G2:1 G3:1', 4) + ' ' + repeatPattern('D2:1 D3:1', 4),
      repeatPattern('C2:1 C3:1', 4) + ' ' + repeatPattern('B1:1 B2:1', 4),
      repeatPattern('A1:1 A2:1', 4) + ' ' + repeatPattern('D2:1 D3:1', 4),
      repeatPattern('B1:1 B2:1', 6) + ' ' + 'B1:2 D#2:2',
      // Part D bass
      repeatPattern('E2:1 E3:1', 4) + ' ' + repeatPattern('C2:1 C3:1', 4),
      repeatPattern('D2:1 D3:1', 4) + ' ' + repeatPattern('E2:1 E3:1', 4),
      repeatPattern('A1:1 A2:1', 4) + ' ' + repeatPattern('B1:1 B2:1', 4),
      repeatPattern('E2:1 E3:1', 4) + ' ' + 'B1:2 D#2:2 F#2:2 B2:2',
    ],
    256
  ),
  drums: parseDrums(
    [
      GREEN_DRUM_CRASH,
      GREEN_DRUM_BAR,
      GREEN_DRUM_BAR,
      GREEN_DRUM_BAR,
      GREEN_DRUM_CRASH,
      GREEN_DRUM_BAR,
      GREEN_DRUM_BAR,
      GREEN_DRUM_BAR,
      GREEN_DRUM_CRASH,
      GREEN_DRUM_BAR,
      GREEN_DRUM_BAR,
      GREEN_DRUM_BAR,
      GREEN_DRUM_CRASH,
      GREEN_DRUM_BAR,
      GREEN_DRUM_BAR,
      GREEN_DRUM_CRASH,
    ],
    256
  ),
};

// ---------------------------------------------------------------------------
// 2. RED (HGSS / GSC Mt. Silver — Calm, Serene Snowy Summit) - 94 BPM, 288 steps
// ---------------------------------------------------------------------------
const RED_SILENT_BAR = '. . . . . . . . . . . . . . . .';
const RED_CALM_DRUM_BAR = 'K . . . H . . . K . . . H . . .';
const RED_CALM_TURN = 'K . . . H . . . K . . . H . O .';

const RED_THEME: StageBgmTheme = {
  id: 'RED',
  title: '레드 (은빛산 정상 · 고요한 결전)',
  bpm: 94,
  totalSteps: 288,
  loopStartStep: 32,
  leadInst: 'flute',
  leadGain: 0.21,
  harmonyInst: 'pad_strings',
  harmonyGain: 0.14,
  arpInst: 'celesta',
  arpGain: 0.11,
  bassInst: 'soft_bass',
  bassGain: 0.2,
  drumGain: 0.055,
  lead: parseTrack(
    [
      // Intro (Bars 1-2): Quiet snowy wind & lone summit chime
      'D5:8 A5:4 F5:4',
      'E5:4 D5:4 A4:8',
      // Part A (Bars 3-6): Serene Mt. Silver / Route 28 motif
      'D5:6 E5:2 F5:4 E5:4',
      'D5:4 C5:4 A4:8',
      'Bb4:6 C5:2 D5:4 F5:4',
      'E5:8 A4:4 C#5:4',
      // Part B (Bars 7-10): Wintry Summit Reflection
      'F5:6 G5:2 A5:4 F5:4',
      'G5:4 E5:4 C5:8',
      'D5:4 F5:4 E5:4 C5:4',
      'D5:12 A4:4',
      // Part C (Bars 11-14): Snowy Cavern & Crystal Light Bridge
      'A5:6 G5:2 F5:4 C5:4',
      'D5:4 Bb4:4 A4:8',
      'Bb4:4 D5:4 G5:4 E5:4',
      'E5:8 C#5:4 A4:4',
      // Part D (Bars 15-18): Quiet Legend's Resolve (Loop Turnaround)
      'D5:6 E5:2 F5:4 A5:4',
      'G5:4 F5:4 E5:4 C5:4',
      'D5:4 C5:4 Bb4:4 A4:4',
      'D5:12 -:4',
    ],
    288
  ),
  harmony: parseTrack(
    [
      // Intro pad
      'F4:16',
      'E4:8 A4:8',
      // Part A
      'F4:8 A4:8',
      'E4:8 E4:8',
      'F4:8 G4:8',
      'A4:8 G4:8',
      // Part B
      'A4:8 D5:8',
      'E5:8 G4:8',
      'Bb4:8 G4:8',
      'F4:8 E4:8',
      // Part C
      'C5:8 A4:8',
      'G4:8 F4:8',
      'F4:8 G4:8',
      'A4:8 G4:8',
      // Part D
      'F4:8 D5:8',
      'D5:8 G4:8',
      'F4:8 E4:8',
      'F4:8 A4:8',
    ],
    288
  ),
  arp: parseTrack(
    [
      // Intro snowfall celesta chimes
      'D5:4 A5:4 F5:4 D5:4',
      'C5:4 G5:4 E5:4 A4:4',
      // Part A
      'D4:2 A4:2 D5:2 F5:2 A5:2 F5:2 D5:2 A4:2',
      'C4:2 G4:2 C5:2 E5:2 A4:2 E5:2 C5:2 A4:2',
      'Bb3:2 F4:2 Bb4:2 D5:2 G4:2 D5:2 Bb4:2 G4:2',
      'A3:2 E4:2 A4:2 D5:2 A3:2 E4:2 A4:2 C#5:2',
      // Part B
      'D4:2 A4:2 D5:2 F5:2 A5:2 F5:2 D5:2 A4:2',
      'C4:2 G4:2 C5:2 E5:2 G5:2 E5:2 C5:2 G4:2',
      'Bb3:2 F4:2 Bb4:2 D5:2 C4:2 G4:2 C5:2 E5:2',
      'D4:2 A4:2 D5:2 F5:2 A3:2 E4:2 A4:2 C#5:2',
      // Part C
      'F4:2 C5:2 F5:2 A5:2 C6:2 A5:2 F5:2 C5:2',
      'G4:2 D5:2 Bb4:2 G4:2 D4:2 A4:2 F4:2 D4:2',
      'Bb3:2 F4:2 Bb4:2 D5:2 C4:2 G4:2 C5:2 E5:2',
      'A3:2 E4:2 A4:2 D5:2 A3:2 E4:2 A4:2 C#5:2',
      // Part D
      'D4:2 A4:2 D5:2 F5:2 A5:2 F5:2 D5:2 A4:2',
      'G4:2 D5:2 Bb4:2 G4:2 C4:2 G4:2 C5:2 E5:2',
      'Bb3:2 F4:2 Bb4:2 D5:2 A3:2 E4:2 A4:2 C#5:2',
      'D4:2 A4:2 D5:2 F5:2 A5:2 F5:2 D5:2 A4:2',
    ],
    288
  ),
  bass: parseTrack(
    [
      // Intro sustained cello pedal
      'D2:16',
      'C2:8 A1:8',
      // Part A
      'D2:8 A2:8',
      'C2:8 A1:8',
      'Bb1:8 G1:8',
      'A1:8 A2:4 E2:4',
      // Part B
      'D2:8 D3:8',
      'C2:8 G2:8',
      'Bb1:8 C2:8',
      'D2:8 A1:8',
      // Part C
      'F2:8 C2:8',
      'G1:8 D2:8',
      'Bb1:8 C2:8',
      'A1:8 E2:4 A1:4',
      // Part D
      'D2:8 F2:8',
      'G1:8 C2:8',
      'Bb1:8 A1:8',
      'D2:12 A1:4',
    ],
    288
  ),
  drums: parseDrums(
    [
      RED_SILENT_BAR,
      RED_SILENT_BAR,
      RED_CALM_DRUM_BAR,
      RED_CALM_DRUM_BAR,
      RED_CALM_DRUM_BAR,
      RED_CALM_TURN,
      RED_CALM_DRUM_BAR,
      RED_CALM_DRUM_BAR,
      RED_CALM_DRUM_BAR,
      RED_CALM_TURN,
      RED_CALM_DRUM_BAR,
      RED_CALM_DRUM_BAR,
      RED_CALM_DRUM_BAR,
      RED_CALM_TURN,
      RED_CALM_DRUM_BAR,
      RED_CALM_DRUM_BAR,
      RED_CALM_DRUM_BAR,
      RED_CALM_TURN,
    ],
    288
  ),
};

// ---------------------------------------------------------------------------
// 3. CYNTHIA (전투! 하나 전설의 포켓몬 : 리마스터 | Battle! Unova Legendary Pokémon — youtu.be/-jc6AYS_Usk)
//    174 BPM, 512 steps (32 bars = 44.1s), F minor (Battle! Legendary Pokémon BW)
// ---------------------------------------------------------------------------
const UNOVA_LEG_DRUM_BAR = 'K K S H K K S H K K S K K S S O';
const UNOVA_LEG_DRUM_CRASH = 'C K S H K K S H C K S H K S S O';
const UNOVA_LEG_DRUM_INTRO = 'C H S H K S S H K S S K S S S O';

const CYNTHIA_THEME: StageBgmTheme = {
  id: 'CYNTHIA',
  title: '난천 (전투! 하나 전설의 포켓몬 : 리마스터)',
  bpm: 174,
  totalSteps: 512,
  loopStartStep: 32,
  leadInst: 'synth_lead',
  leadGain: 0.255,
  harmonyInst: 'saw_brass',
  harmonyGain: 0.165,
  arpInst: 'pulse',
  arpGain: 0.11,
  bassInst: 'bass_slap',
  bassGain: 0.27,
  drumGain: 0.185,
  lead: parseTrack(
    [
      // Intro Bars 1-2: Unmistakable BW Battle! Legendary alarm siren & chromatic brass sweep
      'F5:1 Gb5:1 F5:1 E5:1 F5:1 Gb5:1 F5:1 E5:1 F5:1 Ab5:1 C6:1 Ab5:1 F5:1 Eb5:1 Db5:1 C5:1',
      'F5:2 G5:2 Ab5:2 A5:2 Bb5:2 B5:2 C6:4',
      // Part A (Bars 3-10): Authentic BW Battle! Legendary Pokémon main hook (Fm - Db - Eb - Fm)
      'F5:3 Ab5:1 G5:2 F5:2 Eb5:3 G5:1 F5:2 Eb5:2',
      'Db5:2 Eb5:2 F5:2 Ab5:2 G5:4 C5:4',
      'F5:3 Ab5:1 G5:2 F5:2 Bb5:3 Ab5:1 G5:2 F5:2',
      'Eb5:2 F5:2 G5:2 Bb5:2 C6:4 C5:4',
      'F5:3 Ab5:1 G5:2 F5:2 Eb5:3 G5:1 F5:2 Eb5:2',
      'Db5:2 Eb5:2 F5:2 Ab5:2 Bb5:4 G5:4',
      'Ab5:2 Bb5:2 C6:2 Db6:2 C6:2 Bb5:2 Ab5:2 G5:2',
      'F5:4 C6:4 F6:4 C5:4',
      // Part B (Bars 11-18): Soaring Ab Major -> Fm Refrain (Ab - Db - Eb - Fm / Bbm - C7 - Fm)
      'Ab5:4 G5:2 F5:2 Eb5:4 C5:4',
      'Db5:3 Eb5:1 F5:2 Ab5:2 G5:4 C5:4',
      'Ab5:2 Bb5:2 C6:4 Bb5:2 Ab5:2 G5:4',
      'F5:2 G5:2 Ab5:2 Bb5:2 C6:4 E5:4',
      'Db6:3 C6:1 Bb5:2 Ab5:2 G5:3 Ab5:1 Bb5:2 G5:2',
      'Eb5:3 F5:1 G5:2 Bb5:2 Ab5:4 F5:4',
      'Bb5:2 Ab5:2 G5:2 F5:2 Eb5:2 F5:2 G5:2 Bb5:2',
      'C6:4 G5:4 E5:4 C5:4',
      // Part C (Bars 19-26): Syncopated Unova Synth Call & Chromatic Escalation
      'F5:2 C6:2 F5:2 C6:2 Eb5:2 Bb5:2 Eb5:2 Bb5:2',
      'Db5:2 Ab5:2 Db5:2 Ab5:2 C5:2 G5:2 E5:2 C5:2',
      'F5:1 G5:1 Ab5:1 Bb5:1 C6:2 Ab5:2 Bb5:2 C6:2 Db6:2 Bb5:2',
      'C6:4 G5:2 E5:2 C6:4 G5:4',
      'Db6:3 C6:1 Bb5:2 Ab5:2 G5:2 F5:2 Eb5:2 Db5:2',
      'C5:2 Eb5:2 G5:2 Bb5:2 Ab5:2 G5:2 F5:2 E5:2',
      'F5:1 Gb5:1 F5:1 E5:1 F5:1 Ab5:1 C6:1 Ab5:1 G5:1 Ab5:1 G5:1 F5:1 G5:1 Bb5:1 Db6:1 Bb5:1',
      'C6:4 Bb5:4 Ab5:4 G5:4',
      // Part D (Bars 27-32): Blazing Main Hook Climax Reprise
      'F5:3 Ab5:1 G5:2 F5:2 Eb5:3 G5:1 F5:2 Eb5:2',
      'Db5:2 Eb5:2 F5:2 Ab5:2 G5:4 C5:4',
      'F5:3 Ab5:1 G5:2 F5:2 Bb5:3 Ab5:1 G5:2 F5:2',
      'Eb5:2 F5:2 G5:2 Bb5:2 C6:4 E5:4',
      'F5:2 Ab5:2 C6:2 F6:2 Eb6:2 Db6:2 C6:2 Bb5:2',
      'Ab5:4 G5:4 F5:6 -:2',
    ],
    512
  ),
  harmony: parseTrack(
    [
      'C5:8 Db5:8', 'C5:4 Eb5:4 G5:4 E5:4',
      // A
      'C5:8 Bb4:8', 'Ab4:8 G4:8', 'C5:8 Db5:8', 'Bb4:8 E5:8',
      'C5:8 Bb4:8', 'Ab4:8 G4:8', 'F5:8 E5:8', 'C5:8 Ab5:8',
      // B
      'Eb5:8 C5:8', 'Ab4:8 E5:8', 'Eb5:8 Bb4:8', 'C5:8 G4:8',
      'F5:8 Bb4:8', 'Bb4:8 C5:8', 'Db5:8 G4:8', 'E5:8 G4:8',
      // C
      'C5:8 Bb4:8', 'Ab4:8 G4:8', 'C5:8 F5:8', 'E5:8 G5:8',
      'F5:8 Bb4:8', 'G4:8 C5:8', 'C5:8 Db5:8', 'E5:8 G4:8',
      // D
      'C5:8 Bb4:8', 'Ab4:8 G4:8', 'C5:8 Db5:8', 'Bb4:8 G5:8',
      'C5:8 Ab5:8', 'F5:4 E5:4 C5:6 -:2',
    ],
    512
  ),
  arp: parseTrack(
    [
      repeatPattern('F4:1 C5:1 Gb4:1 C5:1', 4),
      repeatPattern('F4:1 Ab4:1 C5:1 F5:1', 2) + ' ' + repeatPattern('G4:1 Bb4:1 Db5:1 E5:1', 2),
      ...Array.from({ length: 8 }, (_, i) =>
        i % 2 === 0
          ? repeatPattern('F4:1 C5:1 Ab4:1 C5:1', 2) + ' ' + repeatPattern('Eb4:1 Bb4:1 G4:1 Bb4:1', 2)
          : repeatPattern('Db4:1 Ab4:1 F4:1 Ab4:1', 2) + ' ' + repeatPattern('C4:1 G4:1 E4:1 G4:1', 2)
      ),
      ...Array.from({ length: 8 }, (_, i) =>
        i % 2 === 0
          ? repeatPattern('Ab4:1 Eb5:1 C5:1 Eb5:1', 2) + ' ' + repeatPattern('Eb4:1 Bb4:1 G4:1 Bb4:1', 2)
          : repeatPattern('Db4:1 Ab4:1 F4:1 Ab4:1', 2) + ' ' + repeatPattern('C4:1 G4:1 E4:1 G4:1', 2)
      ),
      ...Array.from({ length: 8 }, (_, i) =>
        i % 2 === 0
          ? repeatPattern('F4:1 Ab4:1 C5:1 F5:1', 4)
          : repeatPattern('Db4:1 F4:1 Ab4:1 Db5:1', 2) + ' ' + repeatPattern('C4:1 E4:1 G4:1 C5:1', 2)
      ),
      ...Array.from({ length: 6 }, (_, i) =>
        i === 5
          ? repeatPattern('F4:1 Ab4:1 C5:1 F5:1', 2) + ' C5:2 Ab4:2 F4:4'
          : i % 2 === 0
            ? repeatPattern('F4:1 C5:1 Ab4:1 C5:1', 2) + ' ' + repeatPattern('Eb4:1 Bb4:1 G4:1 Bb4:1', 2)
            : repeatPattern('Db4:1 Ab4:1 F4:1 Ab4:1', 2) + ' ' + repeatPattern('C4:1 G4:1 E4:1 G4:1', 2)
      ),
    ],
    512
  ),
  bass: parseTrack(
    [
      repeatPattern('F2:1 F2:1 F3:1 F2:1', 4),
      'F2:2 G2:2 Ab2:2 A2:2 Bb2:2 B2:2 C3:4',
      // A (8)
      repeatPattern('F2:1 F2:1 F3:1 F2:1', 2) + ' ' + repeatPattern('Eb2:1 Eb2:1 Eb3:1 Eb2:1', 2),
      repeatPattern('Db2:1 Db2:1 Db3:1 Db2:1', 2) + ' ' + repeatPattern('C2:1 C2:1 C3:1 C2:1', 2),
      repeatPattern('F2:1 F3:1', 4) + ' ' + repeatPattern('Bb1:1 Bb2:1', 4),
      repeatPattern('Eb2:1 Eb3:1', 4) + ' ' + repeatPattern('C2:1 C3:1', 4),
      repeatPattern('F2:1 F2:1 F3:1 F2:1', 2) + ' ' + repeatPattern('Eb2:1 Eb2:1 Eb3:1 Eb2:1', 2),
      repeatPattern('Db2:1 Db3:1', 4) + ' ' + repeatPattern('Eb2:1 Eb3:1', 4),
      repeatPattern('Ab1:1 Ab2:1', 4) + ' ' + repeatPattern('C2:1 C3:1', 4),
      repeatPattern('F2:1 F3:1', 4) + ' ' + 'C2:2 E2:2 G2:2 C3:2',
      // B (8)
      repeatPattern('Ab1:1 Ab2:1', 4) + ' ' + repeatPattern('Eb2:1 Eb3:1', 4),
      repeatPattern('Db2:1 Db3:1', 4) + ' ' + repeatPattern('C2:1 C3:1', 4),
      repeatPattern('Ab1:1 Ab2:1', 4) + ' ' + repeatPattern('Eb2:1 Eb3:1', 4),
      repeatPattern('F2:1 F3:1', 4) + ' ' + repeatPattern('C2:1 C3:1', 4),
      repeatPattern('Db2:1 Db3:1', 4) + ' ' + repeatPattern('Bb1:1 Bb2:1', 4),
      repeatPattern('Eb2:1 Eb3:1', 4) + ' ' + repeatPattern('F2:1 F3:1', 4),
      repeatPattern('Bb1:1 Bb2:1', 4) + ' ' + repeatPattern('Eb2:1 Eb3:1', 4),
      repeatPattern('C2:1 C3:1', 4) + ' ' + 'C2:2 E2:2 G2:2 C3:2',
      // C (8)
      'F2:8 Eb2:8', 'Db2:8 C2:8',
      repeatPattern('F2:1 F3:1', 4) + ' ' + repeatPattern('Bb1:1 Bb2:1', 4),
      repeatPattern('C2:1 C3:1', 8),
      repeatPattern('Db2:1 Db3:1', 4) + ' ' + repeatPattern('Bb1:1 Bb2:1', 4),
      repeatPattern('C2:1 C3:1', 8),
      repeatPattern('F2:1 F2:1 F3:1 F2:1', 2) + ' ' + repeatPattern('Gb2:1 Gb2:1 Gb3:1 Gb2:1', 2),
      'C2:4 Db2:4 Eb2:4 E2:4',
      // D (6)
      repeatPattern('F2:1 F2:1 F3:1 F2:1', 2) + ' ' + repeatPattern('Eb2:1 Eb2:1 Eb3:1 Eb2:1', 2),
      repeatPattern('Db2:1 Db2:1 Db3:1 Db2:1', 2) + ' ' + repeatPattern('C2:1 C2:1 C3:1 C2:1', 2),
      repeatPattern('F2:1 F3:1', 4) + ' ' + repeatPattern('Bb1:1 Bb2:1', 4),
      repeatPattern('Eb2:1 Eb3:1', 4) + ' ' + repeatPattern('C2:1 C3:1', 4),
      repeatPattern('F2:1 F3:1', 4) + ' ' + repeatPattern('Db2:1 Db3:1', 4),
      'C2:4 G1:4 F2:6 -:2',
    ],
    512
  ),
  drums: parseDrums(
    [
      UNOVA_LEG_DRUM_INTRO,
      UNOVA_LEG_DRUM_CRASH,
      ...Array.from({ length: 30 }, (_, i) => (i % 4 === 0 || i === 29 ? UNOVA_LEG_DRUM_CRASH : UNOVA_LEG_DRUM_BAR)),
    ],
    512
  ),
};

// ---------------------------------------------------------------------------
// 4. N (결전! N : 리마스터 | Decisive Battle! N — youtu.be/PTwOhWkTnf8)
//    184 BPM, 512 steps (32 bars = 41.7s), D minor / Masuda Prime Intervals
// ---------------------------------------------------------------------------
const N_DRUM_BAR = 'K H S H K K S H K H S K K S S O';
const N_DRUM_CRASH = 'C H S H K H S H K K S H K H S O';
const N_DRUM_INTRO = 'C . H . K . H . K S K S K S S O';

const N_THEME: StageBgmTheme = {
  id: 'N',
  title: 'N (결전! N : 리마스터)',
  bpm: 184,
  totalSteps: 512,
  loopStartStep: 32,
  leadInst: 'synth_lead',
  leadGain: 0.25,
  harmonyInst: 'organ',
  harmonyGain: 0.165,
  arpInst: 'bell',
  arpGain: 0.145,
  bassInst: 'bass_slap',
  bassGain: 0.27,
  drumGain: 0.185,
  lead: parseTrack(
    [
      // Intro Bars 1-2: Decisive Battle! N iconic Masuda prime-interval bell cascade & snare roll
      'D5:2 F5:2 G5:2 A5:2 C6:2 Eb6:2 F#6:2 D6:2',
      'Bb5:2 A5:2 G5:2 F5:2 E5:4 A5:4',
      // Part A (Bars 3-10): Authentic Decisive Battle! N Urgent Rising/Chanting Lead
      'D5:2 F5:2 G5:2 A5:2 C6:2 Bb5:2 A5:2 G5:2',
      'F5:2 E5:2 D5:2 F5:2 E5:4 A4:4',
      'D5:2 F5:2 G5:2 A5:2 D6:2 C6:2 Bb5:2 A5:2',
      'G5:2 F5:2 E5:2 C#5:2 D5:4 A4:4',
      'D6:2 A5:2 F5:2 G5:2 A5:4 F5:4',
      'D6:2 A5:2 F5:2 E5:2 F5:4 G5:4',
      'F5:2 E5:2 D5:2 C#5:2 D5:2 E5:2 F5:2 G5:2',
      'A5:4 E5:4 A5:4 C#6:4',
      // Part B (Bars 11-18): N's Castle Pipe Organ & Majestic Choir Refrain (Dm - Bb - C - Am)
      'Bb5:4 A5:2 G5:2 F5:4 D5:4',
      'C6:4 Bb5:2 A5:2 G5:4 E5:4',
      'Bb5:2 C6:2 D6:4 C6:2 Bb5:2 A5:4',
      'G5:2 A5:2 Bb5:2 G5:2 A5:4 E5:4',
      'D6:4 C6:2 Bb5:2 A5:4 F5:4',
      'G5:4 F5:2 E5:2 D5:4 A4:4',
      'Bb4:2 D5:2 F5:2 Bb5:2 A5:2 G5:2 F5:2 E5:2',
      'F5:4 E5:4 D5:4 A4:4',
      // Part C (Bars 19-26): Harpsichord/Bell Rubik's Counterpoint Solo
      'D5:2 A5:2 F5:2 D5:2 Bb4:2 F5:2 D5:2 Bb4:2',
      'C5:2 G5:2 E5:2 C5:2 A4:2 E5:2 C#5:2 A4:2',
      'D5:2 F5:2 A5:2 D6:2 C6:2 Bb5:2 A5:2 G5:2',
      'F5:2 E5:2 D5:2 C5:2 Bb4:4 A4:4',
      'G5:2 Bb5:2 D6:2 Bb5:2 A5:2 C6:2 F6:2 C6:2',
      'E6:2 C6:2 G5:2 E5:2 A5:4 C#6:4',
      'D6:3 C6:1 Bb5:2 A5:2 G5:2 F5:2 E5:2 D5:2',
      'A5:6 E5:2 A5:4 C#6:4',
      // Part D (Bars 27-32): Decisive Crown Climax Reprise
      'D5:2 F5:2 G5:2 A5:2 C6:2 Bb5:2 A5:2 G5:2',
      'D6:2 A5:2 F5:2 E5:2 F5:4 G5:4',
      'A5:2 Bb5:2 C6:2 D6:2 C6:2 Bb5:2 A5:2 G5:2',
      'F5:2 E5:2 D5:2 C#5:2 E5:4 A5:4',
      'D6:2 A5:2 F5:2 D5:2 Bb5:2 G5:2 E5:2 C#5:2',
      'D5:4 A5:4 D6:6 -:2',
    ],
    512
  ),
  harmony: parseTrack(
    [
      'A4:8 C5:8', 'G4:8 C#5:8',
      'F4:4 D5:4 E5:4 C5:4', 'D5:4 A4:4 C#5:4 E4:4', 'F4:4 D5:4 Bb4:4 F4:4', 'E5:4 C#5:4 A4:4 E4:4',
      'F5:4 D5:4 F4:4 D5:4', 'F5:4 D5:4 C5:4 E5:4', 'D5:4 A4:4 Bb4:4 G4:4', 'E5:4 C#5:4 E5:4 A4:4',
      'F5:4 D5:4 Bb4:4 F4:4', 'G5:4 E5:4 C5:4 G4:4', 'G5:4 Bb5:4 G5:4 E5:4', 'E5:4 Bb4:4 C#5:4 A4:4',
      'F5:4 G5:4 F5:4 D5:4', 'D5:4 C5:4 A4:4 F4:4', 'D5:4 F5:4 C5:4 G4:4', 'D5:4 A4:4 F4:4 E4:4',
      'F4:8 D4:8', 'E4:8 C#4:8', 'A4:8 F5:8', 'D5:8 C#5:8',
      'D5:8 F5:8', 'G5:8 C#5:8', 'F5:8 D5:8', 'E5:8 A4:8',
      'F4:4 D5:4 E5:4 C5:4', 'F5:4 D5:4 C5:4 Bb4:4', 'F5:4 G5:4 F5:4 E5:4', 'D5:4 A4:4 C#5:4 A4:4',
      'F5:4 D5:4 G4:4 A4:4', 'A4:4 F5:4 A5:6 -:2',
    ],
    512
  ),
  arp: parseTrack(
    [
      repeatPattern('D5:2 A5:2 F5:2 D5:2', 2),
      repeatPattern('A4:2 E5:2 C#5:2 A4:2', 2),
      ...Array.from({ length: 8 }, (_, idx) =>
        idx % 2 === 0
          ? repeatPattern('D5:1 A5:1 F5:1 D5:1', 2) + ' ' + repeatPattern('C5:1 G5:1 E5:1 C5:1', 2)
          : repeatPattern('Bb4:1 F5:1 D5:1 Bb4:1', 2) + ' ' + repeatPattern('A4:1 E5:1 C#5:1 A4:1', 2)
      ),
      ...Array.from({ length: 8 }, (_, idx) =>
        idx % 2 === 0
          ? repeatPattern('Bb4:1 D5:1 F5:1 Bb5:1', 4)
          : repeatPattern('C5:1 E5:1 G5:1 C6:1', 2) + ' ' + repeatPattern('A4:1 C#5:1 E5:1 A5:1', 2)
      ),
      ...Array.from({ length: 8 }, (_, idx) =>
        idx % 2 === 0
          ? repeatPattern('D5:1 A5:1 F5:1 D5:1', 2) + ' ' + repeatPattern('Bb4:1 F5:1 D5:1 Bb4:1', 2)
          : repeatPattern('C5:1 G5:1 E5:1 C5:1', 2) + ' ' + repeatPattern('A4:1 E5:1 C#5:1 A4:1', 2)
      ),
      ...Array.from({ length: 6 }, (_, idx) =>
        idx === 5
          ? repeatPattern('D5:1 A5:1 F5:1 D5:1', 2) + ' A4:2 F4:2 D4:4'
          : idx % 2 === 0
            ? repeatPattern('D5:1 F5:1 A5:1 D6:1', 2) + ' ' + repeatPattern('C5:1 E5:1 G5:1 C6:1', 2)
            : repeatPattern('Bb4:1 D5:1 F5:1 Bb5:1', 2) + ' ' + repeatPattern('A4:1 C#5:1 E5:1 A5:1', 2)
      ),
    ],
    512
  ),
  bass: parseTrack(
    [
      'D2:8 C2:8', 'Bb1:8 A1:4 C#2:4',
      // A
      repeatPattern('D2:1 D2:1 D3:1 D2:1', 2) + ' ' + repeatPattern('C2:1 C2:1 C3:1 C2:1', 2),
      repeatPattern('Bb1:1 Bb1:1 Bb2:1 Bb1:1', 2) + ' ' + repeatPattern('A1:1 A1:1 A2:1 A1:1', 2),
      repeatPattern('D2:1 D2:1 D3:1 D2:1', 2) + ' ' + repeatPattern('Bb1:1 Bb1:1 Bb2:1 Bb1:1', 2),
      repeatPattern('A1:1 A1:1 A2:1 A1:1', 2) + ' ' + repeatPattern('D2:1 D2:1 D3:1 D2:1', 2),
      repeatPattern('D2:1 D3:1', 4) + ' ' + repeatPattern('Bb1:1 Bb2:1', 4),
      repeatPattern('D2:1 D3:1', 4) + ' ' + repeatPattern('C2:1 C3:1', 4),
      repeatPattern('Bb1:1 Bb2:1', 4) + ' ' + repeatPattern('G1:1 G2:1', 4),
      repeatPattern('A1:1 A2:1', 4) + ' ' + 'A1:2 C#2:2 E2:2 A2:2',
      // B
      repeatPattern('Bb1:1 Bb2:1', 8), repeatPattern('C2:1 C3:1', 8),
      repeatPattern('G1:1 G2:1', 4) + ' ' + repeatPattern('C2:1 C3:1', 4),
      repeatPattern('G1:1 G2:1', 4) + ' ' + repeatPattern('A1:1 A2:1', 4),
      repeatPattern('D2:1 D3:1', 4) + ' ' + repeatPattern('Bb1:1 Bb2:1', 4),
      repeatPattern('G1:1 G2:1', 4) + ' ' + repeatPattern('D2:1 D3:1', 4),
      repeatPattern('Bb1:1 Bb2:1', 4) + ' ' + repeatPattern('C2:1 C3:1', 4),
      'D2:4 A1:4 D2:4 A1:4',
      // C
      'D2:8 Bb1:8', 'C2:8 A1:8', 'D2:8 C2:8', 'Bb1:8 A1:8',
      repeatPattern('G1:1 G2:1', 4) + ' ' + repeatPattern('F1:1 F2:1', 4),
      repeatPattern('C2:1 C3:1', 4) + ' ' + repeatPattern('A1:1 A2:1', 4),
      repeatPattern('D2:1 D3:1', 4) + ' ' + repeatPattern('G1:1 G2:1', 4),
      'A1:4 E2:4 A1:4 C#2:4',
      // D
      repeatPattern('D2:1 D2:1 D3:1 D2:1', 2) + ' ' + repeatPattern('C2:1 C2:1 C3:1 C2:1', 2),
      repeatPattern('D2:1 D3:1', 4) + ' ' + repeatPattern('Bb1:1 Bb2:1', 4),
      repeatPattern('F2:1 F3:1', 4) + ' ' + repeatPattern('C2:1 C3:1', 4),
      repeatPattern('A1:1 A2:1', 8),
      repeatPattern('D2:1 D3:1', 4) + ' ' + repeatPattern('A1:1 A2:1', 4),
      'D2:4 A1:4 D2:6 -:2',
    ],
    512
  ),
  drums: parseDrums(
    [
      N_DRUM_INTRO,
      N_DRUM_CRASH,
      ...Array.from({ length: 30 }, (_, i) => (i % 4 === 0 || i === 29 ? N_DRUM_CRASH : N_DRUM_BAR)),
    ],
    512
  ),
};

// ---------------------------------------------------------------------------
// 4B. N_ZEKROM (흔들리지 않는 마음 : 리마스터 | An Unwavering Heart — youtu.be/zGvcSWwKp2M)
//     74 BPM, 384 steps (24 bars = 77.8s), F# minor / A major Verbatim Piano Ballad
// ---------------------------------------------------------------------------
const UNWAVERING_SILENT = '. . . . . . . . . . . . . . . .';
const UNWAVERING_PULSE = 'K . . . . . . . H . . . . . . .';
const UNWAVERING_CHORUS = 'K . . . H . . . K . . . S . . .';

const N_ZEKROM_THEME: StageBgmTheme = {
  id: 'N_ZEKROM',
  title: 'N · 제크로무 (흔들리지 않는 마음 : 리마스터)',
  bpm: 74,
  totalSteps: 384,
  loopStartStep: 16,
  leadInst: 'piano',
  leadGain: 0.27,
  harmonyInst: 'pad_strings',
  harmonyGain: 0.16,
  arpInst: 'celesta',
  arpGain: 0.12,
  bassInst: 'soft_bass',
  bassGain: 0.21,
  drumGain: 0.04,
  lead: parseTrack(
    [
      // Bar 1: Tender solo piano pickup into the iconic F#m theme
      'F#4:4 C#5:4 A4:4 E5:4',
      // Part A (Bars 2-9): Exact verbatim An Unwavering Heart opening melody (F#m / A)
      'C#5:6 B4:2 A4:4 F#4:4',
      'A4:4 C#5:4 E5:4 D5:2 C#5:2',
      'B4:6 C#5:2 D5:4 C#5:2 B4:2',
      'A4:4 G#4:4 F#4:8',
      'C#5:6 E5:2 F#5:4 E5:2 D5:2',
      'C#5:4 B4:4 A4:4 C#5:4',
      'B4:6 A4:2 G#4:4 B4:4',
      'A4:8 -:4 E5:4',
      // Part B (Bars 10-17): Soaring Strings & High-Register Piano Chorus
      'A5:6 G#5:2 F#5:4 E5:4',
      'D5:4 E5:4 C#5:8',
      'B4:6 C#5:2 D5:4 F#5:4',
      'E5:8 -:4 E5:4',
      'A5:6 G#5:2 F#5:4 A5:4',
      'G#5:4 F#5:4 E5:4 C#5:4',
      'D5:4 E5:2 F#5:2 E5:4 D5:4',
      'C#5:6 B4:2 A4:8',
      // Part C (Bars 18-24): Tender High-Register Reprise & Peace
      'C#5:6 B4:2 A4:4 F#4:4',
      'A4:4 C#5:4 E5:4 D5:2 C#5:2',
      'B4:6 C#5:2 D5:4 C#5:2 B4:2',
      'A4:4 G#4:4 F#4:8',
      'F#5:4 E5:4 D5:4 C#5:4',
      'B4:4 A4:4 G#4:4 E5:4',
      'F#4:12 -:4',
    ],
    384
  ),
  harmony: parseTrack(
    [
      'A4:16',
      'A4:8 F#4:8', 'A4:8 E4:8', 'F#4:8 G#4:8', 'C#5:8 A4:8',
      'A4:8 D5:8', 'E5:8 C#5:8', 'D5:8 B4:8', 'C#5:16',
      'C#5:8 A4:8', 'F#4:8 E4:8', 'D4:8 F#4:8', 'G#4:16',
      'C#5:8 A4:8', 'B4:8 C#5:8', 'F#4:8 G#4:8', 'A4:16',
      'A4:8 F#4:8', 'A4:8 E4:8', 'F#4:8 G#4:8', 'C#5:8 A4:8',
      'D5:8 B4:8', 'D4:8 G#4:8', 'A4:12 -:4',
    ],
    384
  ),
  arp: parseTrack(
    [
      'F#4:4 C#5:4 A4:4 E5:4',
      ...Array.from({ length: 22 }, (_, i) =>
        i % 4 === 0
          ? 'D4:2 A4:2 D5:2 F#5:2 E4:2 B4:2 E5:2 G#5:2'
          : i % 4 === 1
            ? 'F#4:2 C#5:2 F#5:2 A5:2 C#4:2 G#4:2 C#5:2 E5:2'
            : i % 4 === 2
              ? 'D4:2 A4:2 D5:2 F#5:2 B3:2 F#4:2 B4:2 D5:2'
              : 'E4:2 B4:2 E5:2 G#5:2 A4:2 E5:2 C#5:2 A4:2'
      ),
      'F#4:2 C#5:2 F#5:2 A5:2 C#6:4 -:4',
    ],
    384
  ),
  bass: parseTrack(
    [
      'F#2:16',
      'D2:8 E2:8', 'F#2:8 C#2:8', 'B1:8 E2:8', 'C#2:8 F#2:8',
      'A1:8 D2:8', 'E2:8 F#2:8', 'B1:8 E2:8', 'A1:16',
      'F#2:8 D2:8', 'B1:8 A1:8', 'B1:8 D2:8', 'E2:16',
      'F#2:8 D2:8', 'E2:8 C#2:8', 'D2:8 E2:8', 'A1:16',
      'D2:8 E2:8', 'F#2:8 C#2:8', 'B1:8 E2:8', 'C#2:8 F#2:8',
      'D2:8 B1:8', 'D2:8 E2:8', 'F#2:12 -:4',
    ],
    384
  ),
  drums: parseDrums(
    [
      UNWAVERING_SILENT,
      UNWAVERING_PULSE, UNWAVERING_PULSE, UNWAVERING_PULSE, UNWAVERING_PULSE,
      UNWAVERING_PULSE, UNWAVERING_PULSE, UNWAVERING_PULSE, UNWAVERING_SILENT,
      ...Array.from({ length: 8 }, () => UNWAVERING_CHORUS),
      UNWAVERING_PULSE, UNWAVERING_PULSE, UNWAVERING_PULSE, UNWAVERING_PULSE,
      UNWAVERING_PULSE, UNWAVERING_PULSE, UNWAVERING_SILENT,
    ],
    384
  ),
};

// ---------------------------------------------------------------------------
// 5. GIOVANNI (Team Rocket / Rainbow Rocket Boss) - 148 BPM, 256 steps, C minor
// ---------------------------------------------------------------------------
const GIOVANNI_DRUM_BAR = 'K H S H K K S H K H S H K K S O';
const GIOVANNI_DRUM_CRASH = 'C H H S K K S H C H H S K S S O';

const GIOVANNI_THEME: StageBgmTheme = {
  id: 'GIOVANNI',
  title: '비주기 (로켓단 보스 결전)',
  bpm: 148,
  totalSteps: 256,
  loopStartStep: 0,
  leadInst: 'saw_brass',
  leadGain: 0.24,
  harmonyInst: 'organ',
  harmonyGain: 0.15,
  arpInst: 'square',
  arpGain: 0.08,
  bassInst: 'bass_slap',
  bassGain: 0.27,
  drumGain: 0.18,
  lead: parseTrack(
    [
      // Part A: Bars 1-4 (Rainbow Rocket Brass Fanfare & Sinister March)
      'C4:3 Eb4:1 Gb4:4 G4:4 B3:4',
      'C4:2 D4:2 Eb4:2 F#4:2 G4:4 Ab4:4',
      'C5:3 B4:1 C5:2 Eb5:2 D5:2 C5:2 B4:2 G4:2',
      'Ab4:2 G4:2 F4:2 Eb4:2 D4:4 G4:4',
      // Part B: Bars 5-8 (Chromatic Escalation)
      'C5:2 Eb5:2 G5:2 F#5:2 G5:2 Ab5:2 G5:2 Eb5:2',
      'F5:2 Eb5:2 D5:2 C5:2 B4:4 G4:4',
      'Ab4:2 C5:2 Eb5:2 G5:2 F#5:2 G5:2 B5:2 G5:2',
      'C6:4 G5:2 Eb5:2 C5:4 B4:4',
      // Part C: Bars 9-12 (Team Rocket Underground HQ Homage)
      'F4:4 Ab4:2 C5:2 B4:4 G4:4',
      'Eb4:4 G4:2 Bb4:2 A4:4 F4:4',
      'Ab4:2 G4:2 F4:2 Eb4:2 D4:2 F4:2 Ab4:2 C5:2',
      'B4:4 G4:4 D5:4 G4:4',
      // Part D: Bars 13-16 (Commanding Boss Authority)
      'C5:3 B4:1 C5:2 G5:2 F#5:2 G5:2 Eb5:2 C5:2',
      'Ab4:2 C5:2 F5:2 Eb5:2 D5:4 G5:4',
      'C5:2 D5:2 Eb5:2 F#5:2 G5:2 Ab5:2 B5:2 G5:2',
      'C6:4 G5:4 C5:4 G4:4',
    ],
    256
  ),
  harmony: parseTrack(
    [
      'G3:4 C4:4 D4:4 G3:4',
      'G3:4 C4:4 B3:4 C4:4',
      'Eb4:4 G4:4 F4:4 D4:4',
      'C4:4 Ab3:4 G3:4 B3:4',
      'Eb4:4 C5:4 B4:4 G4:4',
      'Ab4:4 F4:4 G4:4 D4:4',
      'C4:4 G4:4 D5:4 B4:4',
      'Eb5:4 C5:4 G4:4 D4:4',
      // Part C harmony
      'C4:4 F4:4 D4:4 B3:4',
      'Bb3:4 Eb4:4 C4:4 A3:4',
      'F4:4 C4:4 Ab3:4 F4:4',
      'G4:4 D4:4 G4:4 B3:4',
      // Part D harmony
      'Eb4:4 C5:4 B4:4 G4:4',
      'F4:4 Ab4:4 G4:4 B4:4',
      'Eb4:4 C5:4 B4:4 D5:4',
      'Eb5:4 C5:4 G4:4 D4:4',
    ],
    256
  ),
  arp: parseTrack(
    [
      repeatPattern('C4:2 Eb4:2 G4:2 F#4:2', 2),
      repeatPattern('C4:2 Eb4:2 G4:2 Ab4:2', 2),
      repeatPattern('C4:1 Eb4:1 G4:1 Eb4:1', 4),
      repeatPattern('Ab3:1 C4:1 Eb4:1 C4:1', 2) + ' ' + repeatPattern('G3:1 B3:1 D4:1 B3:1', 2),
      repeatPattern('C4:1 Eb4:1 G4:1 C5:1', 4),
      repeatPattern('F3:1 Ab3:1 C4:1 F4:1', 2) + ' ' + repeatPattern('G3:1 B3:1 D4:1 G4:1', 2),
      repeatPattern('Ab3:1 C4:1 Eb4:1 Ab4:1', 2) + ' ' + repeatPattern('G3:1 B3:1 D4:1 G4:1', 2),
      repeatPattern('C4:1 Eb4:1 G4:1 C5:1', 2) + ' ' + repeatPattern('G3:1 B3:1 D4:1 B3:1', 2),
      // Part C arp
      repeatPattern('F3:1 Ab3:1 C4:1 F4:1', 2) + ' ' + repeatPattern('G3:1 B3:1 D4:1 G4:1', 2),
      repeatPattern('Eb3:1 G3:1 Bb3:1 Eb4:1', 2) + ' ' + repeatPattern('F3:1 A3:1 C4:1 F4:1', 2),
      repeatPattern('Ab3:1 C4:1 Eb4:1 Ab4:1', 2) + ' ' + repeatPattern('F3:1 Ab3:1 C4:1 F4:1', 2),
      repeatPattern('G3:1 B3:1 D4:1 G4:1', 4),
      // Part D arp
      repeatPattern('C4:1 Eb4:1 G4:1 C5:1', 4),
      repeatPattern('F3:1 Ab3:1 C4:1 F4:1', 2) + ' ' + repeatPattern('G3:1 B3:1 D4:1 G4:1', 2),
      repeatPattern('C4:1 Eb4:1 G4:1 C5:1', 2) + ' ' + repeatPattern('G3:1 B3:1 D4:1 G4:1', 2),
      repeatPattern('C4:1 Eb4:1 G4:1 C5:1', 2) + ' ' + repeatPattern('G3:1 B3:1 D4:1 B3:1', 2),
    ],
    256
  ),
  bass: parseTrack(
    [
      'C2:4 C2:4 G1:4 G1:4',
      'C2:4 C2:4 G1:4 Ab1:4',
      repeatPattern('C2:2 C3:1 G2:1', 4),
      repeatPattern('Ab1:2 Ab2:1 Eb2:1', 2) + ' ' + repeatPattern('G1:2 G2:1 D2:1', 2),
      repeatPattern('C2:1 C2:1 C3:1 C2:1', 4),
      repeatPattern('F1:1 F1:1 F2:1 F1:1', 2) + ' ' + repeatPattern('G1:1 G1:1 G2:1 G1:1', 2),
      repeatPattern('Ab1:1 Ab1:1 Ab2:1 Ab1:1', 2) + ' ' + repeatPattern('G1:1 G1:1 G2:1 G1:1', 2),
      'C2:2 C3:2 G2:2 Eb2:2 C2:4 G1:4',
      // Part C bass
      repeatPattern('F1:2 F2:1 C2:1', 2) + ' ' + repeatPattern('G1:2 G2:1 D2:1', 2),
      repeatPattern('Eb1:2 Eb2:1 Bb1:1', 2) + ' ' + repeatPattern('F1:2 F2:1 C2:1', 2),
      repeatPattern('Ab1:1 Ab2:1', 4) + ' ' + repeatPattern('F1:1 F2:1', 4),
      repeatPattern('G1:1 G2:1', 6) + ' ' + 'G1:2 B1:2',
      // Part D bass
      repeatPattern('C2:1 C2:1 C3:1 C2:1', 4),
      repeatPattern('F1:1 F1:1 F2:1 F1:1', 2) + ' ' + repeatPattern('G1:1 G1:1 G2:1 G1:1', 2),
      repeatPattern('C2:1 C2:1 C3:1 C2:1', 2) + ' ' + repeatPattern('G1:1 G1:1 G2:1 G1:1', 2),
      'C2:2 C3:2 G2:2 Eb2:2 C2:4 G1:4',
    ],
    256
  ),
  drums: parseDrums(
    [
      GIOVANNI_DRUM_CRASH,
      GIOVANNI_DRUM_BAR,
      GIOVANNI_DRUM_BAR,
      GIOVANNI_DRUM_BAR,
      GIOVANNI_DRUM_CRASH,
      GIOVANNI_DRUM_BAR,
      GIOVANNI_DRUM_BAR,
      GIOVANNI_DRUM_BAR,
      GIOVANNI_DRUM_CRASH,
      GIOVANNI_DRUM_BAR,
      GIOVANNI_DRUM_BAR,
      GIOVANNI_DRUM_BAR,
      GIOVANNI_DRUM_CRASH,
      GIOVANNI_DRUM_BAR,
      GIOVANNI_DRUM_BAR,
      GIOVANNI_DRUM_CRASH,
    ],
    256
  ),
};

// ---------------------------------------------------------------------------
// 6. GIOVANNI_MMY (Mega Mewtwo Y Awakening Climax) - 178 BPM, 256 steps, C# minor
// ---------------------------------------------------------------------------
const MMY_DRUM_BAR = 'K K S H K K S H K K S K K S S O';
const MMY_DRUM_CRASH = 'C K S H K K S H C K S H K S S O';

const GIOVANNI_MMY_THEME: StageBgmTheme = {
  id: 'GIOVANNI_MMY',
  title: '비주기 · 메가뮤츠 Y 각성 결전',
  bpm: 178,
  totalSteps: 256,
  loopStartStep: 0,
  leadInst: 'saw_brass',
  leadGain: 0.24,
  harmonyInst: 'bell',
  harmonyGain: 0.17,
  arpInst: 'pulse',
  arpGain: 0.11,
  bassInst: 'bass_slap',
  bassGain: 0.27,
  drumGain: 0.18,
  lead: parseTrack(
    [
      // Part A: Bars 1-4 (Psychic Revival Shockwave)
      'C#5:2 G#5:2 E5:2 C#5:2 B4:2 F#5:2 D#5:2 B4:2',
      'A4:2 E5:2 C#5:2 A4:2 G#4:4 B#4:4',
      'C#5:2 D#5:2 E5:2 G#5:2 F#5:2 E5:2 D#5:2 C#5:2',
      'A5:4 G#5:2 F#5:2 G#5:4 B#5:4',
      // Part B: Bars 5-8 (Psystrike Assault)
      'C#6:3 B5:1 A5:2 G#5:2 F#5:2 E5:2 D#5:2 C#5:2',
      'B5:3 A5:1 G#5:2 F#5:2 E5:4 D#5:4',
      'A5:2 B5:2 C#6:2 E6:2 D#6:2 C#6:2 B5:2 A5:2',
      'G#5:4 F#5:2 E5:2 D#5:4 G#5:4',
      // Part C: Bars 9-12 (Cosmic Esper Overdrive)
      'E5:4 G#5:2 B5:2 A5:4 F#5:4',
      'D#5:4 F#5:2 A5:2 G#5:4 E5:4',
      'A5:2 G#5:2 F#5:2 E5:2 B5:2 A5:2 G#5:2 F#5:2',
      'C#6:4 B5:2 A5:2 G#5:4 B#5:4',
      // Part D: Bars 13-16 (Final Dimension Break)
      'C#6:2 G#5:2 E5:2 C#5:2 D#5:2 F#5:2 A5:2 C#6:2',
      'B5:2 G#5:2 E5:2 B4:2 G#5:4 D#5:4',
      'A5:2 B5:2 C#6:2 D#6:2 E6:2 D#6:2 C#6:2 B5:2',
      'C#6:4 G#5:4 C#5:4 G#4:4',
    ],
    256
  ),
  harmony: parseTrack(
    [
      'E5:4 C#5:4 D#5:4 B4:4',
      'C#5:4 A4:4 B#4:4 G#4:4',
      'G#4:4 C#5:4 A4:4 F#4:4',
      'C#5:4 E5:4 D#5:4 G#5:4',
      'E5:4 C#6:4 A5:4 F#5:4',
      'D#5:4 B5:4 G#5:4 F#5:4',
      'C#5:4 E5:4 F#5:4 D#5:4',
      'B4:4 G#5:4 G#4:4 B#4:4',
      // Part C harmony
      'B4:4 E5:4 C#5:4 A4:4',
      'F#4:4 B4:4 E5:4 B4:4',
      'C#5:4 A4:4 D#5:4 B4:4',
      'E5:4 G#5:4 D#5:4 G#5:4',
      // Part D harmony
      'G#5:4 E5:4 A5:4 F#5:4',
      'E5:4 B4:4 B#4:4 G#4:4',
      'C#5:4 E5:4 G#5:4 F#5:4',
      'G#5:4 E5:4 G#4:4 D#4:4',
    ],
    256
  ),
  arp: parseTrack(
    [
      repeatPattern('C#5:1 G#5:1 E5:1 C#5:1', 2) + ' ' + repeatPattern('B4:1 F#5:1 D#5:1 B4:1', 2),
      repeatPattern('A4:1 E5:1 C#5:1 A4:1', 2) + ' ' + repeatPattern('G#4:1 D#5:1 B#4:1 G#4:1', 2),
      repeatPattern('C#5:1 E5:1 G#5:1 C#6:1', 2) + ' ' + repeatPattern('F#4:1 A4:1 C#5:1 F#5:1', 2),
      repeatPattern('A4:1 C#5:1 E5:1 A5:1', 2) + ' ' + repeatPattern('G#4:1 B#4:1 D#5:1 G#5:1', 2),
      repeatPattern('C#5:1 E5:1 G#5:1 C#6:1', 2) + ' ' + repeatPattern('A4:1 C#5:1 E5:1 A5:1', 2),
      repeatPattern('B4:1 D#5:1 F#5:1 B5:1', 2) + ' ' + repeatPattern('E4:1 G#4:1 B4:1 E5:1', 2),
      repeatPattern('A4:1 C#5:1 E5:1 A5:1', 2) + ' ' + repeatPattern('B4:1 D#5:1 F#5:1 B5:1', 2),
      repeatPattern('G#4:1 B#4:1 D#5:1 G#5:1', 4),
      // Part C arp
      repeatPattern('E4:1 G#4:1 B4:1 E5:1', 2) + ' ' + repeatPattern('F#4:1 A4:1 C#5:1 F#5:1', 2),
      repeatPattern('B3:1 D#4:1 F#4:1 B4:1', 2) + ' ' + repeatPattern('E4:1 G#4:1 B4:1 E5:1', 2),
      repeatPattern('A4:1 C#5:1 E5:1 A5:1', 2) + ' ' + repeatPattern('B4:1 D#5:1 F#5:1 B5:1', 2),
      repeatPattern('C#5:1 E5:1 G#5:1 C#6:1', 2) + ' ' + repeatPattern('G#4:1 B#4:1 D#5:1 G#5:1', 2),
      // Part D arp
      repeatPattern('C#5:1 G#5:1 E5:1 C#5:1', 2) + ' ' + repeatPattern('A4:1 C#5:1 F#5:1 A5:1', 2),
      repeatPattern('E4:1 G#4:1 B4:1 E5:1', 2) + ' ' + repeatPattern('G#4:1 B#4:1 D#5:1 G#5:1', 2),
      repeatPattern('A4:1 C#5:1 E5:1 A5:1', 2) + ' ' + repeatPattern('B4:1 D#5:1 F#5:1 B5:1', 2),
      repeatPattern('C#5:1 E5:1 G#5:1 C#6:1', 2) + ' ' + repeatPattern('G#4:1 B#4:1 D#5:1 G#5:1', 2),
    ],
    256
  ),
  bass: parseTrack(
    [
      repeatPattern('C#2:1 C#3:1', 4) + ' ' + repeatPattern('B1:1 B2:1', 4),
      repeatPattern('A1:1 A2:1', 4) + ' ' + repeatPattern('G#1:1 G#2:1', 4),
      repeatPattern('C#2:1 C#2:1 C#3:1 C#2:1', 2) + ' ' + repeatPattern('F#1:1 F#1:1 F#2:1 F#1:1', 2),
      repeatPattern('A1:1 A1:1 A2:1 A1:1', 2) + ' ' + repeatPattern('G#1:1 G#1:1 G#2:1 G#1:1', 2),
      repeatPattern('C#2:1 C#3:1', 4) + ' ' + repeatPattern('A1:1 A2:1', 4),
      repeatPattern('B1:1 B2:1', 4) + ' ' + repeatPattern('E2:1 E3:1', 4),
      repeatPattern('A1:1 A2:1', 4) + ' ' + repeatPattern('B1:1 B2:1', 4),
      repeatPattern('G#1:1 G#2:1', 6) + ' ' + 'G#1:2 B#1:2',
      // Part C bass
      repeatPattern('E2:1 E3:1', 4) + ' ' + repeatPattern('F#2:1 F#3:1', 4),
      repeatPattern('B1:1 B2:1', 4) + ' ' + repeatPattern('E2:1 E3:1', 4),
      repeatPattern('A1:1 A2:1', 4) + ' ' + repeatPattern('B1:1 B2:1', 4),
      repeatPattern('C#2:1 C#3:1', 4) + ' ' + repeatPattern('G#1:1 G#2:1', 4),
      // Part D bass
      repeatPattern('C#2:1 C#2:1 C#3:1 C#2:1', 2) + ' ' + repeatPattern('F#1:1 F#1:1 F#2:1 F#1:1', 2),
      repeatPattern('E2:1 E2:1 E3:1 E2:1', 2) + ' ' + repeatPattern('G#1:1 G#1:1 G#2:1 G#1:1', 2),
      repeatPattern('A1:1 A2:1', 4) + ' ' + repeatPattern('B1:1 B2:1', 4),
      repeatPattern('C#2:1 C#3:1', 4) + ' ' + 'G#1:2 B#1:2 D#2:2 G#2:2',
    ],
    256
  ),
  drums: parseDrums(
    [
      MMY_DRUM_CRASH,
      MMY_DRUM_BAR,
      MMY_DRUM_BAR,
      MMY_DRUM_BAR,
      MMY_DRUM_CRASH,
      MMY_DRUM_BAR,
      MMY_DRUM_BAR,
      MMY_DRUM_BAR,
      MMY_DRUM_CRASH,
      MMY_DRUM_BAR,
      MMY_DRUM_BAR,
      MMY_DRUM_BAR,
      MMY_DRUM_CRASH,
      MMY_DRUM_BAR,
      MMY_DRUM_BAR,
      MMY_DRUM_CRASH,
    ],
    256
  ),
};

// ---------------------------------------------------------------------------
// 7. VICTORY (Main-series Trainer/Champion Victory Fanfare & Celebration Loop)
//    158 BPM, 288 steps (2-bar fanfare intro + 16-bar celebratory loop), C major
// ---------------------------------------------------------------------------
const VICTORY_DRUM_BAR = 'K H S H K K S H K H S H K K S O';
const VICTORY_DRUM_CRASH = 'C H S H K K S H K H S H K S S O';

const VICTORY_THEME: StageBgmTheme = {
  id: 'VICTORY',
  title: '승리! (챔피언/트레이너 격파)',
  bpm: 158,
  totalSteps: 288,
  loopStartStep: 32,
  leadInst: 'saw_brass',
  leadGain: 0.22,
  harmonyInst: 'pulse',
  harmonyGain: 0.14,
  arpInst: 'bell',
  arpGain: 0.13,
  bassInst: 'bass_synth',
  bassGain: 0.23,
  drumGain: 0.14,
  lead: parseTrack(
    [
      // Intro Bars 1-2 (Steps 0-31): Iconic celebratory Victory Fanfare!
      'G5:1 A5:1 B5:1 D6:1 C6:4 G5:2 E5:2 C5:2 E5:2',
      'F5:2 G5:2 A5:2 B5:2 C6:6 G5:2',
      // Loop Part A: Bars 3-6 (Bright Triumphant Main March)
      'E5:4 G5:2 C6:2 B5:2 A5:2 G5:2 E5:2',
      'F5:4 A5:2 C6:2 B5:4 G5:4',
      'E5:2 F5:2 G5:2 C6:2 D6:2 C6:2 B5:2 A5:2',
      'G5:4 F5:2 E5:2 D5:4 G5:4',
      // Loop Part B: Bars 7-10 (Uplifting Champion Chorus)
      'C6:4 B5:2 A5:2 G5:4 E5:4',
      'A5:4 G5:2 F5:2 E5:4 C5:4',
      'D5:2 E5:2 F5:2 A5:2 G5:2 A5:2 B5:2 D6:2',
      'C6:4 G5:2 E5:2 C6:4 G5:4',
      // Loop Part C: Bars 11-14 (Hall of Fame Warm Bridge)
      'A5:4 C6:2 B5:2 A5:4 F5:4',
      'G5:4 B5:2 A5:2 G5:4 E5:4',
      'F5:2 G5:2 A5:2 C6:2 B5:2 A5:2 G5:2 F5:2',
      'E5:4 G5:4 D5:4 G5:4',
      // Loop Part D: Bars 15-18 (Grand Celebration Finale)
      'E5:2 G5:2 C6:2 E6:2 D6:2 C6:2 B5:2 A5:2',
      'G5:2 A5:2 B5:2 D6:2 C6:4 A5:4',
      'F5:2 A5:2 C6:2 A5:2 G5:2 B5:2 D6:2 B5:2',
      'C6:6 G5:2 C6:4 G5:4',
    ],
    288
  ),
  harmony: parseTrack(
    [
      'E5:4 E5:4 C5:4 G4:4',
      'A4:4 D5:4 E5:6 D5:2',
      // Loop A
      'C5:4 E5:4 G5:4 C5:4',
      'A4:4 F5:4 D5:4 B4:4',
      'C5:4 E5:4 F5:4 D5:4',
      'E5:4 C5:4 B4:4 D5:4',
      // Loop B
      'E5:4 G5:4 E5:4 C5:4',
      'F5:4 D5:4 C5:4 G4:4',
      'A4:4 D5:4 D5:4 G5:4',
      'E5:4 E5:4 G5:4 D5:4',
      // Loop C
      'F5:4 A5:4 F5:4 C5:4',
      'E5:4 G5:4 E5:4 C5:4',
      'A4:4 F5:4 D5:4 B4:4',
      'C5:4 E5:4 B4:4 D5:4',
      // Loop D
      'C5:4 G5:4 F5:4 D5:4',
      'E5:4 G5:4 E5:4 F5:4',
      'C5:4 F5:4 D5:4 G5:4',
      'E5:6 D5:2 E5:4 D5:4',
    ],
    288
  ),
  arp: parseTrack(
    [
      'C5:2 E5:2 G5:2 C6:2 G5:2 E5:2 C5:2 G4:2',
      'F4:2 A4:2 D5:2 G5:2 C5:2 E5:2 G5:2 C6:2',
      // Loop A
      repeatPattern('C5:1 E5:1 G5:1 C6:1', 4),
      repeatPattern('F4:1 A4:1 C5:1 F5:1', 2) + ' ' + repeatPattern('G4:1 B4:1 D5:1 G5:1', 2),
      repeatPattern('C5:1 E5:1 G5:1 E5:1', 2) + ' ' + repeatPattern('F4:1 A4:1 C5:1 A4:1', 2),
      repeatPattern('G4:1 C5:1 E5:1 C5:1', 2) + ' ' + repeatPattern('G4:1 B4:1 D5:1 B4:1', 2),
      // Loop B
      repeatPattern('A4:1 C5:1 E5:1 A5:1', 2) + ' ' + repeatPattern('E4:1 G4:1 B4:1 E5:1', 2),
      repeatPattern('F4:1 A4:1 C5:1 F5:1', 2) + ' ' + repeatPattern('C4:1 E4:1 G4:1 C5:1', 2),
      repeatPattern('D4:1 F4:1 A4:1 D5:1', 2) + ' ' + repeatPattern('G4:1 B4:1 D5:1 G5:1', 2),
      repeatPattern('C5:1 E5:1 G5:1 C6:1', 4),
      // Loop C
      repeatPattern('F4:1 A4:1 C5:1 F5:1', 4),
      repeatPattern('E4:1 G4:1 C5:1 E5:1', 4),
      repeatPattern('D4:1 F4:1 A4:1 D5:1', 2) + ' ' + repeatPattern('G4:1 B4:1 D5:1 G5:1', 2),
      repeatPattern('C5:1 E5:1 G5:1 C6:1', 2) + ' ' + repeatPattern('G4:1 B4:1 D5:1 G5:1', 2),
      // Loop D
      repeatPattern('C5:1 E5:1 G5:1 C6:1', 2) + ' ' + repeatPattern('F4:1 A4:1 C5:1 F5:1', 2),
      repeatPattern('G4:1 B4:1 D5:1 G5:1', 2) + ' ' + repeatPattern('A4:1 C5:1 E5:1 A5:1', 2),
      repeatPattern('F4:1 A4:1 C5:1 F5:1', 2) + ' ' + repeatPattern('G4:1 B4:1 D5:1 G5:1', 2),
      repeatPattern('C5:1 E5:1 G5:1 C6:1', 2) + ' ' + repeatPattern('G4:1 B4:1 D5:1 G5:1', 2),
    ],
    288
  ),
  bass: parseTrack(
    [
      'C3:4 C2:4 C3:4 G2:4',
      'F2:4 G2:4 C2:4 G2:4',
      // Loop A
      repeatPattern('C2:2 C3:2', 4),
      repeatPattern('F2:2 F3:2', 2) + ' ' + repeatPattern('G2:2 G3:2', 2),
      repeatPattern('C2:2 C3:2', 2) + ' ' + repeatPattern('F2:2 F3:2', 2),
      repeatPattern('G2:2 G3:2', 4),
      // Loop B
      repeatPattern('A1:2 A2:2', 2) + ' ' + repeatPattern('E2:2 E3:2', 2),
      repeatPattern('F2:2 F3:2', 2) + ' ' + repeatPattern('C2:2 C3:2', 2),
      repeatPattern('D2:2 D3:2', 2) + ' ' + repeatPattern('G2:2 G3:2', 2),
      repeatPattern('C2:2 C3:2', 4),
      // Loop C
      repeatPattern('F2:2 F3:2', 4),
      repeatPattern('C2:2 C3:2', 4),
      repeatPattern('D2:2 D3:2', 2) + ' ' + repeatPattern('G2:2 G3:2', 2),
      repeatPattern('C2:2 C3:2', 2) + ' ' + repeatPattern('G2:2 G3:2', 2),
      // Loop D
      repeatPattern('C2:2 C3:2', 2) + ' ' + repeatPattern('F2:2 F3:2', 2),
      repeatPattern('G2:2 G3:2', 2) + ' ' + repeatPattern('A1:2 A2:2', 2),
      repeatPattern('F2:2 F3:2', 2) + ' ' + repeatPattern('G2:2 G3:2', 2),
      repeatPattern('C2:2 C3:2', 2) + ' ' + 'G2:4 G1:4',
    ],
    288
  ),
  drums: parseDrums(
    [
      'C H S H K K S H C H S H K S S O',
      'C H S H K S S O C H S H K K S O',
      VICTORY_DRUM_CRASH,
      VICTORY_DRUM_BAR,
      VICTORY_DRUM_BAR,
      VICTORY_DRUM_BAR,
      VICTORY_DRUM_CRASH,
      VICTORY_DRUM_BAR,
      VICTORY_DRUM_BAR,
      VICTORY_DRUM_BAR,
      VICTORY_DRUM_CRASH,
      VICTORY_DRUM_BAR,
      VICTORY_DRUM_BAR,
      VICTORY_DRUM_BAR,
      VICTORY_DRUM_CRASH,
      VICTORY_DRUM_BAR,
      VICTORY_DRUM_BAR,
      VICTORY_DRUM_CRASH,
    ],
    288
  ),
};

// ---------------------------------------------------------------------------
// 8. LYSANDRE (Team Flare Boss — Extended Newly Composed ~90s Epic Battle)
//    150 BPM, 896 steps (56 bars = 89.6s per loop), E minor -> G minor -> B minor
// ---------------------------------------------------------------------------
const LYS_BAR = 'K H S H K K S H K H S K K S S O';
const LYS_CRASH = 'C K S H K K S H C K S H K S S O';
const LYS_BRIDGE = 'K . H . S . H . K K . H S . O .';
const LYS_BUILD = 'K H S H K H S H K K S K S S S O';

function expandBars(bars: string[]): string[] {
  return bars;
}

const LYS_LEAD_BARS: string[] = expandBars([
  // Section A (Bars 1-8): Crimson Manifesto Intro & Noble Opening (E minor)
  'E4:4 B4:4 G4:4 F#4:4',
  'E4:4 G4:2 B4:2 E5:6 D#5:2',
  'E5:3 D#5:1 E5:2 B4:2 C5:4 B4:4',
  'A4:2 B4:2 C5:2 D5:2 B4:4 F#4:4',
  'E5:3 F#5:1 G5:2 E5:2 F#5:4 D#5:4',
  'E5:2 B4:2 G4:2 B4:2 C5:4 A4:4',
  'G4:2 A4:2 B4:2 D5:2 C5:2 B4:2 A4:2 G4:2',
  'F#4:4 B4:4 D#5:4 B4:4',

  // Section B (Bars 9-16): Team Flare Sovereign March
  'E5:2 G5:2 B5:2 G5:2 F#5:4 D#5:4',
  'E5:2 F#5:2 G5:2 A5:2 B5:4 E5:4',
  'C6:3 B5:1 A5:2 G5:2 F#5:2 G5:2 A5:2 F#5:2',
  'G5:4 B5:4 E5:4 B4:4',
  'C5:2 E5:2 G5:2 B5:2 A5:2 G5:2 F#5:2 E5:2',
  'D#5:4 F#5:4 B5:4 F#5:4',
  'E5:2 F#5:2 G5:2 B5:2 A5:2 G5:2 F#5:2 D#5:2',
  'E5:6 B4:2 E5:4 B4:4',

  // Section C (Bars 17-24): Geosenge Chamber Counterpoint (G minor modulation)
  'G4:4 Bb4:2 D5:2 C5:4 A4:4',
  'Bb4:2 C5:2 D5:2 F5:2 Eb5:4 C5:4',
  'D5:3 C5:1 Bb4:2 G4:2 A4:4 F#4:4',
  'G4:2 A4:2 Bb4:2 D5:2 F#5:4 D5:4',
  'G5:2 F5:2 Eb5:2 D5:2 C5:2 D5:2 Eb5:2 C5:2',
  'D5:4 Bb4:4 A4:4 F#4:4',
  'Eb5:2 D5:2 C5:2 Bb4:2 A4:2 Bb4:2 C5:2 Eb5:2',
  'D5:6 A4:2 D5:4 F#5:4',

  // Section D (Bars 25-32): Lysandre's Chosen Lament (Dramatic Reflective Bridge)
  'C5:6 B4:2 A4:4 E4:4',
  'B4:6 A4:2 G4:4 E4:4',
  'A4:4 B4:2 C5:2 D5:4 C5:2 B4:2',
  'B4:8 F#4:8',
  'C5:4 D5:2 E5:2 F#5:4 E5:2 D5:2',
  'G5:4 F#5:2 E5:2 D#5:4 B4:4',
  'E5:4 C5:2 A4:2 B4:4 G4:4',
  'F#4:4 A4:4 B4:4 D#5:4',

  // Section E (Bars 33-40): Ultimate Weapon Rising Tension (B minor)
  'B4:2 D5:2 F#5:2 D5:2 E5:2 G5:2 F#5:4',
  'G5:2 F#5:2 E5:2 D5:2 C#5:4 F#4:4',
  'B4:2 C#5:2 D5:2 F#5:2 A5:4 G5:4',
  'F#5:2 E5:2 D5:2 C#5:2 B4:4 F#4:4',
  'G5:3 F#5:1 E5:2 D5:2 C#5:2 D5:2 E5:2 C#5:2',
  'D5:4 F#5:4 B5:4 F#5:4',
  'E5:2 G5:2 B5:2 G5:2 F#5:4 A#5:4',
  'B5:6 F#5:2 B4:4 D#5:4',

  // Section F (Bars 41-48): Scarlet Judgment Summit (High Octave E minor)
  'E5:2 G5:2 B5:2 E6:2 D#6:4 B5:4',
  'C6:2 B5:2 A5:2 G5:2 F#5:4 D#5:4',
  'E5:2 F#5:2 G5:2 B5:2 D6:2 C6:2 B5:2 A5:2',
  'G5:4 F#5:4 E5:4 B4:4',
  'C6:3 B5:1 A5:2 G5:2 F#5:2 A5:2 D6:2 C6:2',
  'B5:2 A5:2 G5:2 F#5:2 G5:4 E5:4',
  'A5:2 G5:2 F#5:2 E5:2 D#5:2 E5:2 F#5:2 A5:2',
  'B5:4 F#5:4 D#5:4 B4:4',

  // Section G (Bars 49-56): Imperial Finale & Turnaround
  'E5:2 B4:2 G5:2 B4:2 F#5:2 B4:2 D#5:2 B4:2',
  'E5:2 G5:2 B5:2 E6:2 B5:4 G5:4',
  'C6:2 G5:2 E5:2 C5:2 A5:2 E5:2 C5:2 A4:2',
  'B5:4 F#5:4 D#5:4 B4:4',
  'E5:2 F#5:2 G5:2 A5:2 B5:2 C6:2 D6:2 B5:2',
  'C6:4 A5:4 F#5:4 D#5:4',
  'E5:4 B5:4 G5:4 F#5:4',
  'E5:8 B4:4 D#5:4',
]);

const LYS_HARM_BARS: string[] = [
  // A
  'B3:4 G4:4 E4:4 D#4:4', 'B3:4 E4:4 G4:4 F#4:4', 'G4:4 E4:4 A4:4 G4:4', 'E4:4 A4:4 F#4:4 D#4:4',
  'G4:4 B4:4 A4:4 F#4:4', 'G4:4 E4:4 A4:4 E4:4', 'E4:4 G4:4 A4:4 E4:4', 'D#4:4 F#4:4 B4:4 F#4:4',
  // B
  'G4:4 E5:4 D#5:4 B4:4', 'G4:4 B4:4 E5:4 G4:4', 'E5:4 C5:4 A4:4 D5:4', 'B4:4 E5:4 G4:4 E4:4',
  'E4:4 C5:4 C5:4 A4:4', 'F#4:4 B4:4 D#5:4 B4:4', 'G4:4 E5:4 C5:4 F#4:4', 'G4:8 B4:8',
  // C
  'Bb3:4 G4:4 F#4:4 D4:4', 'G4:4 Bb4:4 G4:4 Eb4:4', 'F4:4 D4:4 F#4:4 D4:4', 'D4:4 G4:4 A4:4 F#4:4',
  'Bb4:4 G4:4 Eb4:4 G4:4', 'F4:4 D4:4 F#4:4 D4:4', 'G4:4 Eb4:4 C4:4 G4:4', 'F#4:8 A4:8',
  // D
  'E4:8 C4:8', 'D4:8 B3:8', 'C4:8 A3:8', 'F#4:8 D#4:8',
  'E4:8 A4:8', 'B4:8 F#4:8', 'G4:8 E4:8', 'D#4:8 F#4:8',
  // E
  'D4:4 B4:4 G4:4 B4:4', 'B4:4 G4:4 F#4:4 C#4:4', 'D4:4 B4:4 C#5:4 A4:4', 'A4:4 F#4:4 D4:4 B3:4',
  'B4:4 G4:4 E4:4 A4:4', 'F#4:4 B4:4 D5:4 B4:4', 'G4:4 E5:4 C#5:4 F#5:4', 'D5:8 F#4:8',
  // F
  'G4:4 E5:4 F#5:4 D#5:4', 'E5:4 C5:4 A4:4 F#4:4', 'G4:4 E5:4 F#5:4 D5:4', 'B4:4 A4:4 G4:4 E4:4',
  'E5:4 C5:4 A4:4 F#5:4', 'D5:4 A4:4 B4:4 G4:4', 'C5:4 A4:4 F#4:4 B4:4', 'D#5:4 B4:4 F#4:4 D#4:4',
  // G
  'G4:4 B4:4 A4:4 F#4:4', 'G4:4 E5:4 E5:4 B4:4', 'E5:4 G4:4 C5:4 E4:4', 'D#5:4 B4:4 F#4:4 D#4:4',
  'G4:4 A4:4 D5:4 G5:4', 'E5:4 C5:4 A4:4 F#4:4', 'G4:4 E5:4 B4:4 A4:4', 'G4:8 F#4:8',
];

const LYS_ARP_BARS: string[] = [
  // A
  ...Array.from({ length: 8 }, (_, idx) =>
    idx % 2 === 0
      ? repeatPattern('E4:1 G4:1 B4:1 G4:1', 4)
      : repeatPattern('C4:1 E4:1 A4:1 E4:1', 2) + ' ' + repeatPattern('B3:1 D#4:1 F#4:1 D#4:1', 2)
  ),
  // B
  ...Array.from({ length: 8 }, (_, idx) =>
    idx % 3 === 1
      ? repeatPattern('C4:1 E4:1 G4:1 C5:1', 2) + ' ' + repeatPattern('B3:1 D#4:1 F#4:1 B4:1', 2)
      : repeatPattern('E4:1 G4:1 B4:1 E5:1', 4)
  ),
  // C (Gm)
  ...Array.from({ length: 8 }, (_, idx) =>
    idx % 2 === 0
      ? repeatPattern('G3:1 Bb3:1 D4:1 G4:1', 4)
      : repeatPattern('Eb3:1 G3:1 Bb3:1 Eb4:1', 2) + ' ' + repeatPattern('D3:1 F#3:1 A3:1 D4:1', 2)
  ),
  // D (Bridge)
  'A3:2 C4:2 E4:2 A4:2 E4:2 C4:2 A3:2 E3:2',
  'G3:2 B3:2 E4:2 G4:2 E4:2 B3:2 G3:2 E3:2',
  'F#3:2 A3:2 C4:2 F#4:2 D4:2 A3:2 F#3:2 D3:2',
  'B3:2 D#4:2 F#4:2 B4:2 F#4:2 D#4:2 B3:2 F#3:2',
  'A3:2 C4:2 E4:2 A4:2 D4:2 F#4:2 A4:2 D5:2',
  'G3:2 B3:2 E4:2 G4:2 B3:2 D#4:2 F#4:2 B4:2',
  'C4:2 E4:2 A4:2 C5:2 G3:2 B3:2 E4:2 G4:2',
  'B3:2 D#4:2 F#4:2 B4:2 F#4:2 D#4:2 B3:2 F#3:2',
  // E (Bm)
  ...Array.from({ length: 8 }, (_, idx) =>
    idx % 2 === 0
      ? repeatPattern('B3:1 D4:1 F#4:1 B4:1', 4)
      : repeatPattern('G3:1 B3:1 D4:1 G4:1', 2) + ' ' + repeatPattern('F#3:1 A#3:1 C#4:1 F#4:1', 2)
  ),
  // F & G (Em climax)
  ...Array.from({ length: 16 }, (_, idx) =>
    idx % 4 === 1
      ? repeatPattern('A3:1 C4:1 E4:1 A4:1', 2) + ' ' + repeatPattern('D4:1 F#4:1 A4:1 D5:1', 2)
      : idx % 4 === 3
        ? repeatPattern('B3:1 D#4:1 F#4:1 B4:1', 4)
        : repeatPattern('E4:1 G4:1 B4:1 E5:1', 4)
  ),
];

const LYS_BASS_BARS: string[] = [
  // A
  repeatPattern('E2:2 E3:1 B2:1', 4), repeatPattern('E2:2 E3:1 B2:1', 4),
  repeatPattern('C2:2 C3:1 G2:1', 2) + ' ' + repeatPattern('B1:2 B2:1 F#2:1', 2),
  repeatPattern('A1:2 A2:1 E2:1', 2) + ' ' + repeatPattern('B1:2 B2:1 F#2:1', 2),
  repeatPattern('E2:1 E2:1 E3:1 E2:1', 4),
  repeatPattern('C2:1 C2:1 C3:1 C2:1', 2) + ' ' + repeatPattern('A1:1 A1:1 A2:1 A1:1', 2),
  repeatPattern('G1:1 G2:1', 4) + ' ' + repeatPattern('A1:1 A2:1', 4),
  'B1:4 F#2:4 B1:4 D#2:4',
  // B
  repeatPattern('E2:1 E2:1 E3:1 E2:1', 4),
  repeatPattern('C2:1 C2:1 C3:1 C2:1', 2) + ' ' + repeatPattern('D2:1 D2:1 D3:1 D2:1', 2),
  repeatPattern('A1:1 A2:1', 4) + ' ' + repeatPattern('D2:1 D3:1', 4),
  repeatPattern('E2:1 E3:1', 8),
  repeatPattern('C2:1 C3:1', 4) + ' ' + repeatPattern('A1:1 A2:1', 4),
  repeatPattern('B1:1 B2:1', 8),
  repeatPattern('E2:1 E3:1', 4) + ' ' + repeatPattern('B1:1 B2:1', 4),
  'E2:2 E3:2 B2:2 G2:2 E2:4 B1:4',
  // C (Gm)
  repeatPattern('G1:1 G1:1 G2:1 G1:1', 2) + ' ' + repeatPattern('D2:1 D2:1 D3:1 D2:1', 2),
  repeatPattern('Eb2:1 Eb2:1 Eb3:1 Eb2:1', 2) + ' ' + repeatPattern('C2:1 C2:1 C3:1 C2:1', 2),
  repeatPattern('Bb1:1 Bb2:1', 4) + ' ' + repeatPattern('D2:1 D3:1', 4),
  repeatPattern('G1:1 G2:1', 4) + ' ' + repeatPattern('D2:1 D3:1', 4),
  repeatPattern('Eb2:1 Eb3:1', 4) + ' ' + repeatPattern('C2:1 C3:1', 4),
  repeatPattern('D2:1 D3:1', 8),
  repeatPattern('C2:1 C3:1', 8),
  'D2:4 A1:4 D2:4 F#2:4',
  // D (Bridge)
  'A1:8 A2:8', 'E2:8 G2:8', 'F#2:8 D2:8', 'B1:8 F#2:8',
  'A1:8 D2:8', 'E2:8 B1:8', 'C2:8 G1:8', 'B1:4 F#2:4 B1:4 D#2:4',
  // E (Bm)
  repeatPattern('B1:1 B1:1 B2:1 B1:1', 4),
  repeatPattern('G1:1 G1:1 G2:1 G1:1', 2) + ' ' + repeatPattern('F#1:1 F#1:1 F#2:1 F#1:1', 2),
  repeatPattern('B1:1 B2:1', 4) + ' ' + repeatPattern('A1:1 A2:1', 4),
  repeatPattern('D2:1 D3:1', 4) + ' ' + repeatPattern('B1:1 B2:1', 4),
  repeatPattern('E2:1 E3:1', 4) + ' ' + repeatPattern('F#1:1 F#2:1', 4),
  repeatPattern('B1:1 B2:1', 8),
  repeatPattern('E2:1 E3:1', 4) + ' ' + repeatPattern('F#1:1 F#2:1', 4),
  'B1:4 F#2:4 B1:4 D#2:4',
  // F & G (Em Finale)
  repeatPattern('E2:1 E2:1 E3:1 E2:1', 4),
  repeatPattern('C2:1 C2:1 C3:1 C2:1', 2) + ' ' + repeatPattern('B1:1 B1:1 B2:1 B1:1', 2),
  repeatPattern('E2:1 E3:1', 4) + ' ' + repeatPattern('D2:1 D3:1', 4),
  repeatPattern('G1:1 G2:1', 4) + ' ' + repeatPattern('E2:1 E3:1', 4),
  repeatPattern('C2:1 C3:1', 4) + ' ' + repeatPattern('D2:1 D3:1', 4),
  repeatPattern('G1:1 G2:1', 4) + ' ' + repeatPattern('E2:1 E3:1', 4),
  repeatPattern('A1:1 A2:1', 4) + ' ' + repeatPattern('B1:1 B2:1', 4),
  'B1:4 F#2:4 B1:4 D#2:4',
  repeatPattern('E2:1 E2:1 E3:1 E2:1', 4),
  repeatPattern('E2:1 E3:1', 4) + ' ' + repeatPattern('G2:1 G3:1', 4),
  repeatPattern('C2:1 C3:1', 4) + ' ' + repeatPattern('A1:1 A2:1', 4),
  repeatPattern('B1:1 B2:1', 8),
  repeatPattern('E2:1 E3:1', 4) + ' ' + repeatPattern('D2:1 D3:1', 4),
  repeatPattern('C2:1 C3:1', 4) + ' ' + repeatPattern('B1:1 B2:1', 4),
  repeatPattern('E2:1 E3:1', 4) + ' ' + repeatPattern('B1:1 B2:1', 4),
  'E2:4 B1:4 E2:4 B1:4',
];

const LYS_DRUM_BARS: string[] = [
  ...Array.from({ length: 24 }, (_, i) => (i % 4 === 0 ? LYS_CRASH : LYS_BAR)),
  ...Array.from({ length: 8 }, (_, i) => (i === 7 ? LYS_BUILD : LYS_BRIDGE)),
  ...Array.from({ length: 24 }, (_, i) => (i % 4 === 0 || i === 23 ? LYS_CRASH : LYS_BAR)),
];

const LYSANDRE_THEME: StageBgmTheme = {
  id: 'LYSANDRE',
  title: '플라드리 (플레어단 보스 결전 · 확장판)',
  bpm: 150,
  totalSteps: 896,
  loopStartStep: 0,
  leadInst: 'saw_brass',
  leadGain: 0.24,
  harmonyInst: 'organ',
  harmonyGain: 0.145,
  arpInst: 'pulse',
  arpGain: 0.095,
  bassInst: 'bass_synth',
  bassGain: 0.26,
  drumGain: 0.17,
  lead: parseTrack(LYS_LEAD_BARS, 896),
  harmony: parseTrack(LYS_HARM_BARS, 896),
  arp: parseTrack(LYS_ARP_BARS, 896),
  bass: parseTrack(LYS_BASS_BARS, 896),
  drums: parseDrums(LYS_DRUM_BARS, 896),
};

// ---------------------------------------------------------------------------
// 9. LYSANDRE_ZYGARDE (전투! 디아루가/펄기아 - 포켓몬스터 DP 슈퍼뮤직컬렉션 — youtu.be/2VRaUNsWZp4)
//    176 BPM, 512 steps (32 bars = 43.6s), A minor / Spear Pillar Legendary Piano & Organ
// ---------------------------------------------------------------------------
const DP_LEG_DRUM = 'K K S H K K S H K K S K K S S O';
const DP_LEG_CRASH = 'C K S H K K S H C K S H K S S O';
const DP_LEG_INTRO = 'K . K . S . K S K K S K S S S O';

const LYSANDRE_ZYGARDE_THEME: StageBgmTheme = {
  id: 'LYSANDRE_ZYGARDE',
  title: '폭주 지가르데 (전투! DP 전설의 포켓몬 · 디아루가/펄기아)',
  bpm: 176,
  totalSteps: 512,
  loopStartStep: 32,
  leadInst: 'piano',
  leadGain: 0.28,
  harmonyInst: 'organ',
  harmonyGain: 0.175,
  arpInst: 'synth_lead',
  arpGain: 0.115,
  bassInst: 'bass_slap',
  bassGain: 0.27,
  drumGain: 0.19,
  lead: parseTrack(
    [
      // Intro Bars 1-2: Spear Pillar Rising Alarm Arpeggio + Staccato Timpani Strike!
      'A4:1 C5:1 E5:1 A5:1 B4:1 D5:1 F5:1 B5:1 C5:1 E5:1 G5:1 C6:1 Bb4:1 D5:1 F5:1 E5:1',
      'E5:1 F5:1 E5:1 D5:1 C5:1 B4:1 A4:1 G#4:1 A4:2 E5:2 A5:4',
      // Part A (Bars 3-10): Authentic Battle! Dialga/Palkia Driving Fast Lead
      'E5:2 F5:2 E5:2 D5:2 C5:2 B4:2 A4:4',
      'C5:2 D5:2 E5:2 F5:2 E5:4 C5:4',
      'A4:2 B4:2 C5:2 D5:2 E5:2 F5:2 G#5:2 A5:2',
      'G#5:4 E5:4 B5:4 E5:4',
      'E5:2 F5:2 E5:2 D5:2 C5:2 B4:2 A4:4',
      'F5:2 E5:2 D5:2 C5:2 B4:4 G#4:4',
      'A4:2 C5:2 E5:2 A5:2 G#5:2 B5:2 E6:2 D6:2',
      'C6:4 B5:4 A5:4 E5:4',
      // Part B (Bars 11-18): Spear Pillar Time & Space Pipe Organ Refrain
      'E6:4 D6:2 C6:2 B5:4 G#5:4',
      'A5:2 B5:2 C6:2 D6:2 E6:4 A5:4',
      'F5:2 G5:2 A5:2 Bb5:2 A5:2 G5:2 F5:2 E5:2',
      'D5:4 G5:4 E5:4 C5:4',
      'E6:4 D6:2 C6:2 B5:4 G#5:4',
      'C6:2 B5:2 A5:2 G5:2 F5:4 D5:4',
      'E5:2 F5:2 G5:2 A5:2 B5:2 C6:2 D6:2 E6:2',
      'G#5:4 B5:4 E6:4 G#5:4',
      // Part C (Bars 19-26): Relentless DP "Flight of the Bumblebee" Piano Ostinato!
      'A5:1 G#5:1 A5:1 C6:1 B5:1 A5:1 G#5:1 E5:1 F5:1 E5:1 F5:1 A5:1 G5:1 F5:1 E5:1 D5:1',
      'E5:1 D5:1 E5:1 G#5:1 B5:1 G#5:1 E5:1 D5:1 C5:1 B4:1 A4:1 B4:1 C5:2 E5:2',
      'A4:1 C5:1 E5:1 A5:1 B4:1 D5:1 F5:1 B5:1 C5:1 E5:1 G5:1 C6:1 D5:1 F5:1 A5:1 D6:1',
      'E6:4 B5:4 G#5:4 E5:4',
      'F5:2 E5:2 D5:2 C5:2 Bb4:4 G4:4',
      'A4:2 C5:2 E5:2 A5:2 G#5:4 E5:4',
      'D6:2 C6:2 B5:2 A5:2 G5:2 F5:2 E5:2 D5:2',
      'E5:4 G#5:4 B5:4 E6:4',
      // Part D (Bars 27-32): Spear Pillar Time-Space Climax Reprise
      'E5:2 F5:2 E5:2 D5:2 C5:2 B4:2 A4:4',
      'C5:2 D5:2 E5:2 F5:2 E5:4 A5:4',
      'A4:2 B4:2 C5:2 D5:2 E5:2 F5:2 G#5:2 A5:2',
      'C6:2 B5:2 A5:2 G#5:2 B5:4 E6:4',
      'E6:2 C6:2 A5:2 E5:2 D6:2 B5:2 G#5:2 E5:2',
      'A5:4 E5:4 A4:6 -:2',
    ],
    512
  ),
  harmony: parseTrack(
    [
      'A4:4 B4:4 C5:4 Bb4:4', 'G#4:8 A4:8',
      'C5:8 A4:8', 'A4:8 G4:8', 'F4:8 E4:8', 'E5:8 G#4:8',
      'C5:8 A4:8', 'D5:8 G#4:8', 'C5:8 E5:8', 'E5:8 C5:8',
      'C6:8 G#5:8', 'E5:8 C5:8', 'D5:8 C5:8', 'Bb4:8 G4:8',
      'C6:8 G#5:8', 'A5:8 D5:8', 'C5:8 B4:8', 'E5:8 B4:8',
      'E5:8 D5:8', 'G#4:8 A4:8', 'E5:8 G5:8', 'G#5:8 B4:8',
      'D5:8 Bb4:8', 'C5:8 G#4:8', 'F5:8 D5:8', 'G#5:8 E5:8',
      'C5:8 A4:8', 'A4:8 C5:8', 'F4:8 G#4:8', 'E5:8 G#5:8',
      'C6:8 G#5:8', 'E5:4 C5:4 C5:6 -:2',
    ],
    512
  ),
  arp: parseTrack(
    [
      'A4:2 E5:2 B4:2 F5:2 C5:2 G5:2 Bb4:2 F5:2',
      'G#4:2 E5:2 A4:2 E5:2 A4:4 E5:4',
      ...Array.from({ length: 30 }, (_, idx) =>
        idx === 29
          ? repeatPattern('A4:1 E5:1 C5:1 E5:1', 2) + ' A4:2 E4:2 A3:4'
          : idx % 2 === 0
            ? repeatPattern('A4:1 C5:1 E5:1 C5:1', 2) + ' ' + repeatPattern('F4:1 A4:1 C5:1 A4:1', 2)
            : repeatPattern('D4:1 F4:1 A4:1 F4:1', 2) + ' ' + repeatPattern('E4:1 G#4:1 B4:1 G#4:1', 2)
      ),
    ],
    512
  ),
  bass: parseTrack(
    [
      repeatPattern('A1:1 A2:1', 4) + ' ' + repeatPattern('Bb1:1 Bb2:1', 4),
      'E2:4 E1:4 A1:4 E2:4',
      ...Array.from({ length: 8 }, (_, idx) =>
        idx % 2 === 0
          ? repeatPattern('A1:1 A1:1 A2:1 A1:1', 2) + ' ' + repeatPattern('F1:1 F1:1 F2:1 F1:1', 2)
          : repeatPattern('D2:1 D2:1 D3:1 D2:1', 2) + ' ' + repeatPattern('E2:1 E2:1 E3:1 E2:1', 2)
      ),
      ...Array.from({ length: 8 }, (_, idx) =>
        idx % 2 === 0
          ? repeatPattern('A1:1 A2:1', 4) + ' ' + repeatPattern('E2:1 E3:1', 4)
          : repeatPattern('F1:1 F2:1', 4) + ' ' + repeatPattern('G1:1 G2:1', 4)
      ),
      'A1:8 F1:8', 'E2:8 A1:8',
      repeatPattern('A1:1 A2:1', 4) + ' ' + repeatPattern('D2:1 D3:1', 4),
      repeatPattern('E2:1 E3:1', 8),
      repeatPattern('Bb1:1 Bb2:1', 4) + ' ' + repeatPattern('G1:1 G2:1', 4),
      repeatPattern('A1:1 A2:1', 4) + ' ' + repeatPattern('E2:1 E3:1', 4),
      repeatPattern('D2:1 D3:1', 4) + ' ' + repeatPattern('F1:1 F2:1', 4),
      repeatPattern('E2:1 E3:1', 8),
      ...Array.from({ length: 5 }, (_, idx) =>
        idx % 2 === 0
          ? repeatPattern('A1:1 A1:1 A2:1 A1:1', 2) + ' ' + repeatPattern('F1:1 F1:1 F2:1 F1:1', 2)
          : repeatPattern('D2:1 D2:1 D3:1 D2:1', 2) + ' ' + repeatPattern('E2:1 E2:1 E3:1 E2:1', 2)
      ),
      'A1:4 E2:4 A1:6 -:2',
    ],
    512
  ),
  drums: parseDrums(
    [
      DP_LEG_INTRO,
      DP_LEG_CRASH,
      ...Array.from({ length: 30 }, (_, i) => (i % 4 === 0 || i === 29 ? DP_LEG_CRASH : DP_LEG_DRUM)),
    ],
    512
  ),
};

// ---------------------------------------------------------------------------
// 10. LYSANDRE_ZYGARDE_100 (전투! 기라티나 : 리마스터 | Battle! Giratina — youtu.be/qeYX2RMujmk)
//     180 BPM, 512 steps (32 bars = 42.6s), E minor / Exact Platinum Distortion World Hook
// ---------------------------------------------------------------------------
const GIR_DRUM_BAR = 'K K S H K K S H K K S K K S S O';
const GIR_DRUM_CRASH = 'C K S H K K S H C K S H K S S O';
const GIR_DRUM_INTRO = 'C . H . K S H S K K S K S S S O';

const LYSANDRE_ZYGARDE_100_THEME: StageBgmTheme = {
  id: 'LYSANDRE_ZYGARDE_100',
  title: '폭주 지가르데 100% (전투! 기라티나 : 리마스터)',
  bpm: 180,
  totalSteps: 512,
  loopStartStep: 32,
  leadInst: 'synth_lead',
  leadGain: 0.255,
  harmonyInst: 'organ',
  harmonyGain: 0.175,
  arpInst: 'bell',
  arpGain: 0.14,
  bassInst: 'bass_slap',
  bassGain: 0.28,
  drumGain: 0.19,
  lead: parseTrack(
    [
      // Intro Bars 1-2: Unmistakable Giratina staccato E-F-E-D# rumble & ascending Distortion scale
      'E5:1 F5:1 E5:1 D#5:1 E5:1 F5:1 E5:1 D#5:1 E5:1 G5:1 A5:1 Bb5:1 B5:1 C6:1 C#6:1 D6:1',
      'E5:1 Bb5:1 E6:1 Bb5:1 F5:1 B5:1 F6:1 B5:1 E5:4 Bb4:4',
      // Part A (Bars 3-10): Authentic Verbatim Battle! Giratina Main Chromatic Descending Hook
      'E5:2 G5:2 B5:4 B5:2 Bb5:2 A5:2 G5:2',
      'E5:2 G5:2 B5:4 C6:2 B5:2 Bb5:2 A5:2',
      'D5:2 F5:2 A5:4 A5:2 G#5:2 G5:2 F5:2',
      'D5:2 F5:2 A5:4 Bb5:2 A5:2 G#5:2 G5:2',
      'C5:2 E5:2 G5:4 G5:2 F#5:2 F5:2 E5:2',
      'F5:2 E5:2 D#5:2 E5:2 B5:2 C6:2 C#6:2 D6:2',
      'E6:2 D#6:2 E6:2 B5:2 C6:2 Bb5:2 A5:2 G5:2',
      'F#5:4 B5:4 E6:4 B4:4',
      // Part B (Bars 11-18): Distortion World Inverted Gravity Counterpoint
      'B5:4 Bb5:2 A5:2 G5:4 E5:4',
      'C6:4 B5:2 A5:2 F#5:4 D#5:4',
      'E5:1 G5:1 B5:1 E6:1 D6:1 C6:1 B5:1 A5:1 G5:2 F5:2 E5:2 D#5:2',
      'E5:4 B4:4 G5:4 F#5:4',
      'F5:2 E5:2 D5:2 C5:2 Bb4:4 A4:4',
      'B4:2 D#5:2 F#5:2 B5:2 A5:2 G5:2 F#5:2 D#5:2',
      'E5:2 G5:2 B5:2 E6:2 D#6:4 B5:4',
      'E6:4 Bb5:4 B5:4 F5:4',
      // Part C (Bars 19-26): Tritone Chime Madness & Chromatic Ascent
      'E5:4 Bb5:4 A5:4 F5:4',
      'G5:4 C#6:4 B5:4 F#5:4',
      'E5:1 F5:1 E5:1 D#5:1 E5:1 G5:1 Bb5:1 G5:1 A5:2 G5:2 F5:2 E5:2',
      'D#5:2 F#5:2 B5:2 D#6:2 C#6:4 B5:4',
      'C6:3 B5:1 A5:2 G5:2 F5:2 E5:2 D5:2 C5:2',
      'B4:4 E5:4 G5:4 B5:4',
      'F5:1 G5:1 A5:1 Bb5:1 C6:1 Bb5:1 A5:1 G5:1 F#5:1 G5:1 A5:1 B5:1 C#6:4',
      'D#6:4 B5:4 A5:4 F#5:4',
      // Part D (Bars 27-32): Verbatim Main Hook Climax Reprise
      'E5:2 G5:2 B5:4 B5:2 Bb5:2 A5:2 G5:2',
      'E5:2 G5:2 B5:4 C6:2 B5:2 Bb5:2 A5:2',
      'D5:2 F5:2 A5:4 A5:2 G#5:2 G5:2 F5:2',
      'C5:2 E5:2 G5:4 G5:2 F#5:2 F5:2 E5:2',
      'F5:2 E5:2 D#5:2 E5:2 B5:2 C6:2 C#6:2 D6:2',
      'E6:4 B5:4 E5:6 -:2',
    ],
    512
  ),
  harmony: parseTrack(
    [
      'G4:8 Bb4:8', 'Bb4:8 F4:8',
      'G4:8 E4:8', 'G4:8 F4:8', 'F4:8 D4:8', 'F4:8 G4:8',
      'E4:8 C4:8', 'F4:8 B4:8', 'G5:8 E5:8', 'D#5:8 G5:8',
      'D5:8 B4:8', 'E5:8 B4:8', 'G4:8 F4:8', 'G4:8 A4:8',
      'A4:8 F4:8', 'F#4:8 B4:8', 'G4:8 G5:8', 'G5:8 F5:8',
      'G4:8 C5:8', 'Bb4:8 D#5:8', 'G4:8 A4:8', 'F#4:8 D#5:8',
      'E5:8 A4:8', 'G4:8 D#5:8', 'A4:8 B4:8', 'F#5:8 B4:8',
      'G4:8 E4:8', 'G4:8 F4:8', 'F4:8 D4:8', 'E4:8 C4:8',
      'F4:8 B4:8', 'G5:4 F#5:4 G4:6 -:2',
    ],
    512
  ),
  arp: parseTrack(
    [
      repeatPattern('E5:1 Bb5:1 E6:1 Bb5:1', 2) + ' ' + repeatPattern('F5:1 B5:1 F6:1 B5:1', 2),
      repeatPattern('E5:1 G5:1 Bb5:1 G5:1', 2) + ' ' + repeatPattern('B4:1 D#5:1 F#5:1 B5:1', 2),
      ...Array.from({ length: 30 }, (_, idx) =>
        idx === 29
          ? repeatPattern('E5:1 B5:1 G5:1 E5:1', 2) + ' B4:2 G4:2 E4:4'
          : idx % 3 === 1
            ? repeatPattern('D5:1 F5:1 A5:1 F5:1', 2) + ' ' + repeatPattern('C5:1 E5:1 G5:1 E5:1', 2)
            : repeatPattern('E5:1 G5:1 B5:1 G5:1', 2) + ' ' + repeatPattern('F5:1 B5:1 G5:1 F5:1', 2)
      ),
    ],
    512
  ),
  bass: parseTrack(
    [
      'E2:8 F2:8', 'E2:4 Bb1:4 B1:4 F1:4',
      // A (8)
      repeatPattern('E2:1 E2:1 E3:1 E2:1', 4),
      repeatPattern('E2:1 E2:1 E3:1 E2:1', 2) + ' ' + repeatPattern('C2:1 C2:1 C3:1 C2:1', 2),
      repeatPattern('D2:1 D2:1 D3:1 D2:1', 4),
      repeatPattern('D2:1 D2:1 D3:1 D2:1', 2) + ' ' + repeatPattern('G1:1 G1:1 G2:1 G1:1', 2),
      repeatPattern('C2:1 C2:1 C3:1 C2:1', 4),
      repeatPattern('F1:1 F2:1', 4) + ' ' + repeatPattern('B1:1 B2:1', 4),
      repeatPattern('E2:1 E3:1', 4) + ' ' + repeatPattern('C2:1 C3:1', 4),
      'B1:4 F#2:4 E2:4 B1:4',
      // B (8)
      ...Array.from({ length: 8 }, (_, idx) =>
        idx % 2 === 0
          ? repeatPattern('E2:1 E3:1', 4) + ' ' + repeatPattern('C2:1 C3:1', 4)
          : repeatPattern('A1:1 A2:1', 4) + ' ' + repeatPattern('B1:1 B2:1', 4)
      ),
      // C (8)
      'E2:8 F2:8', 'G2:8 B1:8',
      repeatPattern('E2:1 E2:1 F2:1 E2:1', 4),
      repeatPattern('B1:1 B2:1', 8),
      repeatPattern('C2:1 C3:1', 4) + ' ' + repeatPattern('F1:1 F2:1', 4),
      repeatPattern('E2:1 E3:1', 8),
      repeatPattern('F1:1 F2:1', 4) + ' ' + repeatPattern('G1:1 G2:1', 4),
      repeatPattern('B1:1 B2:1', 8),
      // D (6)
      repeatPattern('E2:1 E2:1 E3:1 E2:1', 4),
      repeatPattern('E2:1 E2:1 E3:1 E2:1', 2) + ' ' + repeatPattern('C2:1 C2:1 C3:1 C2:1', 2),
      repeatPattern('D2:1 D2:1 D3:1 D2:1', 4),
      repeatPattern('C2:1 C2:1 C3:1 C2:1', 4),
      repeatPattern('F1:1 F2:1', 4) + ' ' + repeatPattern('B1:1 B2:1', 4),
      'E2:4 B1:4 E2:6 -:2',
    ],
    512
  ),
  drums: parseDrums(
    [
      GIR_DRUM_INTRO,
      GIR_DRUM_CRASH,
      ...Array.from({ length: 30 }, (_, i) => (i % 4 === 0 || i === 29 ? GIR_DRUM_CRASH : GIR_DRUM_BAR)),
    ],
    512
  ),
};

export const STAGE_BGM_THEMES: Record<BgmTrackId, StageBgmTheme> = {
  GREEN: GREEN_THEME,
  RED: RED_THEME,
  CYNTHIA: CYNTHIA_THEME,
  N: N_THEME,
  N_ZEKROM: N_ZEKROM_THEME,
  GIOVANNI: GIOVANNI_THEME,
  GIOVANNI_MMY: GIOVANNI_MMY_THEME,
  LYSANDRE: LYSANDRE_THEME,
  LYSANDRE_ZYGARDE: LYSANDRE_ZYGARDE_THEME,
  LYSANDRE_ZYGARDE_100: LYSANDRE_ZYGARDE_100_THEME,
  VICTORY: VICTORY_THEME,
};
