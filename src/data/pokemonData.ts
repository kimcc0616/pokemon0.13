import type {
  GimmickKind,
  LegendaryGroup,
  Move,
  Pokemon,
  PokemonType,
  StageId,
  StageMeta,
} from '../types/battle';

export const josa = (w: string, a: string, b: string): string => {
  const c = w.charCodeAt(w.length - 1);
  return w + (c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 !== 0 ? a : b);
};

export const TC: Record<PokemonType, string> = {
  노말: '#9ca3af',
  불꽃: '#ef4444',
  물: '#3b82f6',
  풀: '#22c55e',
  전기: '#eab308',
  얼음: '#38bdf8',
  격투: '#c2410c',
  독: '#a855f7',
  땅: '#ca8a04',
  비행: '#818cf8',
  에스퍼: '#ec4899',
  벌레: '#84cc16',
  바위: '#a16207',
  고스트: '#6366f1',
  드래곤: '#4f46e5',
  악: '#374151',
  강철: '#64748b',
  페어리: '#f472b6',
};

export const TERA_THEME: Record<
  PokemonType,
  { primary: string; secondary: string; darkBg: string }
> = {
  노말: { primary: '#e2e8f0', secondary: '#94a3b8', darkBg: '#1e293b' },
  불꽃: { primary: '#fb923c', secondary: '#ef4444', darkBg: '#450a0a' },
  물: { primary: '#38bdf8', secondary: '#2563eb', darkBg: '#082f49' },
  풀: { primary: '#4ade80', secondary: '#16a34a', darkBg: '#052e16' },
  전기: { primary: '#fde047', secondary: '#eab308', darkBg: '#422006' },
  얼음: { primary: '#67e8f9', secondary: '#0ea5e9', darkBg: '#083344' },
  격투: { primary: '#fb923c', secondary: '#c2410c', darkBg: '#431407' },
  독: { primary: '#c084fc', secondary: '#9333ea', darkBg: '#3b0764' },
  땅: { primary: '#fbbf24', secondary: '#b45309', darkBg: '#451a03' },
  비행: { primary: '#a5b4fc', secondary: '#6366f1', darkBg: '#1e1b4b' },
  에스퍼: { primary: '#f472b6', secondary: '#db2777', darkBg: '#500724' },
  벌레: { primary: '#a3e635', secondary: '#65a30d', darkBg: '#1a2e05' },
  바위: { primary: '#d6d3d1', secondary: '#a16207', darkBg: '#292524' },
  고스트: { primary: '#a78bfa', secondary: '#5b21b6', darkBg: '#2e1065' },
  드래곤: { primary: '#818cf8', secondary: '#4338ca', darkBg: '#1e1b4b' },
  악: { primary: '#94a3b8', secondary: '#475569', darkBg: '#111827' },
  강철: { primary: '#cbd5e1', secondary: '#64748b', darkBg: '#1e293b' },
  페어리: { primary: '#f9a8d4', secondary: '#ec4899', darkBg: '#500724' },
};

export const CH: Record<PokemonType, Partial<Record<PokemonType, number>>> = {
  노말: { 바위: 0.5, 고스트: 0, 강철: 0.5 },
  불꽃: { 불꽃: 0.5, 물: 0.5, 풀: 2, 얼음: 2, 벌레: 2, 바위: 0.5, 드래곤: 0.5, 강철: 2 },
  물: { 불꽃: 2, 물: 0.5, 풀: 0.5, 땅: 2, 바위: 2, 드래곤: 0.5 },
  풀: { 불꽃: 0.5, 물: 2, 풀: 0.5, 독: 0.5, 땅: 2, 비행: 0.5, 벌레: 0.5, 바위: 2, 드래곤: 0.5, 강철: 0.5 },
  전기: { 물: 2, 풀: 0.5, 전기: 0.5, 땅: 0, 비행: 2, 드래곤: 0.5 },
  얼음: { 불꽃: 0.5, 물: 0.5, 풀: 2, 얼음: 0.5, 땅: 2, 비행: 2, 드래곤: 2, 강철: 0.5 },
  격투: { 노말: 2, 얼음: 2, 독: 0.5, 비행: 0.5, 에스퍼: 0.5, 벌레: 0.5, 바위: 2, 고스트: 0, 악: 2, 강철: 2, 페어리: 0.5 },
  독: { 풀: 2, 독: 0.5, 땅: 0.5, 바위: 0.5, 고스트: 0.5, 강철: 0, 페어리: 2 },
  땅: { 불꽃: 2, 풀: 0.5, 전기: 2, 독: 2, 비행: 0, 벌레: 0.5, 바위: 2, 강철: 2 },
  비행: { 풀: 2, 전기: 0.5, 격투: 2, 벌레: 2, 바위: 0.5, 강철: 0.5 },
  에스퍼: { 격투: 2, 독: 2, 에스퍼: 0.5, 악: 0, 강철: 0.5 },
  벌레: { 불꽃: 0.5, 풀: 2, 격투: 0.5, 독: 0.5, 비행: 0.5, 에스퍼: 2, 고스트: 0.5, 악: 2, 강철: 0.5, 페어리: 0.5 },
  바위: { 불꽃: 2, 얼음: 2, 격투: 0.5, 땅: 0.5, 비행: 2, 벌레: 2, 강철: 0.5 },
  고스트: { 노말: 0, 에스퍼: 2, 고스트: 2, 악: 0.5 },
  드래곤: { 드래곤: 2, 강철: 0.5, 페어리: 0 },
  악: { 격투: 0.5, 에스퍼: 2, 고스트: 2, 악: 0.5, 페어리: 0.5 },
  강철: { 불꽃: 0.5, 물: 0.5, 전기: 0.5, 얼음: 2, 바위: 2, 강철: 0.5, 페어리: 2 },
  페어리: { 불꽃: 0.5, 격투: 2, 독: 0.5, 드래곤: 2, 악: 2, 강철: 0.5 },
};

export const eff = (m: PokemonType, d: PokemonType[]): number =>
  d.reduce((a, t) => a * (CH[m]?.[t] ?? 1), 1);

type MoveTemplate = Omit<Move, 'cp'>;

export const MOVES: Record<string, MoveTemplate> = {
  tbolt: { name: '10만볼트', type: '전기', cat: '특수', power: 90, acc: 100, pp: 15, ef: { t: 'st', s: 'PAR', c: 10 } },
  thnd: { name: '번개', type: '전기', cat: '특수', power: 110, acc: 70, pp: 10, ef: { t: 'st', s: 'PAR', c: 30 } },
  vt: { name: '볼트태클', type: '전기', cat: '물리', power: 120, acc: 100, pp: 15, ct: 1, ds: 1, rc: 1 / 3, ef: { t: 'st', s: 'PAR', c: 10 } },
  itail: { name: '아이언테일', type: '강철', cat: '물리', power: 100, acc: 75, pp: 15, ct: 1, ds: 1, ef: { t: 'dn', s: 'def', v: -1, c: 30 } },
  twave: { name: '전기자석파', type: '전기', cat: '변화', power: 0, acc: 90, pp: 20, inf: 'PAR' },
  qa: { name: '전광석화', type: '노말', cat: '물리', power: 40, acc: 100, pp: 30, ct: 1, ds: 1, pr: 1 },
  wsh: { name: '물수리검', type: '물', cat: '물리', power: 15, acc: 100, pp: 20, pr: 1, mh: 1 },
  ab: { name: '아쿠아브레이크', type: '물', cat: '물리', power: 85, acc: 100, pp: 10, ct: 1, ds: 1, ef: { t: 'dn', s: 'def', v: -1, c: 20 } },
  ns: { name: '깜짝베기', type: '악', cat: '물리', power: 70, acc: 100, pp: 15, ct: 1, ds: 1, hc: 1 },
  hpump: { name: '하이드로펌프', type: '물', cat: '특수', power: 110, acc: 80, pp: 5 },
  dp: { name: '악의파동', type: '악', cat: '특수', power: 80, acc: 100, pp: 15, pl: 1, ef: { t: 'fl', c: 20 } },
  tox: { name: '맹독', type: '독', cat: '변화', power: 0, acc: 90, pp: 10, inf: 'TOX' },
  ib: { name: '냉동빔', type: '얼음', cat: '특수', power: 90, acc: 100, pp: 10, ef: { t: 'st', s: 'FRZ', c: 10 } },
  fl: { name: '화염방사', type: '불꽃', cat: '특수', power: 90, acc: 100, pp: 15, ef: { t: 'st', s: 'BRN', c: 10 } },
  fb: { name: '플레어드라이브', type: '불꽃', cat: '물리', power: 120, acc: 100, pp: 15, ct: 1, ds: 1, rc: 1 / 3, ef: { t: 'st', s: 'BRN', c: 10 } },
  hw: { name: '열풍', type: '불꽃', cat: '특수', power: 95, acc: 90, pp: 10, ef: { t: 'st', s: 'BRN', c: 10 } },
  as: { name: '에어슬래시', type: '비행', cat: '특수', power: 75, acc: 95, pp: 15, ef: { t: 'fl', c: 30 } },
  hr: { name: '폭풍', type: '비행', cat: '특수', power: 110, acc: 70, pp: 10, ef: { t: 'cf', c: 30 } },
  drp: { name: '용의파동', type: '드래곤', cat: '특수', power: 85, acc: 100, pp: 10, pl: 1 },
  spacialrend: { name: '공간절단', type: '드래곤', cat: '특수', power: 100, acc: 95, pp: 5, hc: 1 },
  roaroftime: { name: '시간의포효', type: '드래곤', cat: '특수', power: 150, acc: 90, pp: 5 },
  roost: { name: '날개쉬기', type: '비행', cat: '변화', power: 0, acc: 100, pp: 10, hl: 0.5, roost: 1 },
  cc: { name: '인파이트', type: '격투', cat: '물리', power: 120, acc: 100, pp: 5, ct: 1, sd: { def: -1, spd: -1 } },
  mp: { name: '마하펀치', type: '격투', cat: '물리', power: 40, acc: 100, pp: 30, ct: 1, ds: 1, pr: 1, punch: 1 },
  es: { name: '신속', type: '노말', cat: '물리', power: 80, acc: 100, pp: 5, ct: 1, ds: 1, pr: 2 },
  ou: { name: '역린', type: '드래곤', cat: '물리', power: 120, acc: 100, pp: 10, ct: 1, ds: 1, ou: 1 },
  eb: { name: '에너지볼', type: '풀', cat: '특수', power: 90, acc: 100, pp: 10, ef: { t: 'dn', s: 'spd', v: -1, c: 10 } },
  lb2: { name: '리프블레이드', type: '풀', cat: '물리', power: 90, acc: 100, pp: 15, ct: 1, ds: 1, hc: 1 },
  fbl: { name: '기합구슬', type: '격투', cat: '특수', power: 120, acc: 70, pp: 5, ef: { t: 'dn', s: 'spd', v: -1, c: 10 } },
  ls: { name: '씨뿌리기', type: '풀', cat: '변화', power: 0, acc: 90, pp: 10, seed: 1 },
  gd: { name: '기가드레인', type: '풀', cat: '특수', power: 75, acc: 100, pp: 10, dr: 0.5 },
  sb: { name: '오물폭탄', type: '독', cat: '특수', power: 90, acc: 100, pp: 10, ef: { t: 'st', s: 'PSN', c: 30 } },
  slp: { name: '수면가루', type: '풀', cat: '변화', power: 0, acc: 75, pp: 15, inf: 'SLP' },
  ss: { name: '껍질깨기', type: '노말', cat: '변화', power: 0, acc: 100, pp: 15, up: { atk: 2, spa: 2, spe: 2, def: -1, spd: -1 } },
  surf: { name: '파도타기', type: '물', cat: '특수', power: 90, acc: 100, pp: 15 },
  cr: { name: '이상한빛', type: '고스트', cat: '변화', power: 0, acc: 100, pp: 10, cf: 1 },
  dc: { name: '드래곤크루', type: '드래곤', cat: '물리', power: 80, acc: 100, pp: 15, ct: 1, ds: 1 },
  eq: { name: '지진', type: '땅', cat: '물리', power: 100, acc: 100, pp: 10 },
  se: { name: '스톤에지', type: '바위', cat: '물리', power: 100, acc: 80, pp: 5, hc: 1 },
  mh2: { name: '메가혼', type: '벌레', cat: '물리', power: 120, acc: 85, pp: 10, ct: 1 },
  rp: { name: '록커트', type: '바위', cat: '변화', power: 0, acc: 100, pp: 20, up: { spe: 2 } },
  cm: { name: '명상', type: '에스퍼', cat: '변화', power: 0, acc: 100, pp: 20, up: { spa: 1, spd: 1 } },
  dd: { name: '용의춤', type: '드래곤', cat: '변화', power: 0, acc: 100, pp: 20, up: { atk: 1, spe: 1 } },
  bs: { name: '누르기', type: '노말', cat: '물리', power: 85, acc: 100, pp: 15, ct: 1, ds: 1, ef: { t: 'st', s: 'PAR', c: 30 } },
  cn: { name: '깨물어부수기', type: '악', cat: '물리', power: 80, acc: 100, pp: 15, ct: 1, ef: { t: 'dn', s: 'def', v: -1, c: 20 } },
  cu: { name: '저주', type: '고스트', cat: '변화', power: 0, acc: 100, pp: 10, curse: 1, up: { atk: 1, def: 1, spe: -1 } },
  shb: { name: '섀도볼', type: '고스트', cat: '특수', power: 80, acc: 100, pp: 15, ef: { t: 'dn', s: 'spd', v: -1, c: 20 } },
  psy: { name: '사이코키네시스', type: '에스퍼', cat: '특수', power: 90, acc: 100, pp: 10, ef: { t: 'dn', s: 'spd', v: -1, c: 10 } },
  wow: { name: '도깨비불', type: '불꽃', cat: '변화', power: 0, acc: 85, pp: 15, inf: 'BRN' },
  sc: { name: '열탕', type: '물', cat: '특수', power: 80, acc: 100, pp: 15, ef: { t: 'st', s: 'BRN', c: 30 } },
  ep: { name: '대지의힘', type: '땅', cat: '특수', power: 90, acc: 100, pp: 10, ef: { t: 'dn', s: 'spd', v: -1, c: 10 } },
  rec: { name: 'HP회복', type: '노말', cat: '변화', power: 0, acc: 100, pp: 10, hl: 0.5 },
  dg: { name: '매지컬샤인', type: '페어리', cat: '특수', power: 80, acc: 100, pp: 10 },
  au: { name: '파동탄', type: '격투', cat: '특수', power: 80, acc: 999, pp: 20, pl: 1 },
  ih: { name: '아이언헤드', type: '강철', cat: '물리', power: 80, acc: 100, pp: 15, ct: 1, ds: 1, ef: { t: 'fl', c: 30 } },
  sd: { name: '칼춤', type: '노말', cat: '변화', power: 0, acc: 100, pp: 20, up: { atk: 2 } },
  blz: { name: '눈보라', type: '얼음', cat: '특수', power: 110, acc: 70, pp: 5, ef: { t: 'st', s: 'FRZ', c: 10 } },
  frb: { name: '얼음숨결', type: '얼음', cat: '특수', power: 60, acc: 90, pp: 10, ac: 1 },
  fcan: { name: '러스터캐논', type: '강철', cat: '특수', power: 80, acc: 100, pp: 10, ef: { t: 'dn', s: 'spd', v: -1, c: 10 } },
  hail: { name: '싸라기눈', type: '얼음', cat: '변화', power: 0, acc: 100, pp: 10, w: 'HAIL' },
  aj: { name: '아쿠아제트', type: '물', cat: '물리', power: 40, acc: 100, pp: 20, ct: 1, ds: 1, pr: 1 },
  wf: { name: '폭포오르기', type: '물', cat: '물리', power: 80, acc: 100, pp: 15, ct: 1, ds: 1, ef: { t: 'fl', c: 20 } },
  gg: { name: '기어소서', type: '강철', cat: '물리', power: 50, acc: 85, pp: 15, ct: 1, h2: 1 },
  msd: { name: '금속음', type: '강철', cat: '변화', power: 0, acc: 85, pp: 40, dn: { spd: -2 } },
  np: { name: '나쁜음모', type: '악', cat: '변화', power: 0, acc: 100, pp: 20, up: { spa: 2 } },
  fblt: { name: '크로스썬더', type: '전기', cat: '물리', power: 100, acc: 100, pp: 5, ct: 1, ds: 1 },
  zh: { name: '사념의박치기', type: '에스퍼', cat: '물리', power: 80, acc: 90, pp: 15, ct: 1, ef: { t: 'fl', c: 20 } },
  lsc: { name: '빛의장막', type: '에스퍼', cat: '변화', power: 0, acc: 100, pp: 30, scr: 'LS' },
  ffl: { name: '크로스플레임', type: '불꽃', cat: '특수', power: 100, acc: 100, pp: 5 },
  ext: { name: '신통력', type: '에스퍼', cat: '특수', power: 80, acc: 100, pp: 20, ef: { t: 'fl', c: 10 } },
  rfl: { name: '리플렉터', type: '에스퍼', cat: '변화', power: 0, acc: 100, pp: 20, scr: 'RF' },
  geomancy: { name: '지오컨트롤', type: '페어리', cat: '변화', power: 0, acc: 100, pp: 10, up: { spa: 2, spd: 2, spe: 2 } },
  moonblast: { name: '문포스', type: '페어리', cat: '특수', power: 95, acc: 100, pp: 15, ef: { t: 'dn', s: 'spa', v: -1, c: 30 } },
  oblivionwing: { name: '데스윙', type: '비행', cat: '특수', power: 80, acc: 100, pp: 10, dr: 0.75 },
  thousandarrows: { name: '사우전드애로우', type: '땅', cat: '물리', power: 90, acc: 100, pp: 10, hitFly: 1 },
  coreenforcer: { name: '코어퍼니셔', type: '드래곤', cat: '특수', power: 100, acc: 100, pp: 10 },
  behemothblade: { name: '거수참', type: '강철', cat: '물리', power: 100, acc: 100, pp: 5, ct: 1, ds: 1 },
  behemothbash: { name: '거수탄', type: '강철', cat: '물리', power: 100, acc: 100, pp: 5, ct: 1, ds: 1 },
  playrough: { name: '치근거리기', type: '페어리', cat: '물리', power: 90, acc: 90, pp: 10, ct: 1, ds: 1, ef: { t: 'dn', s: 'atk', v: -1, c: 10 } },
  originpulse: { name: '근원의파동', type: '물', cat: '특수', power: 110, acc: 85, pp: 10, pl: 1 },
  precipiceblades: { name: '단애의칼', type: '땅', cat: '물리', power: 120, acc: 85, pp: 10 },
  dragonascent: { name: '화룡점정', type: '비행', cat: '물리', power: 120, acc: 100, pp: 5, ct: 1, ds: 1, sd: { def: -1, spd: -1 } },
  mistball: { name: '미스트볼', type: '에스퍼', cat: '특수', power: 95, acc: 100, pp: 10, ef: { t: 'dn', s: 'spa', v: -1, c: 50 } },
  lusterpurge: { name: '라스트퍼지', type: '에스퍼', cat: '특수', power: 95, acc: 100, pp: 10, ef: { t: 'dn', s: 'spd', v: -1, c: 50 } },
  ruination: { name: '카타스트로피', type: '악', cat: '특수', power: 0, acc: 90, pp: 10, halveHp: 1 },
  iciclecrash: { name: '고드름떨구기', type: '얼음', cat: '물리', power: 85, acc: 90, pp: 10, ef: { t: 'fl', c: 30 } },
  iceshard: { name: '얼음뭉치', type: '얼음', cat: '물리', power: 40, acc: 100, pp: 30, pr: 1, ds: 1 },
  sacredsword: { name: '성스러운검', type: '격투', cat: '물리', power: 90, acc: 100, pp: 15, ct: 1, ds: 1 },
  psystrike: { name: '사이코브레이크', type: '에스퍼', cat: '특수', power: 100, acc: 100, pp: 10, useDef: 1 },
  fireblast: { name: '불대문자', type: '불꽃', cat: '특수', power: 110, acc: 85, pp: 5, ef: { t: 'st', s: 'BRN', c: 10 } },
  overheat: { name: '오버히트', type: '불꽃', cat: '특수', power: 130, acc: 90, pp: 5, sd: { spa: -2 } },
  solarbeam: { name: '솔라빔', type: '풀', cat: '특수', power: 120, acc: 100, pp: 10, solar: 1 },
  leafstorm: { name: '리프스톰', type: '풀', cat: '특수', power: 130, acc: 90, pp: 5, sd: { spa: -2 } },
  dracometeor: { name: '용성군', type: '드래곤', cat: '특수', power: 130, acc: 90, pp: 5, sd: { spa: -2 } },
  freezedry: { name: '프리즈드라이', type: '얼음', cat: '특수', power: 70, acc: 100, pp: 20, freezeDry: 1, ef: { t: 'st', s: 'FRZ', c: 10 } },
  hex: { name: '병상첨병', type: '고스트', cat: '특수', power: 65, acc: 100, pp: 10, hex: 1 },
  bodypress: { name: '바디프레스', type: '격투', cat: '물리', power: 80, acc: 100, pp: 10, ct: 1, ds: 1, bodyPress: 1 },
  irondefense: { name: '철벽', type: '강철', cat: '변화', power: 0, acc: 100, pp: 15, up: { def: 2 } },
  bulkup: { name: '벌크업', type: '격투', cat: '변화', power: 0, acc: 100, pp: 20, up: { atk: 1, def: 1 } },
  shiftgear: { name: '기어체인지', type: '강철', cat: '변화', power: 0, acc: 100, pp: 10, up: { atk: 1, spe: 2 } },
  stealthrock: { name: '스텔스록', type: '바위', cat: '변화', power: 0, acc: 100, pp: 20, sr: 1 },
  taunt: { name: '도발', type: '악', cat: '변화', power: 0, acc: 100, pp: 20, taunt: 1 },
  haze: { name: '흑안개', type: '얼음', cat: '변화', power: 0, acc: 100, pp: 30, haze: 1 },
  auroraveil: { name: '오로라베일', type: '얼음', cat: '변화', power: 0, acc: 100, pp: 20, aurora: 1 },
  fakeout: { name: '속이다', type: '노말', cat: '물리', power: 40, acc: 100, pp: 10, ct: 1, ds: 1, pr: 3, fakeOut: 1 },
  suckerpunch: { name: '기습', type: '악', cat: '물리', power: 70, acc: 100, pp: 5, ct: 1, ds: 1, pr: 1, suckerPunch: 1 },
  knockoff: { name: '탁쳐서떨구기', type: '악', cat: '물리', power: 65, acc: 100, pp: 20, ct: 1, ds: 1, knockOff: 1 },
  wildcharge: { name: '와일드볼트', type: '전기', cat: '물리', power: 90, acc: 100, pp: 15, ct: 1, ds: 1, rc: 0.25 },
  icepunch: { name: '냉동펀치', type: '얼음', cat: '물리', power: 75, acc: 100, pp: 15, ct: 1, ds: 1, punch: 1, ef: { t: 'st', s: 'FRZ', c: 10 } },
  hypervoice: { name: '하이퍼보이스', type: '노말', cat: '특수', power: 90, acc: 100, pp: 10, sound: 1 },
  dragonenergy: { name: '드래곤에너지', type: '드래곤', cat: '특수', power: 150, acc: 100, pp: 5, hpScale: 1 },
  thundercage: { name: '썬더프리즌', type: '전기', cat: '특수', power: 80, acc: 90, pp: 15 },
  magmastorm: { name: '마그마스톰', type: '불꽃', cat: '특수', power: 100, acc: 85, pp: 5, ef: { t: 'st', s: 'BRN', c: 20 } },
  lunarblessing: { name: '초승달의기도', type: '에스퍼', cat: '변화', power: 0, acc: 100, pp: 10, hl: 0.5, healStatus: 1 },
  crushgrip: { name: '묵사발', type: '노말', cat: '물리', power: 120, acc: 100, pp: 5, ct: 1, ds: 1 },
  glaciate: { name: '얼어붙은 세계', type: '얼음', cat: '특수', power: 75, acc: 95, pp: 10, ef: { t: 'dn', s: 'spe', v: -1, c: 100 } },
  iceburn: { name: '콜드플레어', type: '얼음', cat: '특수', power: 140, acc: 90, pp: 5, ef: { t: 'st', s: 'BRN', c: 30 } },
  freezeshock: { name: '프리즈볼트', type: '얼음', cat: '물리', power: 140, acc: 90, pp: 5, ef: { t: 'st', s: 'PAR', c: 30 } },
  wickedblow: { name: '암흑강타', type: '악', cat: '물리', power: 75, acc: 100, pp: 5, ct: 1, ds: 1, ac: 1 },
  surgingstrikes: { name: '수류연타', type: '물', cat: '물리', power: 25, acc: 100, pp: 5, ct: 1, ds: 1, h3: 1, ac: 1 },
  vcreate: { name: 'V제너레이트', type: '불꽃', cat: '물리', power: 180, acc: 95, pp: 5, ct: 1, ds: 1, sd: { def: -1, spd: -1, spe: -1 } },
  judgment: { name: '심판의뭉치', type: '노말', cat: '특수', power: 100, acc: 100, pp: 10 },
  darkvoid: { name: '다크홀', type: '악', cat: '변화', power: 0, acc: 80, pp: 10, inf: 'SLP' },
  seedflare: { name: '시드플레어', type: '풀', cat: '특수', power: 120, acc: 85, pp: 5, ef: { t: 'dn', s: 'spd', v: -2, c: 40 } },
  plasmafists: { name: '플라즈마피스트', type: '전기', cat: '물리', power: 100, acc: 100, pp: 15, ct: 1, ds: 1, punch: 1 },
  spectralthief: { name: '섀도스틸', type: '고스트', cat: '물리', power: 90, acc: 100, pp: 10, ct: 1, ds: 1 },
  meteormash: { name: '코멧펀치', type: '강철', cat: '물리', power: 90, acc: 90, pp: 10, ct: 1, ds: 1, punch: 1, ef: { t: 'dn', s: 'def', v: -1, c: 20 } },
  pyroball: { name: '화염볼', type: '불꽃', cat: '물리', power: 120, acc: 90, pp: 5, ds: 1, ef: { t: 'st', s: 'BRN', c: 10 } },
  dragondarts: { name: '드래곤애로우', type: '드래곤', cat: '물리', power: 50, acc: 100, pp: 10, h2: 1 },
  technoblast: { name: '테크노버스터', type: '노말', cat: '특수', power: 120, acc: 100, pp: 5 },
  diamondstorm: { name: '다이아스톰', type: '바위', cat: '물리', power: 100, acc: 95, pp: 5, ef: { t: 'dn', s: 'def', v: -1, c: 30 } },
  secretsword: { name: '신비의칼', type: '격투', cat: '특수', power: 85, acc: 100, pp: 10, useDef: 1 },
  doomdesire: { name: '파멸의소원', type: '강철', cat: '특수', power: 140, acc: 100, pp: 5 },
  psychoboost: { name: '사이코부스트', type: '에스퍼', cat: '특수', power: 140, acc: 90, pp: 5, sd: { spa: -2 } },
  bravebird: { name: '브레이브버드', type: '비행', cat: '물리', power: 120, acc: 100, pp: 15, ct: 1, ds: 1, rc: 1 / 3 },
  bulletpunch: { name: '불릿펀치', type: '강철', cat: '물리', power: 40, acc: 100, pp: 30, ct: 1, ds: 1, pr: 1, punch: 1 },
  snipeshot: { name: '노려맞히기', type: '물', cat: '특수', power: 80, acc: 100, pp: 15, hc: 1 },
  drumbeating: { name: '드럼어택', type: '풀', cat: '물리', power: 80, acc: 100, pp: 10, ef: { t: 'dn', s: 'spe', v: -1, c: 100 } },
  shadowclaw: { name: '섀도클로', type: '고스트', cat: '물리', power: 70, acc: 100, pp: 15, ct: 1, ds: 1, hc: 1 },
  tailglow: { name: '반딧불', type: '벌레', cat: '변화', power: 0, acc: 100, pp: 20, up: { spa: 3 } },
  powerwhip: { name: '파워휩', type: '풀', cat: '물리', power: 120, acc: 85, pp: 10, ct: 1, ds: 1 },
  gunkshot: { name: '더스트슈트', type: '독', cat: '물리', power: 120, acc: 80, pp: 5, ef: { t: 'st', s: 'PSN', c: 30 } },
  sparklingaria: { name: '물거품아리아', type: '물', cat: '특수', power: 90, acc: 100, pp: 10, sound: 1 },
  torchsong: { name: '플레어송', type: '불꽃', cat: '특수', power: 80, acc: 100, pp: 10, sound: 1, selfUp: { spa: 1 } },
  kingsshield: { name: '킹실드', type: '강철', cat: '변화', power: 0, acc: 100, pp: 10, pr: 4, protect: 'KINGS_SHIELD' },
  protect: { name: '방어', type: '노말', cat: '변화', power: 0, acc: 100, pp: 10, pr: 4, protect: 'PROTECT' },
  banefulbunker: { name: '토치카', type: '독', cat: '변화', power: 0, acc: 100, pp: 10, pr: 4, protect: 'BANEFUL_BUNKER' },
  blazekick: { name: '블레이즈킥', type: '불꽃', cat: '물리', power: 85, acc: 90, pp: 10, ct: 1, ds: 1, hc: 1, ef: { t: 'st', s: 'BRN', c: 10 } },
  returnmove: { name: '은혜갚기', type: '노말', cat: '물리', power: 102, acc: 100, pp: 20, ct: 1, ds: 1 },
  highjumpkick: { name: '무릎차기', type: '격투', cat: '물리', power: 130, acc: 90, pp: 10, ct: 1, ds: 1 },
  cut: { name: '풀베기', type: '노말', cat: '물리', power: 50, acc: 95, pp: 30, ct: 1, ds: 1 },
  doubleteam: { name: '그림자분신', type: '노말', cat: '변화', power: 0, acc: 100, pp: 15, evaUp: 1 },
  aerialace: { name: '제비반환', type: '비행', cat: '물리', power: 60, acc: 999, pp: 20, ct: 1, ds: 1 },
};

export const mkMove = (key: keyof typeof MOVES): Move => ({
  ...MOVES[key],
  cp: MOVES[key].pp,
});

export const calcHp = (b: number): number => Math.floor(((2 * b + 52) * 50) / 100) + 60;
export const calcStat = (b: number): number => Math.floor(((2 * b + 52) * 50) / 100) + 5;

export const applyAshGreninjaTransform = (mon: Pokemon): void => {
  mon.id = 10117;
  mon.sd = 'greninja-ash';
  mon.nm = '지우개굴닌자';
  mon.sc = 1.02;
  mon.st.atk = calcStat(153);
  mon.st.spa = calcStat(103);
  mon.st.spe = calcStat(132);
  (['atk', 'def', 'spd', 'spe'] as StatKey[]).forEach((k) => {
    mon.stg[k] = Math.min(6, mon.stg[k] + 2);
  });
  const oldWsh = mon.mv.find((x) => x.name === '물수리검');
  const wshMove = mkMove('wsh');
  wshMove.power = 20;
  wshMove.ash = 1;
  if (oldWsh) {
    wshMove.cp = Math.min(wshMove.pp, Math.max(0, oldWsh.cp));
  }
  mon.mv = [wshMove, mkMove('cut'), mkMove('doubleteam'), mkMove('aerialace')];
};

interface MakeMonOpts {
  formLabel?: string;
  sc?: number;
  dm?: 'dot-n' | 'dot-f' | 'dot-e' | 'dot-h';
  lb?: number | boolean;
  gk?: GimmickKind;
  tt?: PokemonType;
  cMX?: number | boolean;
  cMG?: number | boolean;
  cMB?: number | boolean;
  cTZ?: number | boolean;
  cTR?: number | boolean;
  shadow?: boolean;
  cMMX?: number | boolean;
  canReviveMMY?: number | boolean;
  heroForm?: 'ZACIAN' | 'ZAMAZENTA';
  swarmChange?: boolean;
  battleBond?: boolean;
  ms?: number | boolean;
  sg?: number | boolean;
  bonusHp?: number;
}

export const mk = (
  id: number,
  sd: string,
  nm: string,
  tp: PokemonType[],
  bs: [number, number, number, number, number, number],
  mv: string[],
  em: string,
  o: MakeMonOpts = {}
): Pokemon => {
  const mh = calcHp(bs[0]) + (o.bonusHp ?? 0);
  return {
    id,
    sd,
    nm,
    formLabel: o.formLabel,
    sc: o.sc || 1,
    dm: o.dm || 'dot-h',
    tp: [...tp],
    ot: [...tp],
    em,
    lb: !!o.lb,
    gk: o.gk || 0,
    tt: o.tt || 0,
    tera: 0,
    ash: 0,
    battleBond: !!o.battleBond,
    mY: 0,
    mD: 0,
    mS: 0,
    mLop: 0,
    cMX: !!o.cMX,
    mX: 0,
    cMG: !!o.cMG,
    mG: 0,
    cMB: !!o.cMB,
    mB: 0,
    cTZ: !!o.cTZ,
    cTR: !!o.cTR,
    shadow: !!o.shadow,
    cMMX: !!o.cMMX,
    mMX: 0,
    canReviveMMY: !!o.canReviveMMY,
    mMY: 0,
    heroForm: o.heroForm,
    heroTransformed: false,
    swarmChange: !!o.swarmChange,
    zygarde100: false,
    primal: false,
    mRay: false,
    mLati: false,
    kyuremForm: undefined,
    fusedPartner: undefined,
    tc: 0,
    ml: 0,
    ms: !!o.ms,
    lr: 0,
    sg: !!o.sg,
    copiedAbility: undefined,
    disguiseBroken: false,
    flashFireBoosted: false,
    liberoUsed: false,
    entryBoostDone: false,
    bladeForm: false,
    protectKind: 0,
    protectConsecutive: 0,
    illusionTarget: undefined,
    maxHp: mh,
    hp: mh,
    st: {
      atk: calcStat(bs[1]),
      def: calcStat(bs[2]),
      spa: calcStat(bs[3]),
      spd: calcStat(bs[4]),
      spe: calcStat(bs[5]),
    },
    stg: { atk: 0, def: 0, spa: 0, spd: 0, spe: 0 },
    eva: 0,
    sts: 0,
    slp: 0,
    tox: 0,
    cf: 0,
    seed: 0,
    ouc: 0,
    mv: mv.map((k) => ({ ...MOVES[k], cp: MOVES[k].pp })),
  };
};

export const pickRandomIndex = (length: number): number => {
  if (length <= 1) return 0;
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const buf = new Uint32Array(1);
    crypto.getRandomValues(buf);
    return buf[0] % length;
  }
  return Math.floor(Math.random() * length);
};

// Low Legendary Pools (shared between encounter draft & battle reset)
export const LOW_LEGENDARY_FACTORIES: Record<number, () => Pokemon> = {
  // Group 1: 팔데아 사흉수 (총지엔 · 파오젠 · 딩루 · 위유이 - 테라스탈)
  1001: () =>
    mk(1001, 'wochien', '총지엔', ['악', '풀'], [85, 85, 100, 95, 135, 70], ['ruination', 'gd', 'ls', 'knockoff'], '🐌', {
      formLabel: '테라스탈 가능',
      gk: 'TERA',
      tt: '풀',
      sc: 1.35,
      dm: 'dot-h',
    }),
  1002: () =>
    mk(1002, 'chienpao', '파오젠', ['악', '얼음'], [80, 120, 80, 90, 65, 135], ['iciclecrash', 'suckerpunch', 'iceshard', 'sacredsword'], '🐆', {
      formLabel: '테라스탈 가능',
      gk: 'TERA',
      tt: '얼음',
      sc: 1.33,
      dm: 'dot-n',
    }),
  1003: () =>
    mk(1003, 'tinglu', '딩루', ['악', '땅'], [155, 110, 125, 55, 80, 45], ['ruination', 'eq', 'stealthrock', 'ih'], '🦌', {
      formLabel: '테라스탈 가능',
      gk: 'TERA',
      tt: '땅',
      sc: 1.46,
      dm: 'dot-h',
    }),
  1004: () =>
    mk(1004, 'chiyu', '위유이', ['악', '불꽃'], [55, 80, 80, 135, 120, 100], ['overheat', 'fl', 'dp', 'psy'], '🐠', {
      formLabel: '테라스탈 가능',
      gk: 'TERA',
      tt: '불꽃',
      sc: 1.25,
      dm: 'dot-f',
    }),
  // Group 2: 삼신(영물폼) - 토네로스 · 랜드로스 · 볼트로스
  10019: () =>
    mk(10019, 'tornadus-therian', '토네로스', ['비행'], [79, 100, 80, 110, 90, 121], ['hr', 'hw', 'fbl', 'taunt'], '🌪️', {
      formLabel: '영물폼',
      gk: 'TERA',
      tt: '비행',
      sc: 1.38,
      dm: 'dot-f',
    }),
  641: () => LOW_LEGENDARY_FACTORIES[10019](),
  10021: () =>
    mk(10021, 'landorus-therian', '랜드로스', ['땅', '비행'], [89, 145, 90, 105, 80, 91], ['eq', 'se', 'knockoff', 'stealthrock'], '🏜️', {
      formLabel: '영물폼',
      gk: 'TERA',
      tt: '땅',
      sc: 1.4,
      dm: 'dot-f',
    }),
  645: () => LOW_LEGENDARY_FACTORIES[10021](),
  10020: () =>
    mk(10020, 'thundurus-therian', '볼트로스', ['전기', '비행'], [79, 105, 70, 145, 80, 101], ['tbolt', 'fbl', 'np', 'twave'], '🌩️', {
      formLabel: '영물폼',
      gk: 'TERA',
      tt: '전기',
      sc: 1.38,
      dm: 'dot-f',
    }),
  642: () => LOW_LEGENDARY_FACTORIES[10020](),
  // Group 3: 관동 전설의 새 (프리져 · 파이어 · 썬더)
  144: () =>
    mk(144, 'articuno', '프리져', ['얼음', '비행'], [90, 85, 100, 95, 125, 85], ['freezedry', 'hr', 'roost', 'cm'], '❄️', {
      gk: 'TERA',
      tt: '얼음',
      sc: 1.4,
      dm: 'dot-f',
    }),
  146: () =>
    mk(146, 'moltres', '파이어', ['불꽃', '비행'], [90, 100, 90, 125, 85, 90], ['fl', 'hr', 'roost', 'wow'], '🔥', {
      gk: 'TERA',
      tt: '불꽃',
      sc: 1.4,
      dm: 'dot-f',
    }),
  145: () =>
    mk(145, 'zapdos', '썬더', ['전기', '비행'], [90, 90, 85, 125, 90, 100], ['tbolt', 'hr', 'hw', 'roost'], '⚡', {
      gk: 'TERA',
      tt: '전기',
      sc: 1.4,
      dm: 'dot-f',
    }),
  // Group 4: 호연 삼거인 (레지락 · 레지아이스 · 레지스틸)
  377: () =>
    mk(377, 'regirock', '레지락', ['바위'], [80, 100, 200, 50, 100, 50], ['se', 'bodypress', 'eq', 'stealthrock'], '🪨', {
      formLabel: '테라스탈 가능',
      gk: 'TERA',
      tt: '바위',
      sc: 1.38,
      dm: 'dot-h',
    }),
  378: () =>
    mk(378, 'regice', '레지아이스', ['얼음'], [80, 50, 100, 100, 200, 50], ['ib', 'tbolt', 'fbl', 'rp'], '🧊', {
      formLabel: '테라스탈 가능',
      gk: 'TERA',
      tt: '얼음',
      sc: 1.38,
      dm: 'dot-f',
    }),
  379: () =>
    mk(379, 'registeel', '레지스틸', ['강철'], [80, 75, 150, 75, 150, 50], ['bodypress', 'irondefense', 'ih', 'tox'], '🤖', {
      formLabel: '테라스탈 가능',
      gk: 'TERA',
      tt: '강철',
      sc: 1.38,
      dm: 'dot-h',
    }),
  // Group 5: 가라르 새로운 거인 (레지드라고 · 레지에레키)
  895: () =>
    mk(895, 'regidrago', '레지드라고', ['드래곤'], [200, 100, 50, 100, 50, 80], ['dragonenergy', 'drp', 'ep', 'dd'], '🐲', {
      formLabel: '테라스탈 가능',
      gk: 'TERA',
      tt: '드래곤',
      sc: 1.42,
      dm: 'dot-f',
    }),
  894: () =>
    mk(894, 'regieleki', '레지에레키', ['전기'], [80, 100, 50, 100, 50, 200], ['thundercage', 'tbolt', 'es', 'lsc'], '⚡', {
      formLabel: '테라스탈 가능',
      gk: 'TERA',
      tt: '전기',
      sc: 1.36,
      dm: 'dot-f',
    }),
  // Group 6: 가라르 무술의 전설 (우라오스 일격의 태세 · 연격의 태세)
  892: () =>
    mk(892, 'urshifu', '우라오스(일격)', ['격투', '악'], [100, 130, 100, 63, 60, 97], ['wickedblow', 'cc', 'suckerpunch', 'sd'], '🥋', {
      formLabel: '일격의 태세 · 테라스탈 가능',
      gk: 'TERA',
      tt: '악',
      sc: 1.38,
      dm: 'dot-h',
    }),
  10191: () =>
    mk(10191, 'urshifu-rapidstrike', '우라오스(연격)', ['격투', '물'], [100, 130, 100, 63, 60, 97], ['surgingstrikes', 'cc', 'aj', 'sd'], '🌊', {
      formLabel: '연격의 태세 · 테라스탈 가능',
      gk: 'TERA',
      tt: '물',
      sc: 1.38,
      dm: 'dot-n',
    }),
  // Group 7: 소원·바다·숲의 환상 (지라치 · 마나피 · 세레비)
  385: () =>
    mk(385, 'jirachi', '지라치', ['강철', '에스퍼'], [100, 100, 100, 100, 100, 100], ['doomdesire', 'ih', 'psy', 'cm'], '🌟', {
      formLabel: '환상 · 하늘의은총 · 테라스탈 가능',
      gk: 'TERA',
      tt: '강철',
      sg: 1,
      sc: 1.06,
      dm: 'dot-f',
    }),
  490: () =>
    mk(490, 'manaphy', '마나피', ['물'], [100, 100, 100, 100, 100, 100], ['tailglow', 'surf', 'ib', 'eb'], '💧', {
      formLabel: '환상 · 테라스탈 가능',
      gk: 'TERA',
      tt: '물',
      sc: 1.04,
      dm: 'dot-f',
    }),
  251: () =>
    mk(251, 'celebi', '세레비', ['에스퍼', '풀'], [100, 100, 100, 100, 100, 100], ['leafstorm', 'psy', 'ep', 'rec'], '🌱', {
      formLabel: '환상 · 테라스탈 가능',
      gk: 'TERA',
      tt: '풀',
      sc: 1.04,
      dm: 'dot-f',
    }),
};

export const REGIGIGAS_ID = 486;
export const REGI_SERIES_IDS = new Set([377, 378, 379, 894, 895]);

export const SUB_LEGENDARY_STAR_COST = 2;

export const SUB_LEGENDARY_IDS: readonly number[] = [
  1001, 1002, 1003, 1004,
  10019, 10021, 10020,
  144, 146, 145,
  377, 378, 379, 895, 894,
  892, 10191,
  385, 490, 251,
];

export const SHINY_RATE = 1 / 20;

export const rollShiny = <T extends Pokemon>(mon: T): T => {
  if (Math.random() < SHINY_RATE) {
    mon.shiny = true;
  }
  return mon;
};

export const createGuaranteedSubLegendaryList = (): Pokemon[] =>
  SUB_LEGENDARY_IDS.map((id) => rollShiny(LOW_LEGENDARY_FACTORIES[id]()));

export const CANONICAL_SPECIES_ID: Record<number, number> = {
  10117: 658, // 지우개굴닌자 -> 개굴닌자
  10035: 6,   // 메가리자몽Y -> 리자몽
  10281: 149, // 메가망나뇽 -> 망나뇽
  10065: 254, // 메가나무킹 -> 나무킹
  10188: 888, // 검왕 자시안 -> 자시안
  10189: 889, // 방패왕 자마젠타 -> 자마젠타
  10120: 718, // 100% 지가르데 -> 지가르데
  10077: 382, // 원시가이오가 -> 가이오가
  10078: 383, // 원시그란돈 -> 그란돈
  10079: 384, // 메가레쿠쟈 -> 레쿠쟈
  10062: 380, // 메가라티아스 -> 라티아스
  10063: 381, // 메가라티오스 -> 라티오스
  10022: 646, // 블랙큐레무 -> 큐레무
  10023: 646, // 화이트큐레무 -> 큐레무
  10245: 483, // 디아루가(오리진폼) -> 디아루가
  10246: 484, // 펄기아(오리진폼) -> 펄기아
  10007: 487, // 기라티나(오리진폼) -> 기라티나
};

export const getCanonicalSpeciesId = (id: number): number =>
  CANONICAL_SPECIES_ID[id] ?? id;

export const getPartySpeciesIdSet = (team: Pokemon[]): Set<number> => {
  const owned = new Set<number>();
  for (const m of team) {
    owned.add(m.id);
    owned.add(getCanonicalSpeciesId(m.id));
    if (m.fusedPartner) {
      owned.add(m.fusedPartner.id);
      owned.add(getCanonicalSpeciesId(m.fusedPartner.id));
    }
  }
  return owned;
};

const LOW_LEGENDARY_GROUP_MEMBERS: Record<number, number[]> = {
  1: [1001, 1002, 1003, 1004],
  2: [10019, 10021, 10020],
  3: [144, 146, 145],
  4: [377, 378, 379],
  5: [895, 894],
  6: [892, 10191],
  7: [385, 490, 251],
};

// Legendary Pools (Green / Red)
export const createRandomLegendaryGroup = (
  excludeIds: number[] = [],
  partyTeam: Pokemon[] = []
): LegendaryGroup => {
  const owned = getPartySpeciesIdSet(partyTeam);
  const allIds = [1, 2, 3, 4, 5, 6, 7];
  const validIds = allIds.filter((gid) =>
    LOW_LEGENDARY_GROUP_MEMBERS[gid].some((id) => !owned.has(getCanonicalSpeciesId(id)))
  );
  const unexcluded = validIds.filter((gid) => !excludeIds.includes(gid));
  const poolIds = unexcluded.length > 0 ? unexcluded : validIds.length > 0 ? validIds : allIds;
  const chosenId = poolIds[pickRandomIndex(poolIds.length)];
  if (chosenId === 1) {
    return {
      id: 1,
      title: '팔데아 재앙의 사흉수',
      subtitle: '총지엔 · 파오젠 · 딩루 · 위유이 (테라스탈 기믹) 중 1마리를 영입할 수 있습니다.',
      mons: [
        rollShiny(LOW_LEGENDARY_FACTORIES[1001]()),
        rollShiny(LOW_LEGENDARY_FACTORIES[1002]()),
        rollShiny(LOW_LEGENDARY_FACTORIES[1003]()),
        rollShiny(LOW_LEGENDARY_FACTORIES[1004]()),
      ],
    };
  }
  if (chosenId === 2) {
    return {
      id: 2,
      title: '하나지방 바람·대지·번개의 화신 (영물폼)',
      subtitle: '토네로스 · 랜드로스 · 볼트로스 (영물폼) 중 1마리를 영입할 수 있습니다.',
      mons: [
        rollShiny(LOW_LEGENDARY_FACTORIES[10019]()),
        rollShiny(LOW_LEGENDARY_FACTORIES[10021]()),
        rollShiny(LOW_LEGENDARY_FACTORIES[10020]()),
      ],
    };
  }
  if (chosenId === 3) {
    return {
      id: 3,
      title: '관동지방 전설의 새 트리오',
      subtitle: '프리져 · 파이어 · 썬더 중 1마리를 영입할 수 있습니다.',
      mons: [
        rollShiny(LOW_LEGENDARY_FACTORIES[144]()),
        rollShiny(LOW_LEGENDARY_FACTORIES[146]()),
        rollShiny(LOW_LEGENDARY_FACTORIES[145]()),
      ],
    };
  }
  if (chosenId === 4) {
    return {
      id: 4,
      title: '호연지방 태고의 삼거인',
      subtitle: '레지락 · 레지아이스 · 레지스틸 중 1마리를 영입할 수 있습니다.',
      mons: [
        rollShiny(LOW_LEGENDARY_FACTORIES[377]()),
        rollShiny(LOW_LEGENDARY_FACTORIES[378]()),
        rollShiny(LOW_LEGENDARY_FACTORIES[379]()),
      ],
    };
  }
  if (chosenId === 5) {
    return {
      id: 5,
      title: '가라르 왕관설원의 새로운 거인',
      subtitle: '레지드라고 · 레지에레키 중 1마리를 영입할 수 있습니다.',
      mons: [
        rollShiny(LOW_LEGENDARY_FACTORIES[895]()),
        rollShiny(LOW_LEGENDARY_FACTORIES[894]()),
      ],
    };
  }
  if (chosenId === 6) {
    return {
      id: 6,
      title: '가라르 갑옷섬 무술의 전설 (우라오스)',
      subtitle: '우라오스 일격의 태세 · 우라오스 연격의 태세 (테라스탈 기믹) 중 1마리를 영입할 수 있습니다.',
      mons: [
        rollShiny(LOW_LEGENDARY_FACTORIES[892]()),
        rollShiny(LOW_LEGENDARY_FACTORIES[10191]()),
      ],
    };
  }
  return {
    id: 7,
    title: '시공과 별·바다의 환상 (지라치 · 마나피 · 세레비)',
    subtitle: '지라치(하늘의은총) · 마나피(반딧불) · 세레비 중 1마리를 영입할 수 있습니다.',
    mons: [
      rollShiny(LOW_LEGENDARY_FACTORIES[385]()),
      rollShiny(LOW_LEGENDARY_FACTORIES[490]()),
      rollShiny(LOW_LEGENDARY_FACTORIES[251]()),
    ],
  };
};

// High-Tier Legendary Pools (After Cynthia & After N)
export const HIGH_LEGENDARY_FACTORIES: Record<number, () => Pokemon> = {
  // Group 1: 칼로스 전설 (제르네아스 · 이벨타르 · 지가르데 50%)
  716: () =>
    mk(716, 'xerneas', '제르네아스', ['페어리'], [126, 131, 95, 131, 98, 99], ['geomancy', 'moonblast', 'fbl', 'tbolt'], '🦌', {
      formLabel: '테라스탈 가능',
      gk: 'TERA',
      tt: '페어리',
      sc: 1.46,
      dm: 'dot-n',
    }),
  717: () =>
    mk(717, 'yveltal', '이벨타르', ['악', '비행'], [126, 131, 95, 131, 98, 99], ['oblivionwing', 'dp', 'hw', 'suckerpunch'], '🦅', {
      formLabel: '테라스탈 가능',
      gk: 'TERA',
      tt: '악',
      sc: 1.48,
      dm: 'dot-f',
    }),
  718: () =>
    mk(718, 'zygarde', '지가르데', ['드래곤', '땅'], [108, 100, 121, 81, 95, 95], ['thousandarrows', 'coreenforcer', 'es', 'dd'], '🧬', {
      formLabel: '특성 스웜체인지 (HP 50%↓ 변신)',
      swarmChange: true,
      sc: 1.43,
      dm: 'dot-h',
    }),
  10120: () => HIGH_LEGENDARY_FACTORIES[718](),

  // Group 2: 가라르 영웅 (자시안 · 자마젠타 - 1킬 후 검왕/방패왕 변신)
  888: () =>
    mk(888, 'zacian', '자시안', ['페어리'], [92, 120, 115, 80, 115, 138], ['behemothblade', 'playrough', 'cc', 'sd'], '⚔️', {
      formLabel: '1킬 후 검왕 변신',
      heroForm: 'ZACIAN',
      sc: 1.4,
      dm: 'dot-n',
    }),
  10188: () => HIGH_LEGENDARY_FACTORIES[888](),
  889: () =>
    mk(889, 'zamazenta', '자마젠타', ['격투'], [92, 120, 115, 80, 115, 138], ['behemothbash', 'irondefense', 'bodypress', 'cc'], '🛡️', {
      formLabel: '1킬 후 방패왕 변신',
      heroForm: 'ZAMAZENTA',
      sc: 1.4,
      dm: 'dot-h',
    }),
  10189: () => HIGH_LEGENDARY_FACTORIES[889](),

  // Group 3: 호연 초고대 전설 (가이오가 · 그란돈 · 레쿠쟈)
  382: () =>
    mk(382, 'kyogre', '가이오가', ['물'], [100, 100, 90, 150, 140, 90], ['originpulse', 'thnd', 'ib', 'cm'], '🐳', {
      formLabel: '원시회귀 가능',
      gk: 'PKYOGRE',
      sc: 1.48,
      dm: 'dot-f',
    }),
  10077: () => HIGH_LEGENDARY_FACTORIES[382](),
  383: () =>
    mk(383, 'groudon', '그란돈', ['땅'], [100, 150, 140, 100, 90, 90], ['precipiceblades', 'fb', 'se', 'sd'], '🌋', {
      formLabel: '원시회귀 가능',
      gk: 'PGROUDON',
      sc: 1.51,
      dm: 'dot-h',
    }),
  10078: () => HIGH_LEGENDARY_FACTORIES[383](),
  384: () =>
    mk(384, 'rayquaza', '레쿠쟈', ['드래곤', '비행'], [105, 150, 90, 150, 90, 95], ['dragonascent', 'dd', 'eq', 'es'], '🐉', {
      formLabel: '메가진화 가능',
      gk: 'MRAY',
      sc: 1.51,
      dm: 'dot-f',
    }),
  10079: () => HIGH_LEGENDARY_FACTORIES[384](),

  // Group 4: 라티아스 · 라티오스 (전용기 공명 메가진화)
  380: () =>
    mk(380, 'latias', '라티아스', ['드래곤', '에스퍼'], [80, 80, 90, 110, 130, 110], ['mistball', 'drp', 'cm', 'rec'], '💖', {
      formLabel: '전용기 3회 공명 메가진화',
      gk: 0,
      sc: 1.35,
      dm: 'dot-f',
    }),
  10062: () => HIGH_LEGENDARY_FACTORIES[380](),
  381: () =>
    mk(381, 'latios', '라티오스', ['드래곤', '에스퍼'], [80, 90, 80, 130, 110, 110], ['lusterpurge', 'dracometeor', 'au', 'rec'], '💙', {
      formLabel: '전용기 3회 공명 메가진화',
      gk: 0,
      sc: 1.38,
      dm: 'dot-f',
    }),
  10063: () => HIGH_LEGENDARY_FACTORIES[381](),

  // Group 5: 신오지방 시공의 전설 (펄기아 · 디아루가 · 기라티나 - 테라스탈)
  484: () =>
    mk(484, 'palkia', '펄기아', ['물', '드래곤'], [90, 120, 100, 150, 120, 100], ['spacialrend', 'hpump', 'tbolt', 'fl'], '🌊', {
      formLabel: '어나더폼',
      gk: 'TERA',
      tt: '물',
      sc: 1.46,
      dm: 'dot-n',
    }),
  483: () =>
    mk(483, 'dialga', '디아루가', ['강철', '드래곤'], [100, 120, 120, 150, 100, 90], ['roaroftime', 'fcan', 'ep', 'fl'], '⏳', {
      formLabel: '어나더폼',
      gk: 'TERA',
      tt: '강철',
      sc: 1.46,
      dm: 'dot-h',
    }),
  487: () =>
    mk(487, 'giratina', '기라티나', ['고스트', '드래곤'], [150, 100, 120, 100, 120, 90], ['hex', 'drp', 'wow', 'cm'], '👁️', {
      formLabel: '어나더폼',
      gk: 'TERA',
      tt: '고스트',
      sc: 1.48,
      dm: 'dot-h',
    }),

  // Group 6: 신오 거인과 화산·초승달의 전설 (레지기가스 · 히드런 · 크레세리아)
  486: () =>
    mk(486, 'regigigas', '레지기가스', ['노말'], [110, 160, 110, 80, 110, 100], ['crushgrip', 'eq', 'knockoff', 'icepunch'], '🗿', {
      formLabel: '슬로스타트 해제 · 테라스탈 가능',
      gk: 'TERA',
      tt: '노말',
      sc: 1.5,
      dm: 'dot-h',
    }),
  485: () =>
    mk(485, 'heatran', '히드런', ['불꽃', '강철'], [91, 90, 106, 130, 106, 77], ['magmastorm', 'fcan', 'ep', 'stealthrock'], '🌋', {
      formLabel: '테라스탈 가능',
      gk: 'TERA',
      tt: '불꽃',
      sc: 1.38,
      dm: 'dot-h',
    }),
  488: () =>
    mk(488, 'cresselia', '크레세리아', ['에스퍼'], [120, 70, 120, 75, 130, 85], ['psy', 'moonblast', 'lunarblessing', 'cm'], '🌙', {
      formLabel: '테라스탈 가능',
      gk: 'TERA',
      tt: '에스퍼',
      sc: 1.42,
      dm: 'dot-f',
    }),

  // Group 7: 하나지방 진실·이상·경계의 전설 (레시라무 · 제크로무 · 큐레무)
  643: () =>
    mk(643, 'reshiram', '레시라무', ['드래곤', '불꽃'], [100, 120, 100, 150, 120, 90], ['ffl', 'dracometeor', 'ep', 'roost'], '🔥', {
      formLabel: '테라스탈 가능',
      gk: 'TERA',
      tt: '불꽃',
      sc: 1.51,
      dm: 'dot-f',
    }),
  644: () =>
    mk(644, 'zekrom', '제크로무', ['드래곤', '전기'], [100, 150, 120, 120, 100, 90], ['fblt', 'ou', 'se', 'dd'], '⚡', {
      formLabel: '테라스탈 가능',
      gk: 'TERA',
      tt: '전기',
      sc: 1.51,
      dm: 'dot-f',
    }),
  646: () =>
    mk(646, 'kyurem', '큐레무', ['드래곤', '얼음'], [125, 130, 90, 130, 90, 95], ['glaciate', 'dracometeor', 'ep', 'freezedry'], '❄️', {
      formLabel: '테라스탈 · 합체 가능',
      gk: 'TERA',
      tt: '얼음',
      sc: 1.48,
      dm: 'dot-h',
    }),
  10022: () => HIGH_LEGENDARY_FACTORIES[646](),
  10023: () => HIGH_LEGENDARY_FACTORIES[646](),

  // Group 8: 신오 달과 꿈의 듀오 (크레세리아 · 다크라이)
  491: () =>
    mk(491, 'darkrai', '다크라이', ['악'], [70, 90, 90, 135, 90, 125], ['darkvoid', 'dp', 'fbl', 'np'], '🌑', {
      formLabel: '테라스탈 가능',
      gk: 'TERA',
      tt: '악',
      sc: 1.38,
      dm: 'dot-f',
    }),
};

export interface ArceusPlateInfo {
  type: PokemonType;
  plateName: string;
  spriteSlug: string;
  desc: string;
}

export const ARCEUS_PLATES: ArceusPlateInfo[] = [
  { type: '노말', plateName: '기본 (플레이트 미장착)', spriteSlug: 'arceus', desc: '태초의 창조신 기본 노말 타입' },
  { type: '불꽃', plateName: '불구슬플레이트', spriteSlug: 'arceus-fire', desc: '작열하는 불꽃을 두른 창조의 석판' },
  { type: '물', plateName: '물방울플레이트', spriteSlug: 'arceus-water', desc: '끝없는 바다의 기운이 깃든 석판' },
  { type: '풀', plateName: '초록플레이트', spriteSlug: 'arceus-grass', desc: '생명의 신록이 담긴 창조의 석판' },
  { type: '전기', plateName: '우뢰플레이트', spriteSlug: 'arceus-electric', desc: '천둥과 번개를 부르는 황금 석판' },
  { type: '얼음', plateName: '고드름플레이트', spriteSlug: 'arceus-ice', desc: '만년설의 냉기가 서린 창조의 석판' },
  { type: '격투', plateName: '주먹플레이트', spriteSlug: 'arceus-fighting', desc: '강인한 투지가 담긴 창조의 석판' },
  { type: '독', plateName: '맹독플레이트', spriteSlug: 'arceus-poison', desc: '치명적인 독안개가 감도는 석판' },
  { type: '땅', plateName: '대지플레이트', spriteSlug: 'arceus-ground', desc: '대륙을 뒤흔드는 대지의 석판' },
  { type: '비행', plateName: '푸른하늘플레이트', spriteSlug: 'arceus-flying', desc: '창공을 가르는 바람의 석판' },
  { type: '에스퍼', plateName: '이상한플레이트', spriteSlug: 'arceus-psychic', desc: '신비로운 초능력이 깃든 석판' },
  { type: '벌레', plateName: '비단벌레플레이트', spriteSlug: 'arceus-bug', desc: '숲의 생체 에너지가 담긴 석판' },
  { type: '바위', plateName: '암석플레이트', spriteSlug: 'arceus-rock', desc: '굳건한 태고의 암반이 깃든 석판' },
  { type: '고스트', plateName: '원령플레이트', spriteSlug: 'arceus-ghost', desc: '영혼의 이면과 맞닿은 석판' },
  { type: '드래곤', plateName: '용의플레이트', spriteSlug: 'arceus-dragon', desc: '용신의 초월적 힘이 담긴 석판' },
  { type: '악', plateName: '공포플레이트', spriteSlug: 'arceus-dark', desc: '칠흑의 어둠을 머금은 석판' },
  { type: '강철', plateName: '강철플레이트', spriteSlug: 'arceus-steel', desc: '강철의 견고함이 깃든 석판' },
  { type: '페어리', plateName: '정령플레이트', spriteSlug: 'arceus-fairy', desc: '신성한 별빛 요정의 힘이 담긴 석판' },
];

export const getArceusPlateInfo = (type: PokemonType): ArceusPlateInfo =>
  ARCEUS_PLATES.find((p) => p.type === type) ?? ARCEUS_PLATES[0];

export const createArceus = (): Pokemon =>
  mk(493, 'arceus', '아르세우스', ['노말'], [120, 120, 120, 120, 120, 120], ['judgment', 'es', 'eq', 'rec'], '☀️', {
    formLabel: '창조신 · 체력+150 · 멀티타입 플레이트',
    gk: 'PLATE',
    bonusHp: 150,
    sc: 1.54,
    dm: 'dot-n',
  });

export const ORIGIN_TRIO_FACTORIES: Record<number, () => Pokemon> = {
  10245: () =>
    mk(10245, 'dialga-origin', '디아루가(오리진폼)', ['강철', '드래곤'], [100, 100, 120, 150, 120, 90], ['roaroftime', 'fcan', 'ep', 'fl'], '⏳', {
      formLabel: '오리진폼 · 테라스탈 가능',
      gk: 'TERA',
      tt: '강철',
      sc: 1.54,
      dm: 'dot-h',
    }),
  10246: () =>
    mk(10246, 'palkia-origin', '펄기아(오리진폼)', ['물', '드래곤'], [90, 100, 100, 150, 120, 120], ['spacialrend', 'hpump', 'tbolt', 'fl'], '🌊', {
      formLabel: '오리진폼 · 테라스탈 가능',
      gk: 'TERA',
      tt: '물',
      sc: 1.54,
      dm: 'dot-n',
    }),
  10007: () =>
    mk(10007, 'giratina-origin', '기라티나(오리진폼)', ['고스트', '드래곤'], [150, 120, 100, 120, 100, 90], ['hex', 'drp', 'wow', 'cm'], '👁️', {
      formLabel: '오리진폼 · 테라스탈 가능',
      gk: 'TERA',
      tt: '고스트',
      sc: 1.52,
      dm: 'dot-f',
    }),
};

export const transformToOriginForm = (mon: Pokemon): Pokemon => {
  const canonical = getCanonicalSpeciesId(mon.id);
  const originId =
    canonical === 483 ? 10245 : canonical === 484 ? 10246 : canonical === 487 ? 10007 : null;
  if (!originId) return mon;
  const originMon = ORIGIN_TRIO_FACTORIES[originId]();
  if (mon.shiny) originMon.shiny = true;
  return originMon;
};

export const CREATION_TRIO_IDS = [483, 484, 487] as const;

const HIGH_LEGENDARY_GROUP_MEMBERS: Record<number, number[]> = {
  1: [716, 717, 718],
  2: [888, 889],
  3: [382, 383, 384],
  4: [380, 381],
  5: [484, 483, 487],
  6: [486, 485],
  7: [643, 644, 646],
  8: [488, 491],
};

export const createHighLegendaryGroup = (
  excludeIds: number[] = [],
  partyTeam: Pokemon[] = []
): LegendaryGroup => {
  const owned = getPartySpeciesIdSet(partyTeam);
  const allIds = [1, 2, 3, 4, 5, 6, 7, 8];
  const validIds = allIds.filter((gid) =>
    HIGH_LEGENDARY_GROUP_MEMBERS[gid].some((id) => !owned.has(getCanonicalSpeciesId(id)))
  );
  const unexcluded = validIds.filter((gid) => !excludeIds.includes(gid));
  const poolIds = unexcluded.length > 0 ? unexcluded : validIds.length > 0 ? validIds : allIds;
  const chosenId = poolIds[pickRandomIndex(poolIds.length)];
  if (chosenId === 1) {
    return {
      id: 1,
      title: '칼로스 생과 사·질서의 전설',
      subtitle: '제르네아스 · 이벨타르(테라스탈) · 지가르데(특성 스웜체인지) 중 1마리를 영입할 수 있습니다.',
      mons: [
        rollShiny(HIGH_LEGENDARY_FACTORIES[716]()),
        rollShiny(HIGH_LEGENDARY_FACTORIES[717]()),
        rollShiny(HIGH_LEGENDARY_FACTORIES[718]()),
      ],
    };
  }
  if (chosenId === 2) {
    return {
      id: 2,
      title: '가라르 전설의 영웅 듀오',
      subtitle: '자시안 · 자마젠타 (배틀 중 1킬 달성 시 검왕·방패왕으로 변신!) 중 1마리를 영입할 수 있습니다.',
      mons: [
        rollShiny(HIGH_LEGENDARY_FACTORIES[888]()),
        rollShiny(HIGH_LEGENDARY_FACTORIES[889]()),
      ],
    };
  }
  if (chosenId === 3) {
    return {
      id: 3,
      title: '호연 초고대의 삼신',
      subtitle: '가이오가 · 그란돈(원시회귀) · 레쿠쟈(메가진화) 중 1마리를 영입할 수 있습니다.',
      mons: [
        rollShiny(HIGH_LEGENDARY_FACTORIES[382]()),
        rollShiny(HIGH_LEGENDARY_FACTORIES[383]()),
        rollShiny(HIGH_LEGENDARY_FACTORIES[384]()),
      ],
    };
  }
  if (chosenId === 4) {
    return {
      id: 4,
      title: '호연 무한의 남매 포켓몬',
      subtitle: '라티아스 · 라티오스 (전용기 3회 공명 시 메가진화) 중 1마리를 영입할 수 있습니다.',
      mons: [
        rollShiny(HIGH_LEGENDARY_FACTORIES[380]()),
        rollShiny(HIGH_LEGENDARY_FACTORIES[381]()),
      ],
    };
  }
  if (chosenId === 5) {
    return {
      id: 5,
      title: '신오지방 시공의 전설 (어나더폼)',
      subtitle: '펄기아 · 디아루가 · 기라티나 (테라스탈 기믹) 중 1마리를 영입할 수 있습니다.',
      mons: [
        rollShiny(HIGH_LEGENDARY_FACTORIES[484]()),
        rollShiny(HIGH_LEGENDARY_FACTORIES[483]()),
        rollShiny(HIGH_LEGENDARY_FACTORIES[487]()),
      ],
    };
  }
  if (chosenId === 6) {
    return {
      id: 6,
      title: '신오 대지의 거인과 화산의 전설',
      subtitle: '레지기가스(슬로스타트 해제) · 히드런 중 1마리를 영입할 수 있습니다.',
      mons: [
        rollShiny(HIGH_LEGENDARY_FACTORIES[486]()),
        rollShiny(HIGH_LEGENDARY_FACTORIES[485]()),
      ],
    };
  }
  if (chosenId === 7) {
    return {
      id: 7,
      title: '하나지방 진실과 이상·경계의 전설',
      subtitle: '레시라무 · 제크로무 · 큐레무 (유전자쐐기 합체 시 화이트/블랙 큐레무!) 중 1마리를 영입할 수 있습니다.',
      mons: [
        rollShiny(HIGH_LEGENDARY_FACTORIES[643]()),
        rollShiny(HIGH_LEGENDARY_FACTORIES[644]()),
        rollShiny(HIGH_LEGENDARY_FACTORIES[646]()),
      ],
    };
  }
  return {
    id: 8,
    title: '신오 만월과 신월·악몽의 전설 (크레세리아 · 다크라이)',
    subtitle: '크레세리아(초승달의기도) · 다크라이(다크홀) 중 1마리를 영입할 수 있습니다.',
    mons: [
      rollShiny(HIGH_LEGENDARY_FACTORIES[488]()),
      rollShiny(HIGH_LEGENDARY_FACTORIES[491]()),
    ],
  };
};

export const STARTER_NEW_FACTORIES: Record<number, () => Pokemon> = {
  730: () =>
    mk(730, 'primarina', '누리레느', ['물', '페어리'], [80, 74, 74, 126, 116, 60], ['sparklingaria', 'moonblast', 'hypervoice', 'surf'], '🧜‍♀️', {
      gk: 'TERA',
      tt: '페어리',
      sc: 1.06,
      dm: 'dot-f',
    }),
  911: () =>
    mk(911, 'skeledirge', '라우드본', ['불꽃', '고스트'], [104, 75, 100, 110, 75, 66], ['torchsong', 'shb', 'fl', 'rec'], '🐊', {
      gk: 'TERA',
      tt: '불꽃',
      sc: 1.12,
      dm: 'dot-h',
    }),
  547: () =>
    mk(547, 'whimsicott', '엘풍', ['풀', '페어리'], [60, 67, 85, 77, 75, 116], ['moonblast', 'eb', 'ls', 'twave'], '🐑', {
      gk: 'TERA',
      tt: '풀',
      sc: 0.92,
      dm: 'dot-f',
    }),
  428: () =>
    mk(428, 'lopunny', '이어롭', ['노말'], [65, 76, 84, 54, 96, 105], ['returnmove', 'highjumpkick', 'fakeout', 'icepunch'], '🐰', {
      gk: 'MLOP',
      sc: 1.02,
      dm: 'dot-n',
    }),
  450: () =>
    mk(450, 'hippowdon', '하마돈', ['땅'], [108, 112, 118, 68, 72, 47], ['eq', 'se', 'stealthrock', 'rec'], '🦛', {
      gk: 'TERA',
      tt: '땅',
      sc: 1.12,
      dm: 'dot-h',
    }),
  681: () =>
    mk(681, 'aegislash', '킬가르도', ['강철', '고스트'], [60, 50, 140, 50, 140, 60], ['fcan', 'shb', 'kingsshield', 'sacredsword'], '⚔️', {
      gk: 'TERA',
      tt: '고스트',
      sc: 1.0,
      dm: 'dot-f',
    }),
  257: () =>
    mk(257, 'blaziken', '번치코', ['불꽃', '격투'], [80, 120, 70, 110, 70, 80], ['blazekick', 'cc', 'sd', 'protect'], '🐓', {
      gk: 'TERA',
      tt: '불꽃',
      sc: 1.08,
      dm: 'dot-n',
    }),
  748: () =>
    mk(748, 'toxapex', '더시마사리', ['독', '물'], [50, 63, 152, 53, 142, 35], ['sc', 'tox', 'rec', 'banefulbunker'], '🪸', {
      gk: 'TERA',
      tt: '물',
      sc: 0.96,
      dm: 'dot-h',
    }),
};

// Map to reset any evolved/terastallized Pokemon back to its clean base template for the next stage
const BASE_MON_FACTORIES: Record<number, () => Pokemon> = {
  ...LOW_LEGENDARY_FACTORIES,
  ...HIGH_LEGENDARY_FACTORIES,
  ...ORIGIN_TRIO_FACTORIES,
  ...STARTER_NEW_FACTORIES,
  10088: () => STARTER_NEW_FACTORIES[428](),
  493: createArceus,
  25: () => createPlayerTeam()[0],
  658: () => createPlayerTeam()[1],
  10117: () => createPlayerTeam()[1],
  6: () => createPlayerTeam()[2],
  10035: () => createPlayerTeam()[2],
  392: () => createPlayerTeam()[3],
  149: () => createPlayerTeam()[4],
  10281: () => createPlayerTeam()[4],
  254: () => createPlayerTeam()[5],
  10065: () => createPlayerTeam()[5],
};

export const resetPokemonForBattle = (mon: Pokemon): Pokemon => {
  const wasShiny = Boolean(mon.shiny);
  const factory = BASE_MON_FACTORIES[mon.id];
  if (factory) {
    const fresh = factory();
    if (wasShiny) fresh.shiny = true;
    return fresh;
  }
  return {
    ...mon,
    shiny: wasShiny || undefined,
    regiSynergyApplied: false,
    plateType: undefined,
    tp: [...mon.ot],
    tera: 0,
    ash: 0,
    mY: 0,
    mD: 0,
    mS: 0,
    mLop: 0,
    mX: 0,
    mG: 0,
    mB: 0,
    mMX: 0,
    mMY: 0,
    heroTransformed: false,
    zygarde100: false,
    berserkZygarde: false,
    canReviveBerserk100: false,
    berserkPerfect: false,
    berserkRootShieldHits: 0,
    primal: false,
    mRay: false,
    mLati: false,
    kyuremForm: undefined,
    fusedPartner: undefined,
    copiedAbility: undefined,
    disguiseBroken: false,
    flashFireBoosted: false,
    liberoUsed: false,
    entryBoostDone: false,
    bladeForm: false,
    protectKind: 0,
    protectConsecutive: 0,
    illusionTarget: undefined,
    hp: mon.maxHp,
    stg: { atk: 0, def: 0, spa: 0, spd: 0, spe: 0 },
    eva: 0,
    sts: 0,
    slp: 0,
    tox: 0,
    cf: 0,
    seed: 0,
    ouc: 0,
    turnsOnField: 0,
    taunt: 0,
    cursed: 0,
    knocked: false,
    roosted: false,
    chargingMove: null,
    mv: mon.mv.map((m) => ({ ...m, cp: m.pp })),
  };
};

export const resetTeamForBattle = (team: Pokemon[]): Pokemon[] => {
  const out: Pokemon[] = [];
  for (const m of team) {
    out.push(resetPokemonForBattle(m));
    if (m.fusedPartner) {
      out.push(resetPokemonForBattle(m.fusedPartner));
    }
  }
  return out;
};

export const createPlayerTeam = (): Pokemon[] => [
  mk(25, 'pikachu', '피카츄', ['전기'], [35, 55, 40, 50, 50, 90], ['vt', 'surf', 'playrough', 'fakeout'], '⚡', { lb: 1, gk: 'TERA', tt: '전기', sc: 0.78, dm: 'dot-e' }),
  mk(658, 'greninja', '개굴닌자', ['물', '악'], [72, 95, 67, 103, 71, 122], ['wsh', 'hpump', 'dp', 'ib'], '🐸', { battleBond: true, sc: 0.96, dm: 'dot-n' }),
  mk(6, 'charizard', '리자몽', ['불꽃', '비행'], [78, 84, 78, 109, 85, 100], ['fl', 'as', 'solarbeam', 'dd'], '🔥', { gk: 'MY', sc: 1.15, dm: 'dot-f' }),
  mk(392, 'infernape', '초염몽', ['불꽃', '격투'], [76, 104, 71, 104, 71, 108], ['fb', 'cc', 'mp', 'sd'], '🐒', { gk: 'TERA', tt: '불꽃', sc: 0.98, dm: 'dot-n' }),
  mk(149, 'dragonite', '망나뇽', ['드래곤', '비행'], [91, 134, 95, 100, 100, 80], ['dd', 'ou', 'eq', 'es'], '🐲', { gk: 'MD', ms: 1, sc: 1.1, dm: 'dot-f' }),
  mk(254, 'sceptile', '나무킹', ['풀'], [70, 85, 65, 105, 85, 120], ['leafstorm', 'drp', 'fbl', 'gd'], '🦎', { gk: 'MS', sc: 1.05, dm: 'dot-n' }),
];

export const createGreenTeam = (): Pokemon[] => [
  mk(18, 'pidgeot', '피죤투', ['노말', '비행'], [83, 80, 75, 70, 70, 101], ['hr', 'hw', 'qa', 'roost'], '🦅', { sc: 1.05, dm: 'dot-f' }),
  mk(59, 'arcanine', '윈디', ['불꽃'], [90, 110, 80, 100, 80, 95], ['fb', 'es', 'cc', 'wow'], '🐕', { sc: 1.06, dm: 'dot-n' }),
  mk(103, 'exeggutor', '나시', ['풀', '에스퍼'], [95, 95, 85, 125, 75, 55], ['leafstorm', 'psy', 'slp', 'ls'], '🌴', { sc: 1.04 }),
  mk(464, 'rhyperior', '거대코뿌리', ['땅', '바위'], [115, 140, 130, 55, 55, 40], ['eq', 'se', 'icepunch', 'stealthrock'], '🦏', { sc: 1.1 }),
  mk(65, 'alakazam', '후딘', ['에스퍼'], [55, 50, 45, 135, 95, 120], ['psy', 'shb', 'fbl', 'np'], '🥄', { sc: 0.96, dm: 'dot-n' }),
  mk(9, 'blastoise', '거북왕', ['물'], [79, 83, 100, 85, 105, 78], ['hpump', 'au', 'dp', 'ss'], '🐢', { cMB: 1, sc: 1.04 }),
];

export const createRedTeam = (): Pokemon[] => [
  mk(25, 'pikachu', '피카츄', ['전기'], [35, 55, 40, 50, 50, 90], ['vt', 'surf', 'playrough', 'fakeout'], '⚡', { lb: 1, sc: 0.78, dm: 'dot-e' }),
  mk(3, 'venusaur', '이상해꽃', ['풀', '독'], [80, 82, 83, 100, 100, 80], ['gd', 'sb', 'ep', 'slp'], '🌺', { sc: 1.08 }),
  mk(9, 'blastoise', '거북왕', ['물'], [79, 83, 100, 85, 105, 78], ['hpump', 'ib', 'dp', 'ss'], '🐢', { sc: 1.04 }),
  mk(131, 'lapras', '라프라스', ['물', '얼음'], [130, 85, 80, 85, 95, 60], ['surf', 'freezedry', 'tbolt', 'iceshard'], '🦕', { sc: 1.08 }),
  mk(143, 'snorlax', '잠만보', ['노말'], [160, 110, 65, 65, 110, 30], ['bs', 'cn', 'eq', 'cu'], '😴', { sc: 1.1 }),
  mk(6, 'charizard', '리자몽', ['불꽃', '비행'], [78, 84, 78, 109, 85, 100], ['fb', 'dc', 'eq', 'dd'], '🔥', { cMX: 1, sc: 1.15, dm: 'dot-f' }),
];

export const createCynthiaTeam = (): Pokemon[] => [
  mk(442, 'spiritomb', '화강돌', ['고스트', '악'], [50, 92, 108, 92, 108, 35], ['wow', 'hex', 'suckerpunch', 'cm'], '👻', { sc: 0.92 }),
  mk(407, 'roserade', '로즈레이드', ['풀', '독'], [60, 70, 65, 125, 105, 90], ['leafstorm', 'sb', 'shb', 'slp'], '🌹', { sc: 0.9, dm: 'dot-n' }),
  mk(423, 'gastrodon-east', '트리토돈', ['물', '땅'], [111, 83, 68, 92, 82, 39], ['sc', 'ep', 'ib', 'rec'], '🐚', { sc: 0.96 }),
  mk(468, 'togekiss', '토게키스', ['페어리', '비행'], [85, 50, 95, 120, 115, 80], ['as', 'dg', 'hw', 'twave'], '🕊️', { sc: 0.98, dm: 'dot-f', sg: 1 }),
  mk(350, 'milotic', '밀로틱', ['물'], [95, 60, 79, 100, 125, 81], ['sc', 'ib', 'tox', 'rec'], '🐍', { sc: 1.08, dm: 'dot-n' }),
  mk(445, 'garchomp', '한카리아스', ['드래곤', '땅'], [108, 130, 95, 80, 85, 102], ['dc', 'eq', 'ih', 'sd'], '🦈', { cMG: 1, sc: 1.14, dm: 'dot-n' }),
];

export const createNTeam = (): Pokemon[] => [
  mk(584, 'vanilluxe', '배바닐라', ['얼음'], [71, 95, 85, 110, 95, 79], ['blz', 'freezedry', 'fcan', 'auroraveil'], '🍦', { sc: 0.94, dm: 'dot-f' }),
  mk(565, 'carracosta', '늑골라', ['물', '바위'], [74, 108, 133, 83, 65, 32], ['ss', 'ab', 'se', 'aj'], '🐢', { sc: 1.02 }),
  mk(601, 'klinklang', '기기기어르', ['강철'], [60, 100, 115, 70, 85, 90], ['gg', 'shiftgear', 'wildcharge', 'bs'], '⚙️', { sc: 1.0, dm: 'dot-f' }),
  mk(571, 'zoroark', '조로아크', ['악'], [60, 105, 60, 120, 60, 105], ['dp', 'fl', 'fbl', 'np'], '🦊', { sc: 1.02, dm: 'dot-n' }),
  mk(644, 'zekrom', '제크로무', ['드래곤', '전기'], [100, 150, 120, 120, 100, 90], ['fblt', 'ou', 'se', 'dd'], '⚡', { cTZ: 1, tt: '전기', sc: 1.53, dm: 'dot-f' }),
  mk(643, 'reshiram', '레시라무', ['드래곤', '불꽃'], [100, 120, 100, 150, 120, 90], ['ffl', 'dracometeor', 'ep', 'roost'], '🔥', { cTR: 1, tt: '불꽃', sc: 1.53, dm: 'dot-f' }),
];

export const createGiovanniTeam = (): Pokemon[] => [
  mk(53, 'persian', '페르시온', ['노말'], [65, 70, 60, 65, 65, 115], ['fakeout', 'hypervoice', 'dp', 'np'], '😼', { sc: 0.96, dm: 'dot-n' }),
  mk(67, 'machoke', '근육몬', ['격투'], [80, 100, 70, 50, 60, 45], ['cc', 'eq', 'knockoff', 'bulkup'], '💪', { shadow: true, formLabel: '그림자', sc: 1.02, dm: 'dot-h' }),
  mk(144, 'articuno', '프리져', ['얼음', '비행'], [90, 85, 100, 95, 125, 85], ['freezedry', 'hr', 'roost', 'cm'], '❄️', { shadow: true, formLabel: '그림자', sc: 1.4, dm: 'dot-f' }),
  mk(146, 'moltres', '파이어', ['불꽃', '비행'], [90, 100, 90, 125, 85, 90], ['fl', 'hr', 'roost', 'wow'], '🔥', { shadow: true, formLabel: '그림자', sc: 1.4, dm: 'dot-f' }),
  mk(145, 'zapdos', '썬더', ['전기', '비행'], [90, 90, 85, 125, 90, 100], ['tbolt', 'hr', 'hw', 'roost'], '⚡', { shadow: true, formLabel: '그림자', sc: 1.4, dm: 'dot-f' }),
  mk(150, 'mewtwo', '뮤츠', ['에스퍼'], [106, 110, 90, 154, 90, 130], ['psystrike', 'cc', 'shb', 'ib'], '🧬', { cMMX: true, canReviveMMY: true, sc: 1.5, dm: 'dot-f' }),
];

export const createLysandreTeam = (): Pokemon[] => [
  mk(671, 'florges', '플라제스', ['페어리'], [78, 65, 68, 112, 154, 75], ['moonblast', 'eb', 'psy', 'rec'], '🌺', { sc: 1.0, dm: 'dot-f' }),
  mk(569, 'garbodor', '더스트나', ['독'], [80, 95, 82, 60, 82, 75], ['gunkshot', 'sb', 'fbl', 'tox'], '🗑️', { sc: 1.08, dm: 'dot-h' }),
  mk(302, 'sableye', '깜까미', ['악', '고스트'], [50, 75, 75, 65, 65, 50], ['knockoff', 'shadowclaw', 'wow', 'rec'], '💎', { sc: 0.92, dm: 'dot-n' }),
  mk(715, 'noivern', '음번', ['비행', '드래곤'], [85, 70, 80, 97, 80, 123], ['dracometeor', 'hr', 'fl', 'roost'], '🦇', { sc: 1.12, dm: 'dot-f' }),
];

export const createBerserkZygarde = (): Pokemon => {
  const mon = mk(718, 'zygarde', '폭주 지가르데', ['드래곤', '땅'], [108, 120, 121, 105, 95, 105], ['powerwhip', 'thousandarrows', 'coreenforcer', 'eq'], '🐉', {
    formLabel: 'XYZ 폭주 상태',
    sc: 1.56,
    dm: 'dot-f',
  });
  mon.maxHp = 401;
  mon.hp = 401;
  mon.berserkZygarde = true;
  mon.canReviveBerserk100 = true;
  return mon;
};

export const STAGES: Record<StageId, StageMeta> = {
  GREEN: {
    id: 'GREEN',
    location: '상록시티 체육관',
    trainerTitle: '트레이너 그린',
    trainerName: '트레이너 그린',
    subLabel: 'KANTO RIVAL',
    quote: '"최강의 트레이너가 누군지 보여주지!"',
    tag: 'GREEN | 덤벼보라고!',
    leadName: '피죤투',
    arenaClass: 'green',
    vsClass: 'vs-green',
    trainerSprites: [
      '/sprites/trainers/blue_b2w2.png',
      'https://play.pokemonshowdown.com/sprites/trainers/blue.png',
      'https://play.pokemonshowdown.com/sprites/trainers/blue-gen3champion.png',
    ],
  },
  RED: {
    id: 'RED',
    location: '은빛산 정상',
    trainerTitle: '포켓몬 트레이너 레드',
    trainerName: '포켓몬 트레이너 레드',
    subLabel: 'MT. SILVER LEGEND',
    quote: '"...... ......"',
    tag: 'RED | ...... ......',
    leadName: '피카츄',
    arenaClass: '',
    vsClass: 'vs-red',
    trainerSprites: [
      '/sprites/trainers/red_b2w2.png',
      'https://play.pokemonshowdown.com/sprites/trainers/red.png',
      'https://play.pokemonshowdown.com/sprites/trainers/red-gen2.png',
    ],
  },
  CYNTHIA: {
    id: 'CYNTHIA',
    location: '칼로스리그 결승전',
    trainerTitle: '챔피언 난천',
    trainerName: '챔피언 난천',
    subLabel: 'SINNOH CHAMPION',
    quote: '"눈을 뗄 수 없는 승부가 되겠네!"',
    tag: 'CYNTHIA | 전력을 다해 덤벼봐!',
    leadName: '화강돌',
    arenaClass: 'kalos',
    vsClass: 'vs-cynthia',
    trainerSprites: [
      '/sprites/trainers/cynthia_b2w2.png',
      'https://play.pokemonshowdown.com/sprites/trainers/cynthia.png',
      'https://play.pokemonshowdown.com/sprites/trainers/cynthia-gen4.png',
    ],
  },
  N: {
    id: 'N',
    location: 'N의 성 · 옥좌의 방',
    trainerTitle: '플라스마단 N',
    trainerName: '트레이너 N',
    subLabel: 'KING OF TEAM PLASMA',
    quote: '"진실과 이상, 너의 각오를 보여줘!"',
    tag: 'N | 네 포켓몬의 목소리, 들려줘!',
    leadName: '배바닐라',
    arenaClass: 'ncastle',
    vsClass: 'vs-n',
    trainerSprites: [
      '/sprites/trainers/n_b2w2.png',
      'https://play.pokemonshowdown.com/sprites/trainers/n.png',
      'https://play.pokemonshowdown.com/sprites/trainers/n-masters.png',
    ],
  },
  GIOVANNI: {
    id: 'GIOVANNI',
    location: '로켓단 빌딩 · 최상층',
    trainerTitle: '로켓단 보스 비주기',
    trainerName: '보스 비주기',
    subLabel: 'TEAM ROCKET TOP FLOOR',
    quote: '"진정한 힘과 공포가 무엇인지 똑똑히 보여주마!"',
    tag: 'GIOVANNI | 로켓단 최상층에서 심판을 내려주마!',
    leadName: '페르시온',
    arenaClass: 'rocket',
    vsClass: 'vs-giovanni',
    trainerSprites: [
      '/sprites/trainers/giovanni_b2w2.png',
      'https://play.pokemonshowdown.com/sprites/trainers/giovanni.png',
      'https://play.pokemonshowdown.com/sprites/trainers/giovanni-lgpe.png',
    ],
  },
  LYSANDRE: {
    id: 'LYSANDRE',
    location: '칼로스지방 · 어두워진 칼로스 타워',
    trainerTitle: '플레어단 보스 플라드리 박사',
    trainerName: '플라드리 박사',
    subLabel: 'KALOS CRISIS · TEAM FLARE',
    quote: '"검붉은 하늘 아래, 아름다운 세계를 향한 심판을 내리겠다!"',
    tag: 'LYSANDRE | 검붉은 하늘 아래 칼로스 타워의 결전!',
    leadName: '플라제스',
    arenaClass: 'flare',
    vsClass: 'vs-flare',
    trainerSprites: [
      '/sprites/trainers/lysandre_ani.png',
      '/sprites/trainers/lysandre.png',
      'https://play.pokemonshowdown.com/sprites/trainers/lysandre.png',
      'https://play.pokemonshowdown.com/sprites/trainers/lysandre-masters.png',
    ],
  },
};

export const createEnemyTeam = (stage: StageId): Pokemon[] => {
  switch (stage) {
    case 'GREEN':
      return createGreenTeam();
    case 'RED':
      return createRedTeam();
    case 'CYNTHIA':
      return createCynthiaTeam();
    case 'N':
      return createNTeam();
    case 'GIOVANNI':
      return createGiovanniTeam();
    case 'LYSANDRE':
      return createLysandreTeam();
  }
};

// All Normal Pokémon appearing in Single Battle (Player Starters + Trainer Normal Teams)
export const SINGLE_NORMAL_MON_POOL: Array<() => Pokemon> = [
  ...createPlayerTeam().map((m) => {
    const id = m.id;
    return () => createPlayerTeam().find((p) => p.id === id)!;
  }),
  () =>
    mk(18, 'pidgeot', '피죤투', ['노말', '비행'], [83, 80, 75, 70, 70, 101], ['hr', 'hw', 'qa', 'roost'], '🦅', {
      gk: 'TERA',
      tt: '비행',
      sc: 1.05,
      dm: 'dot-f',
    }),
  () =>
    mk(59, 'arcanine', '윈디', ['불꽃'], [90, 110, 80, 100, 80, 95], ['fb', 'es', 'cc', 'wow'], '🐕', {
      gk: 'TERA',
      tt: '불꽃',
      sc: 1.06,
      dm: 'dot-n',
    }),
  () =>
    mk(103, 'exeggutor', '나시', ['풀', '에스퍼'], [95, 95, 85, 125, 75, 55], ['leafstorm', 'psy', 'slp', 'ls'], '🌴', {
      gk: 'TERA',
      tt: '풀',
      sc: 1.04,
    }),
  () =>
    mk(464, 'rhyperior', '거대코뿌리', ['땅', '바위'], [115, 140, 130, 55, 55, 40], ['eq', 'se', 'icepunch', 'stealthrock'], '🦏', {
      gk: 'TERA',
      tt: '땅',
      sc: 1.1,
    }),
  () =>
    mk(65, 'alakazam', '후딘', ['에스퍼'], [55, 50, 45, 135, 95, 120], ['psy', 'shb', 'fbl', 'np'], '🥄', {
      gk: 'TERA',
      tt: '에스퍼',
      sc: 0.96,
      dm: 'dot-n',
    }),
  () =>
    mk(9, 'blastoise', '거북왕', ['물'], [79, 83, 100, 85, 105, 78], ['hpump', 'au', 'dp', 'ss'], '🐢', {
      gk: 'TERA',
      tt: '물',
      sc: 1.04,
    }),
  () =>
    mk(3, 'venusaur', '이상해꽃', ['풀', '독'], [80, 82, 83, 100, 100, 80], ['gd', 'sb', 'ep', 'slp'], '🌺', {
      gk: 'TERA',
      tt: '풀',
      sc: 1.08,
    }),
  () =>
    mk(131, 'lapras', '라프라스', ['물', '얼음'], [130, 85, 80, 85, 95, 60], ['surf', 'freezedry', 'tbolt', 'iceshard'], '🦕', {
      gk: 'TERA',
      tt: '얼음',
      sc: 1.08,
    }),
  () =>
    mk(143, 'snorlax', '잠만보', ['노말'], [160, 110, 65, 65, 110, 30], ['bs', 'cn', 'eq', 'cu'], '😴', {
      gk: 'TERA',
      tt: '노말',
      sc: 1.1,
    }),
  () =>
    mk(442, 'spiritomb', '화강돌', ['고스트', '악'], [50, 92, 108, 92, 108, 35], ['wow', 'hex', 'suckerpunch', 'cm'], '👻', {
      gk: 'TERA',
      tt: '고스트',
      sc: 0.92,
    }),
  () =>
    mk(407, 'roserade', '로즈레이드', ['풀', '독'], [60, 70, 65, 125, 105, 90], ['leafstorm', 'sb', 'shb', 'slp'], '🌹', {
      gk: 'TERA',
      tt: '풀',
      sc: 0.9,
      dm: 'dot-n',
    }),
  () =>
    mk(423, 'gastrodon-east', '트리토돈', ['물', '땅'], [111, 83, 68, 92, 82, 39], ['sc', 'ep', 'ib', 'rec'], '🐚', {
      gk: 'TERA',
      tt: '땅',
      sc: 0.96,
    }),
  () =>
    mk(468, 'togekiss', '토게키스', ['페어리', '비행'], [85, 50, 95, 120, 115, 80], ['as', 'dg', 'hw', 'twave'], '🕊️', {
      gk: 'TERA',
      tt: '페어리',
      sc: 0.98,
      dm: 'dot-f',
      sg: 1,
    }),
  () =>
    mk(350, 'milotic', '밀로틱', ['물'], [95, 60, 79, 100, 125, 81], ['sc', 'ib', 'tox', 'rec'], '🐍', {
      gk: 'TERA',
      tt: '물',
      sc: 1.08,
      dm: 'dot-n',
    }),
  () =>
    mk(445, 'garchomp', '한카리아스', ['드래곤', '땅'], [108, 130, 95, 80, 85, 102], ['dc', 'eq', 'ih', 'sd'], '🦈', {
      gk: 'TERA',
      tt: '드래곤',
      sc: 1.14,
      dm: 'dot-n',
    }),
  () =>
    mk(584, 'vanilluxe', '배바닐라', ['얼음'], [71, 95, 85, 110, 95, 79], ['blz', 'freezedry', 'fcan', 'auroraveil'], '🍦', {
      gk: 'TERA',
      tt: '얼음',
      sc: 0.94,
      dm: 'dot-f',
    }),
  () =>
    mk(565, 'carracosta', '늑골라', ['물', '바위'], [74, 108, 133, 83, 65, 32], ['ss', 'ab', 'se', 'aj'], '🐢', {
      gk: 'TERA',
      tt: '물',
      sc: 1.02,
    }),
  () =>
    mk(601, 'klinklang', '기기기어르', ['강철'], [60, 100, 115, 70, 85, 90], ['gg', 'shiftgear', 'wildcharge', 'bs'], '⚙️', {
      gk: 'TERA',
      tt: '강철',
      sc: 1.0,
      dm: 'dot-f',
    }),
  () =>
    mk(571, 'zoroark', '조로아크', ['악'], [60, 105, 60, 120, 60, 105], ['dp', 'fl', 'fbl', 'np'], '🦊', {
      gk: 'TERA',
      tt: '악',
      sc: 1.02,
      dm: 'dot-n',
    }),
  () =>
    mk(53, 'persian', '페르시온', ['노말'], [65, 70, 60, 65, 65, 115], ['fakeout', 'hypervoice', 'dp', 'np'], '😼', {
      gk: 'TERA',
      tt: '노말',
      sc: 0.96,
      dm: 'dot-n',
    }),
  () =>
    mk(67, 'machoke', '근육몬', ['격투'], [80, 100, 70, 50, 60, 45], ['cc', 'eq', 'knockoff', 'bulkup'], '💪', {
      gk: 'TERA',
      tt: '격투',
      sc: 1.02,
      dm: 'dot-h',
    }),
  STARTER_NEW_FACTORIES[730],
  STARTER_NEW_FACTORIES[911],
  STARTER_NEW_FACTORIES[547],
  STARTER_NEW_FACTORIES[428],
  STARTER_NEW_FACTORIES[450],
  STARTER_NEW_FACTORIES[681],
  STARTER_NEW_FACTORIES[257],
  STARTER_NEW_FACTORIES[748],
];
