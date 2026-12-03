import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Dices, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import {
  CH,
  MOVES,
  REGIGIGAS_ID,
  REGI_SERIES_IDS,
  TERA_THEME,
  applyAshGreninjaTransform,
  calcHp,
  calcStat,
  getArceusPlateInfo,
  josa,
  resetTeamForBattle,
} from '../data/pokemonData';
import {
  ABILITY_DEFS,
  calcTypeEffectivenessWithAbility,
  canInflictStatus,
  computeDamageWithAbilities,
  getEffectiveMoveType,
  getEffectiveSpeed,
  getEffectiveWeatherType,
  isAirLockActive,
  isDefenderAbilityBroken,
  resolvePokemonAbilityId,
  type AbilityId,
} from '../data/abilities';
import type {
  BattleBag,
  EnemyScreens,
  MenuView,
  Move,
  MultiPendingAction,
  MultiPlayerSetup,
  Pokemon,
  PokemonType,
  ProtagonistMeta,
  StatKey,
  StatusCondition,
  TerrainState,
  WeatherState,
  WeatherType,
} from '../types/battle';
import {
  getElementCenter,
  runEonTagFx,
  runEvoFx,
  runHealFx,
  runMoveFx,
  runShinySparkleFx,
  startAmbientParticles,
} from '../utils/canvasFx';
import { battleSound, type GimmickSfxKind } from '../utils/sound';
import { ArceusPlateModal } from './ArceusPlateModal';
import { BattleArena, type IntroVisualState, type MultiArenaInfo } from './BattleArena';
import { ControlPanel } from './ControlPanel';
import { FusionModal } from './FusionModal';

const SIGNATURE_MOVES = new Set([
  '볼트태클',
  '물수리검',
  '크로스썬더',
  '크로스플레임',
  '공간절단',
  '시간의포효',
  '지오컨트롤',
  '데스윙',
  '사우전드애로우',
  '코어퍼니셔',
  '거수참',
  '거수탄',
  '근원의파동',
  '단애의칼',
  '화룡점정',
  '미스트볼',
  '라스트퍼지',
  '카타스트로피',
  '사이코브레이크',
  '기어소서',
  '기어체인지',
  '드래곤에너지',
  '썬더프리즌',
  '마그마스톰',
  '초승달의기도',
  '묵사발',
  '얼어붙은 세계',
  '콜드플레어',
  '프리즈볼트',
  '암흑강타',
  '수류연타',
  'V제너레이트',
  '심판의뭉치',
  '다크홀',
  '시드플레어',
  '플라즈마피스트',
  '섀도스틸',
  '코멧펀치',
  '화염볼',
  '드래곤애로우',
  '테크노버스터',
  '다이아스톰',
  '신비의칼',
  '파멸의소원',
  '사이코부스트',
  '드럼어택',
  '노려맞히기',
]);

const HEAVY_QUAKE_MOVES = new Set([
  '번개',
  '볼트태클',
  '와일드볼트',
  '플레어드라이브',
  '불대문자',
  '오버히트',
  '하이드로펌프',
  '파도타기',
  '지진',
  '대지의힘',
  '스톤에지',
  '용의파동',
  '용성군',
  '솔라빔',
  '리프스톰',
  '깨물어부수기',
  '누르기',
  '섀도볼',
  '인파이트',
  '바디프레스',
  '기합구슬',
  '역린',
  '메가혼',
  '리프블레이드',
  '아쿠아브레이크',
  '크로스썬더',
  '크로스플레임',
  '눈보라',
  '공간절단',
  '시간의포효',
  '거수참',
  '거수탄',
  '근원의파동',
  '단애의칼',
  '화룡점정',
  '사우전드애로우',
  '코어퍼니셔',
  '고드름떨구기',
  '성스러운검',
  '치근거리기',
  '카타스트로피',
  '문포스',
  '데스윙',
  '미스트볼',
  '라스트퍼지',
  '사이코브레이크',
  '드래곤에너지',
  '썬더프리즌',
  '마그마스톰',
  '묵사발',
  '얼어붙은 세계',
  '콜드플레어',
  '프리즈볼트',
  '암흑강타',
  '수류연타',
  'V제너레이트',
  '심판의뭉치',
  '시드플레어',
  '플라즈마피스트',
  '섀도스틸',
  '코멧펀치',
  '화염볼',
  '드래곤애로우',
  '테크노버스터',
  '다이아스톰',
  '신비의칼',
  '파멸의소원',
  '사이코부스트',
  '드럼어택',
  '노려맞히기',
  '브레이브버드',
]);

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

const NON_TRACEABLE_ABILITIES = new Set<AbilityId>([
  'multitype',
  'stance_change',
  'disguise',
  'battle_bond',
  'power_construct',
  'illusion',
  'trace',
  'aura_break',
]);

const getMovePriority = (m: Move, actor: Pokemon) =>
  (m.pr || 0) +
  (m.cat === '변화' && resolvePokemonAbilityId(actor) === 'prankster' ? 1 : 0);

interface MultiBattleSnapshot {
  t1: Pokemon[];
  t2: Pokemon[];
  i1: number;
  i2: number;
  bag1: BattleBag;
  bag2: BattleBag;
  gUsed1: boolean;
  gLbl1: string;
  gArm1: boolean;
  arceusPlateClaimed1: boolean;
  gUsed2: boolean;
  gLbl2: string;
  gArm2: boolean;
  arceusPlateClaimed2: boolean;
  scr1: EnemyScreens;
  scr2: EnemyScreens;
  sr1: boolean;
  sr2: boolean;
  w: WeatherState | null;
  terrain: TerrainState | null;
  perspective: 1 | 2;
  p1Pending: MultiPendingAction | null;
  forcedSwitchQueue: Array<1 | 2>;
  busy: boolean;
  over: boolean;
  winner: 1 | 2 | null;
  latiSigCount1: number;
  latiSigCount2: number;
}

interface MultiBattleViewProps {
  p1Setup: MultiPlayerSetup;
  p2Setup: MultiPlayerSetup;
  onRerollDraft: () => void;
  onBackToSingle: () => void;
  muted: boolean;
  onToggleMute: () => void;
}

function createInitialMultiSnap(
  p1Setup: MultiPlayerSetup,
  p2Setup: MultiPlayerSetup
): MultiBattleSnapshot {
  return {
    t1: resetTeamForBattle(p1Setup.draft.map((d) => d.mon)),
    t2: resetTeamForBattle(p2Setup.draft.map((d) => d.mon)),
    i1: 0,
    i2: 0,
    bag1: { hp: 2, fh: 1 },
    bag2: { hp: 2, fh: 1 },
    gUsed1: false,
    gLbl1: '',
    gArm1: false,
    arceusPlateClaimed1: false,
    gUsed2: false,
    gLbl2: '',
    gArm2: false,
    arceusPlateClaimed2: false,
    scr1: { ls: 0, rf: 0 },
    scr2: { ls: 0, rf: 0 },
    sr1: false,
    sr2: false,
    w: null,
    terrain: null,
    perspective: 1,
    p1Pending: null,
    forcedSwitchQueue: [],
    busy: true,
    over: false,
    winner: null,
    latiSigCount1: 0,
    latiSigCount2: 0,
  };
}

export const MultiBattleView: React.FC<MultiBattleViewProps> = ({
  p1Setup,
  p2Setup,
  onRerollDraft,
  onBackToSingle,
  muted,
  onToggleMute,
}) => {
  const p1Name = p1Setup.name || '플레이어 1';
  const p2Name = p2Setup.name || '플레이어 2';
  const p1Char: ProtagonistMeta = p1Setup.character!;
  const p2Char: ProtagonistMeta = p2Setup.character!;

  const [snap, setSnap] = useState<MultiBattleSnapshot>(() =>
    createInitialMultiSnap(p1Setup, p2Setup)
  );
  const snapRef = useRef<MultiBattleSnapshot>(snap);

  const [, setRenderTick] = useState(0);
  const syncUi = useCallback(() => {
    setSnap({ ...snapRef.current });
    setRenderTick((t) => t + 1);
  }, []);

  const [dialogue, setDialogue] = useState('');
  const [logs, setLogs] = useState<string[]>([]);
  const [menuView, setMenuView] = useState<MenuView>('MAIN');
  const [fusionModal, setFusionModal] = useState(false);
  const [plateModal, setPlateModal] = useState(false);

  // Visual states
  const [arenaQuake, setArenaQuake] = useState(false);
  const [hideEnemyHud, setHideEnemyHud] = useState(true);
  const [hidePlayerHud, setHidePlayerHud] = useState(true);
  const [playerAnimClass, setPlayerAnimClass] = useState('fnt');
  const [enemyAnimClass, setEnemyAnimClass] = useState('fnt');
  const [overrideBySlot, setOverrideBySlot] = useState<{
    1: Pokemon | null;
    2: Pokemon | null;
  }>({ 1: null, 2: null });
  const [intro, setIntro] = useState<IntroVisualState>({
    show: true,
    open: false,
    flashGo: false,
    barPhase: 'idle',
  });

  // DOM refs
  const arenaRef = useRef<HTMLDivElement>(null);
  const snowCanvasRef = useRef<HTMLCanvasElement>(null);
  const fxCanvasRef = useRef<HTMLCanvasElement>(null);
  const fxOverlayRef = useRef<HTMLDivElement>(null);
  const playerWrapRef = useRef<HTMLDivElement>(null);
  const enemyWrapRef = useRef<HTMLDivElement>(null);

  const sessionRef = useRef(0);

  const getPlayerLabel = useCallback(
    (slot: 1 | 2) => (slot === 1 ? `P1 ${p1Name}` : `P2 ${p2Name}`),
    [p1Name, p2Name]
  );

  const getMon = (slot: 1 | 2): Pokemon =>
    slot === 1
      ? snapRef.current.t1[snapRef.current.i1]
      : snapRef.current.t2[snapRef.current.i2];

  const getTeam = (slot: 1 | 2): Pokemon[] =>
    slot === 1 ? snapRef.current.t1 : snapRef.current.t2;

  const getSpeed = (m: Pokemon, o?: Pokemon | null) =>
    getEffectiveSpeed(m, snapRef.current.w, o);

  const isForegroundSlot = (slot: 1 | 2): boolean =>
    slot === snapRef.current.perspective;

  const updateDialogue = useCallback((msg: string) => {
    setDialogue(msg);
  }, []);

  const addLog = useCallback((msg: string) => {
    setLogs((prev) => [...prev, msg]);
  }, []);

  const say = useCallback(
    async (msg: string, delay = 780, sid?: number) => {
      if (sid !== undefined && sid !== sessionRef.current) return;
      updateDialogue(msg);
      addLog(msg);
      await wait(delay);
    },
    [addLog, updateDialogue]
  );

  const triggerQuake = useCallback(() => {
    setArenaQuake(false);
    requestAnimationFrame(() => {
      setArenaQuake(true);
      setTimeout(() => setArenaQuake(false), 460);
    });
  }, []);

  const ballBurst = useCallback((isForeground: boolean, col = '#fff') => {
    const ov = fxOverlayRef.current;
    const arenaEl = arenaRef.current;
    const wrap = isForeground ? playerWrapRef.current : enemyWrapRef.current;
    if (ov && arenaEl && wrap) {
      const { x, y } = getElementCenter(arenaEl, wrap);
      ov.innerHTML = `<div class="fx-rng" style="left:${x}px;top:${y}px;border-color:${col}"></div><div class="fx-fl" style="background:rgba(255,255,255,.35)"></div>`;
    }
    if (isForeground) {
      setPlayerAnimClass('b-pop');
      setTimeout(() => {
        setPlayerAnimClass((prev) => (prev === 'b-pop' ? '' : prev));
        if (ov) ov.innerHTML = '';
      }, 450);
    } else {
      setEnemyAnimClass('b-pop');
      setTimeout(() => {
        setEnemyAnimClass((prev) => (prev === 'b-pop' ? '' : prev));
        if (ov) ov.innerHTML = '';
      }, 450);
    }
  }, []);

  const playShinyEntryFx = useCallback(async (slot: 1 | 2, mon: Pokemon, sid: number) => {
    if (!mon?.shiny || sid !== sessionRef.current) return;
    battleSound.shinySparkle();
    const isFg = slot === snapRef.current.perspective;
    const arenaEl = arenaRef.current;
    const cv = fxCanvasRef.current;
    const wrap = isFg ? playerWrapRef.current : enemyWrapRef.current;
    if (arenaEl && cv && wrap) {
      const center = getElementCenter(arenaEl, wrap);
      await runShinySparkleFx(arenaEl, cv, center);
    } else {
      await wait(550);
    }
  }, []);

  const applyRegiSynergyOnEntry = useCallback(
    async (mon: Pokemon, slot: 1 | 2, sid: number) => {
      if (sid !== sessionRef.current || snapRef.current.over || !mon || mon.hp <= 0 || mon.regiSynergyApplied) {
        return;
      }
      const team = slot === 1 ? snapRef.current.t1 : snapRef.current.t2;
      const pLbl = getPlayerLabel(slot);
      if (REGI_SERIES_IDS.has(mon.id) && team.some((m) => m.id === REGIGIGAS_ID)) {
        mon.regiSynergyApplied = true;
        const keys: StatKey[] = ['atk', 'def', 'spa', 'spd', 'spe'];
        for (const k of keys) {
          mon.stg[k] = Math.min(6, mon.stg[k] + 1);
        }
        battleSound.statStage(true, true);
        syncUi();
        await say(`${pLbl}: 레지기가스의 기운으로 ${mon.nm}의 모든 능력치가 올랐다!`, 750, sid);
      } else if (mon.id === REGIGIGAS_ID) {
        const regiCount = team.filter((m) => REGI_SERIES_IDS.has(m.id)).length;
        if (regiCount > 0) {
          mon.regiSynergyApplied = true;
          mon.stg.atk = Math.min(6, mon.stg.atk + regiCount);
          mon.stg.def = Math.min(6, mon.stg.def + regiCount);
          battleSound.statStage(true, regiCount >= 2);
          syncUi();
          await say(
            `${pLbl}: 파티의 레지시리즈 ${regiCount}마리와 공명해 레지기가스의 공격과 방어가 ${regiCount}단계 올랐다!`,
            800,
            sid
          );
        }
      }
    },
    [getPlayerLabel, say, syncUi]
  );

  const playEvoFx = useCallback(
    async (
      slot: 1 | 2,
      col1: string,
      col2: string,
      onTransform: () => void,
      sid: number,
      sfxKind: GimmickSfxKind = 'MEGA'
    ) => {
      if (sid !== sessionRef.current) return;
      const isFg = slot === snapRef.current.perspective;
      const ov = fxOverlayRef.current;
      const arenaEl = arenaRef.current;
      const cv = fxCanvasRef.current;
      const wrap = isFg ? playerWrapRef.current : enemyWrapRef.current;
      const monId = getMon(slot).id;
      battleSound.playGimmickSfx(sfxKind, monId);

      if (isFg) setPlayerAnimClass('a-ev');
      else setEnemyAnimClass('a-ev');

      if (arenaEl && cv && wrap) {
        const center = getElementCenter(arenaEl, wrap);
        await runEvoFx(
          arenaEl,
          cv,
          center,
          col1,
          col2,
          sfxKind,
          monId,
          () => {
            if (sid !== sessionRef.current) return;
            onTransform();
            triggerQuake();
          },
          () => sid !== sessionRef.current
        );
      } else {
        await wait(560);
        if (sid !== sessionRef.current) return;
        onTransform();
        triggerQuake();
        await wait(700);
      }

      if (sid !== sessionRef.current) return;
      if (isFg) setPlayerAnimClass('');
      else setEnemyAnimClass('');
      if (ov) ov.innerHTML = '';
    },
    [triggerQuake]
  );

  // Ambient weather particles
  useEffect(() => {
    const cv = snowCanvasRef.current;
    if (!cv) return;
    return startAmbientParticles(cv, () => ({
      stage: 'CYNTHIA',
      weather: snapRef.current.w,
    }));
  }, []);

  const playIntro = useCallback(
    async (sid: number) => {
      battleSound.playBgm('CYNTHIA');
      setMenuView('MAIN');
      setHideEnemyHud(true);
      setHidePlayerHud(true);
      setEnemyAnimClass('fnt');
      setPlayerAnimClass('fnt');
      setIntro({ show: true, open: false, flashGo: false, barPhase: 'idle' });

      const chalMsg = `${p1Name} vs ${p2Name}! 2인 실전 배틀이 시작되었다!`;
      updateDialogue(chalMsg);
      addLog(chalMsg);

      await wait(120);
      if (sid !== sessionRef.current) return;
      setIntro((prev) => ({ ...prev, flashGo: true }));

      await wait(450);
      if (sid !== sessionRef.current) return;
      setIntro((prev) => ({ ...prev, barPhase: 'in' }));

      await wait(2400);
      if (sid !== sessionRef.current) return;
      setIntro((prev) => ({ ...prev, barPhase: 'out' }));

      await wait(240);
      if (sid !== sessionRef.current) return;
      setIntro((prev) => ({ ...prev, open: true }));

      await wait(450);
      if (sid !== sessionRef.current) return;

      setHideEnemyHud(false);
      ballBurst(false, '#ef4444');
      await say(
        `P2 ${josa(p2Name, '은', '는')} ${josa(snapRef.current.t2[0].nm, '을', '를')} 내보냈다!`,
        650,
        sid
      );
      if (sid !== sessionRef.current) return;
      if (snapRef.current.t2[0]?.shiny) {
        await playShinyEntryFx(2, snapRef.current.t2[0], sid);
        if (sid !== sessionRef.current) return;
      }
      await applyRegiSynergyOnEntry(snapRef.current.t2[0], 2, sid);
      if (sid !== sessionRef.current) return;
      await triggerEntryAbility(snapRef.current.t2[0], null, 2, sid);
      if (sid !== sessionRef.current) return;

      setHidePlayerHud(false);
      ballBurst(true, '#38bdf8');
      await say(
        `P1 ${josa(p1Name, '은', '는')} ${josa(snapRef.current.t1[0].nm, '을', '를')} 내보냈다!`,
        650,
        sid
      );
      if (sid !== sessionRef.current) return;
      if (snapRef.current.t1[0]?.shiny) {
        await playShinyEntryFx(1, snapRef.current.t1[0], sid);
        if (sid !== sessionRef.current) return;
      }
      await applyRegiSynergyOnEntry(snapRef.current.t1[0], 1, sid);
      if (sid !== sessionRef.current) return;
      await triggerEntryAbility(snapRef.current.t1[0], snapRef.current.t2[0], 1, sid);
      if (sid !== sessionRef.current) return;

      setIntro({ show: false, open: false, flashGo: false, barPhase: 'idle' });
      snapRef.current.perspective = 1;
      snapRef.current.busy = false;
      syncUi();
      updateDialogue(`P1 ${p1Name}의 차례! ${josa(snapRef.current.t1[0].nm, '은', '는')} 무엇을 할까?`);
      setMenuView('MAIN');
    },
    [addLog, applyRegiSynergyOnEntry, ballBurst, p1Name, p2Name, playShinyEntryFx, say, syncUi, updateDialogue]
  );

  const startBattleSession = useCallback(() => {
    const sid = ++sessionRef.current;
    if (fxOverlayRef.current) fxOverlayRef.current.innerHTML = '';
    setLogs([]);
    setFusionModal(false);
    setPlateModal(false);
    setOverrideBySlot({ 1: null, 2: null });
    snapRef.current = createInitialMultiSnap(p1Setup, p2Setup);
    syncUi();
    void playIntro(sid);
  }, [p1Setup, p2Setup, playIntro, syncUi]);

  useEffect(() => {
    startBattleSession();
    return () => {
      sessionRef.current++;
      battleSound.stopBgm(true);
    };
  }, [startBattleSession]);

  const calcEff = (m: Move, a: Pokemon, d: Pokemon): number =>
    calcTypeEffectivenessWithAbility(
      m,
      a,
      d,
      getEffectiveWeatherType(snapRef.current.w, a, d)
    );

  const dmgCalc = (a: Pokemon, d: Pokemon, m: Move, defenderSlot: 1 | 2) => {
    const defScreens = defenderSlot === 1 ? snapRef.current.scr1 : snapRef.current.scr2;
    return computeDamageWithAbilities({
      a,
      d,
      m,
      weather: snapRef.current.w,
      terrain: snapRef.current.terrain,
      defScreens,
    });
  };

  const STAT_KO_MAP: Record<StatKey, string> = {
    atk: '공격',
    def: '방어',
    spa: '특수공격',
    spd: '특수방어',
    spe: '스피드',
  };

  const applyStatDrop = async (
    target: Pokemon,
    source: Pokemon | null | undefined,
    stat: StatKey,
    delta: number,
    sid: number,
    viaMirrorArmor = false
  ): Promise<boolean> => {
    if (sid !== sessionRef.current || target.hp <= 0 || delta >= 0) return false;
    const tAbRaw = resolvePokemonAbilityId(target);
    const broken = source ? isDefenderAbilityBroken(source, tAbRaw) : false;
    const tAb = broken ? null : tAbRaw;

    if (tAb === 'clear_body') {
      battleSound.statusMove('FAIL');
      await say(`${target.nm}의 클리어바디로 능력치가 떨어지지 않는다!`, 550, sid);
      return false;
    }
    if (tAb === 'flower_veil' && target.tp.includes('풀')) {
      battleSound.statusMove('FAIL');
      await say(`${target.nm}의 플라워베일로 능력치가 떨어지지 않는다!`, 550, sid);
      return false;
    }
    if (tAb === 'mirror_armor' && !viaMirrorArmor && source && source !== target && source.hp > 0) {
      battleSound.powerUp();
      await say(`${target.nm}의 미러아머가 능력치 하락을 되돌려주었다!`, 580, sid);
      return applyStatDrop(source, target, stat, delta, sid, true);
    }

    if (target.stg[stat] <= -6) {
      battleSound.statusMove('FAIL');
      await say(`${target.nm}의 ${josa(STAT_KO_MAP[stat], '은', '는')} 더 이상 떨어지지 않는다!`, 520, sid);
      return false;
    }

    target.stg[stat] = Math.max(-6, Math.min(6, target.stg[stat] + delta));
    battleSound.statStage(false, delta <= -2);
    syncUi();
    await say(
      `${target.nm}의 ${josa(STAT_KO_MAP[stat], '이', '가')} ${delta <= -2 ? '크게 ' : ''}떨어졌다!`,
      520,
      sid
    );

    if (
      source &&
      source !== target &&
      target.hp > 0 &&
      resolvePokemonAbilityId(target) === 'competitive' &&
      target.stg.spa < 6 &&
      sid === sessionRef.current
    ) {
      target.stg.spa = Math.min(6, target.stg.spa + 2);
      battleSound.statStage(true, true);
      syncUi();
      await say(`${target.nm}의 승기 발동! 특수공격이 크게 올랐다!`, 600, sid);
    }
    return true;
  };

  const applyStealthRock = async (m: Pokemon, slot: 1 | 2, sid: number) => {
    if (m.hp <= 0 || sid !== sessionRef.current) return;
    const ab = resolvePokemonAbilityId(m);
    if (ab === 'magic_guard' || ab === 'levitate') {
      await say(
        `${getPlayerLabel(slot)}의 ${m.nm}은(는) ${ABILITY_DEFS[ab].name} 덕분에 뾰족한 바위 데미지를 받지 않았다!`,
        600,
        sid
      );
      return;
    }
    const eff = m.tp.reduce((acc, t) => acc * (CH['바위']?.[t] ?? 1), 1);
    const dmg = Math.max(1, Math.floor((m.maxHp * eff) / 8));
    m.hp = Math.max(0, m.hp - dmg);
    battleSound.hit(eff >= 2 ? 2 : eff < 1 ? 0.5 : 1);
    syncUi();
    await say(`${getPlayerLabel(slot)}의 ${m.nm}에게 뾰족한 바위가 박혔다!`, 700, sid);
  };

  const infSt = async (
    t: Pokemon,
    s: Exclude<StatusCondition, 0>,
    sid: number,
    attacker?: Pokemon | null
  ) => {
    const check = canInflictStatus(t, s, snapRef.current.w, attacker);
    if (!check.ok) {
      if (check.reason) {
        await say(check.reason, 580, sid);
      }
      return false;
    }
    t.sts = s;
    if (s === 'SLP') t.slp = 1 + Math.floor(Math.random() * 3);
    if (s === 'TOX') t.tox = 1;
    battleSound.statusMove(s);
    syncUi();
    const mm: Record<Exclude<StatusCondition, 0>, string> = {
      PAR: '마비되었다!',
      BRN: '화상을 입었다!',
      FRZ: '얼어붙었다!',
      SLP: '잠들어 버렸다!',
      PSN: '독에 중독되었다!',
      TOX: '맹독에 걸렸다!',
    };
    await say(`${josa(t.nm, '은', '는')} ${mm[s]}`, 600, sid);
    if (
      attacker &&
      attacker !== t &&
      attacker.hp > 0 &&
      t.hp > 0 &&
      (s === 'PAR' || s === 'BRN' || s === 'PSN' || s === 'TOX') &&
      resolvePokemonAbilityId(t) === 'synchronize' &&
      sid === sessionRef.current
    ) {
      const syncCheck = canInflictStatus(attacker, s, snapRef.current.w, t);
      if (syncCheck.ok) {
        attacker.sts = s;
        if (s === 'TOX') attacker.tox = 1;
        battleSound.statusMove(s);
        syncUi();
        await say(`${t.nm}의 싱크로로 ${attacker.nm}에게도 같은 상태이상이 옮았다!`, 580, sid);
      }
    }
    return true;
  };

  const setWeatherFromAbility = async (
    wt: WeatherType,
    sourceName: string,
    abilityName: string,
    sid: number
  ) => {
    if (sid !== sessionRef.current) return;
    const curW = snapRef.current.w?.type;
    const isExtreme = wt === 'RAIN' || wt === 'SUN_EX' || wt === 'DELTA';
    if (!isExtreme && (curW === 'RAIN' || curW === 'SUN_EX' || curW === 'DELTA')) {
      return;
    }
    if (curW === wt) return;
    snapRef.current.w = { type: wt, t: 5 };
    battleSound.statusMove(wt === 'HAIL' || wt === 'SAND' ? 'HAZE' : 'ROCK');
    syncUi();
    const weatherMsg: Record<WeatherType, string> = {
      SUN: '햇살이 강해졌다!',
      HAIL: '하늘에서 싸라기눈이 내리기 시작했다!',
      RAIN_BASE: '하늘에서 비가 내리기 시작했다!',
      SAND: '모래바람이 불기 시작했다!',
      RAIN: '강한 비가 쏟아지기 시작했다!',
      SUN_EX: '아주 강한 햇살이 내리쬐기 시작했다!',
      DELTA: '난기류가 비행 타입을 감싸기 시작했다!',
    };
    await say(`${sourceName}의 특성 ${abilityName}! ${weatherMsg[wt]}`, 650, sid);
  };

  const triggerEntryAbility = async (
    entering: Pokemon,
    foe: Pokemon | null | undefined,
    slot: 1 | 2,
    sid: number
  ) => {
    if (sid !== sessionRef.current || snapRef.current.over || entering.hp <= 0) return;
    const team = getTeam(slot);
    const rawAb = resolvePokemonAbilityId(entering);

    if (rawAb === 'illusion') {
      const disguiseCandidates = team.filter((m) => m !== entering && m.hp > 0);
      const disguiseTarget = disguiseCandidates[disguiseCandidates.length - 1];
      if (disguiseTarget) {
        entering.illusionTarget = {
          id: disguiseTarget.id,
          sd: disguiseTarget.sd,
          nm: disguiseTarget.nm,
          em: disguiseTarget.em,
          shiny: disguiseTarget.shiny,
        };
        syncUi();
      } else {
        entering.illusionTarget = undefined;
      }
    }

    if (rawAb === 'trace' && foe && foe.hp > 0) {
      const foeAb = resolvePokemonAbilityId(foe);
      if (!NON_TRACEABLE_ABILITIES.has(foeAb)) {
        entering.copiedAbility = foeAb;
        battleSound.powerUp();
        syncUi();
        await say(
          `${getPlayerLabel(slot)}의 ${entering.nm}의 트레이스! ${foe.nm}의 ${ABILITY_DEFS[foeAb].name}(을)를 복사했다!`,
          650,
          sid
        );
        if (sid !== sessionRef.current) return;
      }
    }

    const ab = resolvePokemonAbilityId(entering);

    if (ab === 'air_lock' && snapRef.current.w) {
      await say(`${entering.nm}의 에어록으로 날씨의 영향이 사라졌다!`, 620, sid);
      if (sid !== sessionRef.current) return;
    }
    if (ab === 'drought') {
      await setWeatherFromAbility('SUN', entering.nm, '가뭄', sid);
    } else if (ab === 'drizzle') {
      await setWeatherFromAbility('RAIN_BASE', entering.nm, '잔비', sid);
    } else if (ab === 'sand_stream') {
      await setWeatherFromAbility('SAND', entering.nm, '모래날림', sid);
    } else if (ab === 'snow_warning') {
      await setWeatherFromAbility('HAIL', entering.nm, '눈퍼뜨리기', sid);
    } else if (ab === 'grassy_surge') {
      if (snapRef.current.terrain?.type !== 'GRASSY') {
        snapRef.current.terrain = { type: 'GRASSY', t: 5 };
        battleSound.heal();
        syncUi();
        await say(`${entering.nm}의 특성 그래스메이커! 발밑에 그래스필드가 펼쳐졌다!`, 650, sid);
      }
    } else if (ab === 'intimidate' && foe && foe.hp > 0) {
      const foeAb = resolvePokemonAbilityId(foe);
      if (foeAb === 'inner_focus' || foeAb === 'scrappy') {
        await say(`${foe.nm}의 ${ABILITY_DEFS[foeAb].name} 덕분에 위협이 통하지 않았다!`, 580, sid);
      } else {
        await say(`${entering.nm}의 위협!`, 420, sid);
        await applyStatDrop(foe, entering, 'atk', -1, sid);
      }
    } else if (ab === 'download' && foe && foe.hp > 0) {
      const boostKey: StatKey = foe.st.def < foe.st.spd ? 'atk' : 'spa';
      if (entering.stg[boostKey] < 6) {
        entering.stg[boostKey] = Math.min(6, entering.stg[boostKey] + 1);
        battleSound.statStage(true);
        syncUi();
        await say(`${entering.nm}의 다운로드로 ${STAT_KO_MAP[boostKey]}이 올랐다!`, 600, sid);
      }
    } else if (ab === 'intrepid_sword' && !entering.entryBoostDone) {
      entering.entryBoostDone = true;
      if (entering.stg.atk < 6) {
        entering.stg.atk = Math.min(6, entering.stg.atk + 1);
        battleSound.statStage(true);
        syncUi();
        await say(`${entering.nm}의 불요의검! 공격이 올랐다!`, 600, sid);
      }
    } else if (ab === 'dauntless_shield' && !entering.entryBoostDone) {
      entering.entryBoostDone = true;
      if (entering.stg.def < 6) {
        entering.stg.def = Math.min(6, entering.stg.def + 1);
        battleSound.statStage(true);
        syncUi();
        await say(`${entering.nm}의 불굴의방패! 방어가 올랐다!`, 600, sid);
      }
    }
  };

  const transformZygarde100 = async (p: Pokemon, slot: 1 | 2, sid: number) => {
    if (p.zygarde100) return;
    p.zygarde100 = true;
    await say(
      `${getPlayerLabel(slot)} 지가르데의 특성 스웜체인지 발동! 수많은 셀이 모여든다!`,
      700,
      sid
    );
    await playEvoFx(
      slot,
      '#34d399',
      '#0ea5e9',
      () => {
        const newMax = calcHp(216);
        const hpGain = Math.max(0, newMax - p.maxHp);
        p.id = 10120;
        p.sd = 'zygarde-complete';
        p.nm = '지가르데(100%폼)';
        p.sc = 1.61;
        p.maxHp = newMax;
        p.hp = Math.min(newMax, p.hp + hpGain);
        p.st.atk = calcStat(100);
        p.st.def = calcStat(121);
        p.st.spa = calcStat(91);
        p.st.spd = calcStat(95);
        p.st.spe = calcStat(85);
        syncUi();
      },
      sid,
      'ZYGARDE'
    );
    await say(`${getPlayerLabel(slot)}의 지가르데는 퍼펙트 지가르데(100%폼)로 변신했다!`, 900, sid);
  };

  const triggerKillTransform = async (
    attacker: Pokemon,
    attackerSlot: 1 | 2,
    sid: number
  ) => {
    if (attacker.hp <= 0 || sid !== sessionRef.current) return;
    if (attacker.heroForm && !attacker.heroTransformed) {
      attacker.heroTransformed = true;
      if (attacker.heroForm === 'ZACIAN') {
        await say(`${getPlayerLabel(attackerSlot)}의 자시안이 첫 쓰러뜨리기를 달성해 녹슨검이 빛난다!`, 700, sid);
        await playEvoFx(
          attackerSlot,
          '#38bdf8',
          '#fde047',
          () => {
            attacker.id = 10188;
            attacker.sd = 'zacian-crowned';
            attacker.nm = '자시안(검왕)';
            attacker.tp = ['페어리', '강철'];
            attacker.ot = ['페어리', '강철'];
            attacker.sc = 1.53;
            attacker.st.atk = calcStat(150);
            attacker.st.spe = calcStat(148);
            attacker.stg.atk = Math.min(6, attacker.stg.atk + 1);
            syncUi();
          },
          sid,
          'HERO'
        );
        await say('자시안은 검왕 자시안으로 각성했다! (공격 1단계 상승!)', 850, sid);
      } else {
        await say(`${getPlayerLabel(attackerSlot)}의 자마젠타가 첫 쓰러뜨리기를 달성해 녹슨방패가 빛난다!`, 700, sid);
        await playEvoFx(
          attackerSlot,
          '#ef4444',
          '#fde047',
          () => {
            attacker.id = 10189;
            attacker.sd = 'zamazenta-crowned';
            attacker.nm = '자마젠타(방패왕)';
            attacker.tp = ['격투', '강철'];
            attacker.ot = ['격투', '강철'];
            attacker.sc = 1.53;
            attacker.st.def = calcStat(140);
            attacker.st.spd = calcStat(140);
            attacker.st.spe = calcStat(128);
            attacker.stg.def = Math.min(6, attacker.stg.def + 1);
            syncUi();
          },
          sid,
          'HERO'
        );
        await say('자마젠타는 방패왕 자마젠타로 각성했다! (방어 1단계 상승!)', 850, sid);
      }
    }
    if (attacker.hp > 0 && attacker.battleBond && !attacker.ash && sid === sessionRef.current) {
      attacker.ash = 1;
      await say(`${getPlayerLabel(attackerSlot)}의 개굴닌자가 첫 쓰러뜨리기를 달성해 유대가 공명한다!`, 700, sid);
      await playEvoFx(
        attackerSlot,
        '#38bdf8',
        '#ef4444',
        () => {
          applyAshGreninjaTransform(attacker);
          battleSound.statStage(true, true);
          syncUi();
        },
        sid,
        'BOND'
      );
      await say(
        '특성 유대변화로 지우개굴닌자로 변신했다! (공격·방어·특방·속도 2단계 상승 · 기술배치 변경 · 물수리검 강화!)',
        850,
        sid
      );
    }
  };

  const evoForSlot = async (slot: 1 | 2, p: Pokemon, sid: number) => {
    const s = snapRef.current;
    const isUsed = slot === 1 ? s.gUsed1 : s.gUsed2;
    if (isUsed || p.hp <= 0) return;

    const markUsed = (lbl: string) => {
      if (slot === 1) {
        s.gUsed1 = true;
        s.gLbl1 = lbl;
      } else {
        s.gUsed2 = true;
        s.gLbl2 = lbl;
      }
    };

    const pLbl = getPlayerLabel(slot);

    if (p.gk === 'TERA' && p.tt) {
      const teraTheme = TERA_THEME[p.tt];
      markUsed(`${p.nm} ${p.tt} 테라스탈`);
      await say(
        `${pLbl}의 테라스탈오브가 눈부시게 빛난다! ${p.nm}에게 테라스탈의 힘이 모인다!`,
        700,
        sid
      );
      await playEvoFx(
        slot,
        teraTheme.primary,
        teraTheme.secondary,
        () => {
          p.tera = 1;
          if (p.tt) p.tp = [p.tt];
          syncUi();
        },
        sid,
        'TERA'
      );
      await say(`${josa(p.nm, '은', '는')} ${p.tt} 타입으로 테라스탈했다! (자속 2.0배!)`, 850, sid);
    } else if (p.gk === 'BOND') {
      markUsed('지우개굴닌자 유대변화');
      p.ash = 1;
      await say(`${pLbl}의 개굴닌자와 트레이너의 유대가 강하게 공명한다!`, 700, sid);
      await playEvoFx(
        slot,
        '#38bdf8',
        '#ef4444',
        () => {
          applyAshGreninjaTransform(p);
          battleSound.statStage(true, true);
          syncUi();
        },
        sid,
        'BOND'
      );
      await say(
        '개굴닌자는 지우개굴닌자로 변신했다! (공격·방어·특방·속도 2단계 상승 · 기술배치 변경 · 물수리검 강화!)',
        850,
        sid
      );
    } else if (p.gk === 'MY') {
      markUsed('메가리자몽Y 메가진화');
      p.mY = 1;
      await say(`${pLbl}의 리자몽나이트Y가 뜨겁게 빛난다!`, 700, sid);
      await playEvoFx(
        slot,
        '#fde047',
        '#ef4444',
        () => {
          p.id = 10035;
          p.sd = 'charizard-megay';
          p.nm = '메가리자몽Y';
          p.sc = 1.18;
          p.st.atk = calcStat(104);
          p.st.spa = calcStat(159);
          p.st.spd = calcStat(115);
          s.w = { type: 'SUN', t: 5 };
          syncUi();
        },
        sid,
        'MEGA'
      );
      await say('리자몽은 메가리자몽Y로 메가진화했다! (특성 가뭄: 쾌청!)', 850, sid);
    } else if (p.gk === 'MD') {
      markUsed('메가망나뇽 메가진화');
      p.mD = 1;
      await say(`${pLbl}의 망나뇽나이트가 눈부시게 빛난다!`, 700, sid);
      await playEvoFx(
        slot,
        '#818cf8',
        '#fde047',
        () => {
          p.id = 10281;
          p.sd = 'dragonite-mega';
          p.nm = '메가망나뇽';
          p.sc = 1.16;
          p.st.atk = calcStat(124);
          p.st.def = calcStat(115);
          p.st.spa = calcStat(145);
          p.st.spd = calcStat(125);
          p.st.spe = calcStat(100);
          syncUi();
        },
        sid,
        'MEGA'
      );
      await say('망나뇽은 메가망나뇽으로 메가진화했다!', 850, sid);
    } else if (p.gk === 'MS') {
      markUsed('메가나무킹 메가진화');
      p.mS = 1;
      await say(`${pLbl}의 나무킹나이트가 눈부시게 빛난다!`, 700, sid);
      await playEvoFx(
        slot,
        '#4ade80',
        '#0ea5e9',
        () => {
          p.id = 10065;
          p.sd = 'sceptile-mega';
          p.nm = '메가나무킹';
          p.tp = ['풀', '드래곤'];
          p.ot = ['풀', '드래곤'];
          p.lr = 1;
          p.sc = 1.12;
          p.st.atk = calcStat(110);
          p.st.def = calcStat(75);
          p.st.spa = calcStat(145);
          p.st.spe = calcStat(145);
          syncUi();
        },
        sid,
        'MEGA'
      );
      await say('나무킹은 메가나무킹으로 메가진화했다!', 850, sid);
    } else if (p.gk === 'PKYOGRE') {
      markUsed('원시가이오가 원시회귀');
      p.primal = true;
      await say(`${pLbl}의 쪽빛구슬이 눈부시게 빛난다!`, 700, sid);
      await playEvoFx(
        slot,
        '#38bdf8',
        '#1d4ed8',
        () => {
          p.id = 10077;
          p.sd = 'kyogre-primal';
          p.nm = '원시가이오가';
          p.sc = 1.59;
          p.st.atk = calcStat(150);
          p.st.def = calcStat(90);
          p.st.spa = calcStat(180);
          p.st.spd = calcStat(160);
          p.st.spe = calcStat(90);
          s.w = { type: 'RAIN', t: 5 };
          syncUi();
        },
        sid,
        'PRIMAL'
      );
      await say('가이오가는 원시가이오가로 원시회귀했다! (특성 시작의바다!)', 850, sid);
    } else if (p.gk === 'PGROUDON') {
      markUsed('원시그란돈 원시회귀');
      p.primal = true;
      await say(`${pLbl}의 주홍구슬이 작열한다!`, 700, sid);
      await playEvoFx(
        slot,
        '#ef4444',
        '#f59e0b',
        () => {
          p.id = 10078;
          p.sd = 'groudon-primal';
          p.nm = '원시그란돈';
          p.tp = ['땅', '불꽃'];
          p.ot = ['땅', '불꽃'];
          p.sc = 1.61;
          p.st.atk = calcStat(180);
          p.st.def = calcStat(160);
          p.st.spa = calcStat(150);
          p.st.spd = calcStat(90);
          p.st.spe = calcStat(90);
          s.w = { type: 'SUN_EX', t: 5 };
          syncUi();
        },
        sid,
        'PRIMAL'
      );
      await say('그란돈은 원시그란돈으로 원시회귀했다! (특성 끝의대지!)', 850, sid);
    } else if (p.gk === 'MRAY') {
      markUsed('메가레쿠쟈 메가진화');
      p.mRay = true;
      await say(`${pLbl}의 염원이 레쿠쟈에게 닿아 천공의 힘이 해방된다!`, 700, sid);
      await playEvoFx(
        slot,
        '#4ade80',
        '#fde047',
        () => {
          p.id = 10079;
          p.sd = 'rayquaza-mega';
          p.nm = '메가레쿠쟈';
          p.sc = 1.61;
          p.st.atk = calcStat(180);
          p.st.def = calcStat(100);
          p.st.spa = calcStat(180);
          p.st.spd = calcStat(100);
          p.st.spe = calcStat(115);
          s.w = { type: 'DELTA', t: 5 };
          syncUi();
        },
        sid,
        'MEGA'
      );
      await say('레쿠쟈는 메가레쿠쟈로 메가진화했다! (특성 델타스트림!)', 850, sid);
    } else if (p.gk === 'MLOP') {
      markUsed('메가이어롭 메가진화');
      p.mLop = 1;
      await say(`${pLbl}의 이어롭나이트가 눈부시게 빛난다!`, 700, sid);
      await playEvoFx(
        slot,
        '#f472b6',
        '#fb923c',
        () => {
          p.id = 10088;
          p.sd = 'lopunny-mega';
          p.nm = '메가이어롭';
          p.tp = ['노말', '격투'];
          p.ot = ['노말', '격투'];
          p.sc = 1.08;
          p.st.atk = calcStat(136);
          p.st.def = calcStat(94);
          p.st.spa = calcStat(54);
          p.st.spd = calcStat(96);
          p.st.spe = calcStat(135);
          syncUi();
        },
        sid,
        'MEGA'
      );
      await say('이어롭은 메가이어롭으로 메가진화했다! (노말·격투 / 특성 배짱!)', 850, sid);
    }
  };

  const isLatiasMon = (m?: Pokemon | null) =>
    Boolean(m && (m.id === 380 || m.id === 10062));
  const isLatiosMon = (m?: Pokemon | null) =>
    Boolean(m && (m.id === 381 || m.id === 10063));

  const setSlotOverride = (slot: 1 | 2, mon: Pokemon | null) =>
    setOverrideBySlot((prev) => ({ ...prev, [slot]: mon }));

  const triggerAutoLatiMega = async (slot: 1 | 2, sid: number) => {
    if (sid !== sessionRef.current || snapRef.current.over) return;
    const count =
      slot === 1 ? snapRef.current.latiSigCount1 : snapRef.current.latiSigCount2;
    if (count < 3) return;
    const mon = getMon(slot);
    if (!mon || mon.hp <= 0 || mon.mLati) return;
    const pLbl = getPlayerLabel(slot);

    if (isLatiasMon(mon)) {
      mon.mLati = true;
      await say(
        `${pLbl}의 라티아스와 라티오스의 전용기 공명으로 ${mon.nm}의 라티아스나이트가 눈부시게 빛난다!`,
        700,
        sid
      );
      await playEvoFx(
        slot,
        '#f472b6',
        '#a855f7',
        () => {
          mon.id = 10062;
          mon.sd = 'latias-mega';
          mon.nm = '메가라티아스';
          mon.sc = 1.43;
          mon.st.atk = calcStat(100);
          mon.st.def = calcStat(120);
          mon.st.spa = calcStat(140);
          mon.st.spd = calcStat(150);
          mon.st.spe = calcStat(110);
          syncUi();
        },
        sid,
        'MEGA'
      );
      if (sid !== sessionRef.current) return;
      await say('라티아스는 메가라티아스로 메가진화했다!', 850, sid);
    } else if (isLatiosMon(mon)) {
      mon.mLati = true;
      await say(
        `${pLbl}의 라티아스와 라티오스의 전용기 공명으로 ${mon.nm}의 라티오스나이트가 날카롭게 빛난다!`,
        700,
        sid
      );
      await playEvoFx(
        slot,
        '#60a5fa',
        '#818cf8',
        () => {
          mon.id = 10063;
          mon.sd = 'latios-mega';
          mon.nm = '메가라티오스';
          mon.sc = 1.46;
          mon.st.atk = calcStat(130);
          mon.st.def = calcStat(100);
          mon.st.spa = calcStat(160);
          mon.st.spd = calcStat(120);
          mon.st.spe = calcStat(110);
          syncUi();
        },
        sid,
        'MEGA'
      );
      if (sid !== sessionRef.current) return;
      await say('라티오스는 메가라티오스로 메가진화했다!', 850, sid);
    }
  };

  const execAtk = async (
    a: Pokemon,
    d: Pokemon,
    m: Move,
    attackerSlot: 1 | 2,
    sid: number,
    options?: {
      foeMoveCat?: Move['cat'];
      foeAlreadyMoved?: boolean;
      isSummonedLatios?: boolean;
    }
  ): Promise<{ fl: number }> => {
    const defenderSlot: 1 | 2 = attackerSlot === 1 ? 2 : 1;
    if (a.hp <= 0 || snapRef.current.over || sid !== sessionRef.current) return { fl: 0 };

    if (a.sts === 'SLP') {
      a.slp--;
      if (a.slp > 0) {
        a.chargingMove = null;
        await say(`${getPlayerLabel(attackerSlot)}의 ${josa(a.nm, '은', '는')} 쿨쿨 잠들어 있다!`, 750, sid);
        return { fl: 0 };
      }
      a.sts = 0;
      syncUi();
      await say(`${josa(a.nm, '은', '는')} 눈을 떴다!`, 650, sid);
    }

    if (a.sts === 'FRZ') {
      if (Math.random() < 0.2 || m.type === '불꽃') {
        a.sts = 0;
        syncUi();
        await say(`${a.nm}의 얼음이 녹았다!`, 650, sid);
      } else {
        a.chargingMove = null;
        await say(`${josa(a.nm, '은', '는')} 얼어붙어서 움직일 수 없다!`, 750, sid);
        return { fl: 0 };
      }
    }

    if (a.sts === 'PAR' && Math.random() < 0.25) {
      a.chargingMove = null;
      await say(`${josa(a.nm, '은', '는')} 몸이 저려서 움직일 수 없다!`, 750, sid);
      return { fl: 0 };
    }

    if (a.cf > 0) {
      a.cf--;
      if (!a.cf) {
        await say(`${a.nm}의 혼란이 풀렸다!`, 650, sid);
      } else {
        await say(`${josa(a.nm, '은', '는')} 혼란에 빠져 있다!`, 450, sid);
        if (Math.random() < 1 / 3) {
          a.chargingMove = null;
          a.hp = Math.max(
            0,
            a.hp - Math.max(1, Math.floor((22 * 40 * (a.st.atk / a.st.def)) / 50 + 2))
          );
          battleSound.hit(1);
          syncUi();
          await say('영문도 모르고 자신을 공격했다!', 600, sid);
          return { fl: 0 };
        }
      }
    }

    if (sid !== sessionRef.current) return { fl: 0 };

    if (a.taunt && a.taunt > 0 && m.cat === '변화') {
      battleSound.statusMove('FAIL');
      await say(`${josa(a.nm, '은', '는')} 도발에 걸려 ${josa(m.name, '을', '를')} 쓸 수 없다!`, 650, sid);
      return { fl: 0 };
    }

    const atkAb = resolvePokemonAbilityId(a);
    const defAbRaw = resolvePokemonAbilityId(d);
    const defBroken = isDefenderAbilityBroken(a, defAbRaw);
    const defAb = defBroken ? null : defAbRaw;
    const effMoveType = getEffectiveMoveType(m, a);
    const effMove: Move = effMoveType === m.type ? m : { ...m, type: effMoveType };

    if (!m.protect) {
      a.protectConsecutive = 0;
    }

    // Stance Change (Aegislash #681) before move executes
    if (atkAb === 'stance_change' && a.id === 681) {
      if (m.protect === 'KINGS_SHIELD' && a.bladeForm) {
        a.bladeForm = false;
        a.st.atk = calcStat(50);
        a.st.def = calcStat(140);
        a.st.spa = calcStat(50);
        a.st.spd = calcStat(140);
        battleSound.powerUp();
        syncUi();
        await say(`${a.nm}의 배틀스위치! 실드폼으로 변했다!`, 520, sid);
        if (sid !== sessionRef.current) return { fl: 0 };
      } else if (m.cat !== '변화' && !a.bladeForm) {
        a.bladeForm = true;
        a.st.atk = calcStat(140);
        a.st.def = calcStat(50);
        a.st.spa = calcStat(140);
        a.st.spd = calcStat(50);
        battleSound.powerUp();
        syncUi();
        await say(`${a.nm}의 배틀스위치! 블레이드폼으로 변했다!`, 520, sid);
        if (sid !== sessionRef.current) return { fl: 0 };
      }
    }

    // Libero (Cinderace #815) before attacking move
    if (atkAb === 'libero' && !a.liberoUsed && m.cat !== '변화') {
      a.liberoUsed = true;
      if (a.tp.length !== 1 || a.tp[0] !== effMoveType) {
        a.tp = [effMoveType];
        a.ot = [effMoveType];
        battleSound.powerUp();
        syncUi();
        await say(`${a.nm}의 리베로! ${effMoveType} 타입으로 변했다!`, 520, sid);
        if (sid !== sessionRef.current) return { fl: 0 };
      }
    }

    const wTypeNow = getEffectiveWeatherType(snapRef.current.w, a, d);
    if (m.solar && wTypeNow !== 'SUN' && wTypeNow !== 'SUN_EX' && a.chargingMove !== m.name) {
      a.chargingMove = m.name;
      battleSound.powerUp();
      syncUi();
      await say(`${getPlayerLabel(attackerSlot)}의 ${josa(a.nm, '은', '는')} 빛을 모으기 시작했다!`, 700, sid);
      return { fl: 0 };
    }
    a.chargingMove = null;

    if (!options?.isSummonedLatios) {
      const targetsFoe =
        m.cat !== '변화' || Boolean(m.inf || m.cf || m.seed || m.dn || m.taunt);
      const ppCost = defAbRaw === 'pressure' && targetsFoe ? 2 : 1;
      m.cp = Math.max(0, m.cp - ppCost);
      syncUi();
    }
    await say(`${getPlayerLabel(attackerSlot)} · ${a.nm}의 ${m.name}!`, 480, sid);
    if (sid !== sessionRef.current) return { fl: 0 };

    if (m.fakeOut && (a.turnsOnField ?? 0) > 0) {
      battleSound.statusMove('FAIL');
      await say('하지만 실패했다! (나온 첫 턴에만 사용할 수 있다)', 700, sid);
      return { fl: 0 };
    }

    if (m.suckerPunch && (options?.foeAlreadyMoved || options?.foeMoveCat === '변화')) {
      battleSound.statusMove('FAIL');
      await say('하지만 실패했다!', 650, sid);
      return { fl: 0 };
    }

    const isFgAttacker = isForegroundSlot(attackerSlot);
    const arenaEl = arenaRef.current;
    const fxCv = fxCanvasRef.current;
    const aw = isFgAttacker ? playerWrapRef.current : enemyWrapRef.current;
    const dw = isFgAttacker ? enemyWrapRef.current : playerWrapRef.current;
    const ac = arenaEl && aw ? getElementCenter(arenaEl, aw) : { x: 200, y: 200 };
    const dc = arenaEl && dw ? getElementCenter(arenaEl, dw) : { x: 500, y: 150 };

    const runFxSafe = (onHit?: () => void) => {
      if (SIGNATURE_MOVES.has(effMove.name)) {
        battleSound.signatureMove(effMove.name, Boolean(a.heroTransformed));
      } else {
        battleSound.moveSfx(effMove);
      }
      if (arenaEl && fxCv) {
        return runMoveFx(arenaEl, fxCv, effMove, ac, dc, a, onHit, aw);
      }
      if (onHit) onHit();
      return Promise.resolve();
    };

    const STAT_KO = STAT_KO_MAP;

    const targetsOpponent =
      m.cat !== '변화' || Boolean(m.inf || m.cf || m.seed || m.dn || m.taunt);
    if (targetsOpponent && d.protectKind) {
      if (m.cat !== '변화' && m.ct && atkAb === 'unseen_fist') {
        await say(`${a.nm}의 보이지않는주먹이 방어를 뚫었다!`, 520, sid);
      } else {
        battleSound.statusMove('FAIL');
        await say(`${josa(d.nm, '은', '는')} 공격을 방어했다!`, 600, sid);
        if (m.cat !== '변화' && m.ct && d.protectKind === 'KINGS_SHIELD' && a.hp > 0) {
          await applyStatDrop(a, d, 'atk', -2, sid);
        } else if (m.cat !== '변화' && m.ct && d.protectKind === 'BANEFUL_BUNKER' && a.hp > 0) {
          await infSt(a, 'PSN', sid, d);
        }
        return { fl: 0 };
      }
    }

    if (m.cat === '변화') {
      if (m.protect) {
        const consec = a.protectConsecutive ?? 0;
        if (Math.random() >= 1 / Math.pow(2, consec)) {
          a.protectConsecutive = 0;
          battleSound.statusMove('FAIL');
          await say('하지만 실패했다!', 620, sid);
          return { fl: 0 };
        }
        await runFxSafe();
        battleSound.statusMove('SCREEN');
        a.protectKind = m.protect;
        a.protectConsecutive = consec + 1;
        syncUi();
        await say(
          m.protect === 'KINGS_SHIELD'
            ? `${josa(a.nm, '은', '는')} 킹실드로 몸을 지켰다!`
            : m.protect === 'BANEFUL_BUNKER'
              ? `${josa(a.nm, '은', '는')} 토치카 방어 태세를 갖췄다!`
              : `${josa(a.nm, '은', '는')} 방어 태세를 갖췄다!`,
          580,
          sid
        );
        return { fl: 0 };
      }
      if (m.w) {
        const curW = snapRef.current.w?.type;
        if (curW === m.w || curW === 'SUN_EX' || curW === 'RAIN' || curW === 'DELTA') {
          battleSound.statusMove('FAIL');
          await say('하지만 실패했다!', 650, sid);
          return { fl: 0 };
        }
        await runFxSafe();
        battleSound.statusMove('HAZE');
        snapRef.current.w = { type: m.w, t: 5 };
        syncUi();
        await say('하늘에서 싸라기눈이 내리기 시작했다!', 650, sid);
        return { fl: 0 };
      }
      if (m.aurora) {
        const myScr = attackerSlot === 1 ? snapRef.current.scr1 : snapRef.current.scr2;
        if (wTypeNow !== 'HAIL' || (myScr.ls > 0 && myScr.rf > 0)) {
          battleSound.statusMove('FAIL');
          await say('하지만 실패했다! (싸라기눈이 내릴 때만 쓸 수 있다)', 700, sid);
          return { fl: 0 };
        }
        await runFxSafe();
        battleSound.statusMove('SCREEN');
        myScr.ls = 5;
        myScr.rf = 5;
        syncUi();
        await say(`오로라베일로 ${getPlayerLabel(attackerSlot)} 필드의 방어가 모두 강해졌다!`, 650, sid);
        return { fl: 0 };
      }
      if (m.scr) {
        const myScr = attackerSlot === 1 ? snapRef.current.scr1 : snapRef.current.scr2;
        if ((m.scr === 'LS' && myScr.ls > 0) || (m.scr === 'RF' && myScr.rf > 0)) {
          battleSound.statusMove('FAIL');
          await say('이미 장막 효과가 지속되고 있다!', 650, sid);
          return { fl: 0 };
        }
        await runFxSafe();
        battleSound.statusMove('SCREEN');
        if (m.scr === 'LS') {
          myScr.ls = 5;
          syncUi();
          await say(`빛의장막으로 ${getPlayerLabel(attackerSlot)} 필드의 특수 방어가 강해졌다!`, 600, sid);
        } else {
          myScr.rf = 5;
          syncUi();
          await say(`리플렉터로 ${getPlayerLabel(attackerSlot)} 필드의 물리 방어가 강해졌다!`, 600, sid);
        }
        return { fl: 0 };
      }
      if (m.sr) {
        const alreadySet = defenderSlot === 1 ? snapRef.current.sr1 : snapRef.current.sr2;
        if (alreadySet) {
          battleSound.statusMove('FAIL');
          await say('이미 뾰족한 바위가 펼쳐져 있다!', 650, sid);
          return { fl: 0 };
        }
        await runFxSafe();
        battleSound.statusMove('ROCK');
        if (defenderSlot === 1) snapRef.current.sr1 = true;
        else snapRef.current.sr2 = true;
        syncUi();
        await say(`${getPlayerLabel(defenderSlot)} 진영 주위에 뾰족한 바위가 떠다니기 시작했다!`, 650, sid);
        return { fl: 0 };
      }
      if (atkAb === 'prankster' && targetsOpponent && d.tp.includes('악')) {
        battleSound.statusMove('FAIL');
        await say(`악 타입인 ${d.nm}에게는 짓궂은마음의 변화 기술이 통하지 않는다!`, 650, sid);
        return { fl: 0 };
      }
      if (m.taunt) {
        if (d.taunt && d.taunt > 0) {
          battleSound.statusMove('FAIL');
          await say('이미 도발에 걸려 있다!', 650, sid);
          return { fl: 0 };
        }
        await runFxSafe();
        battleSound.statusMove('TAUNT');
        d.taunt = 3;
        syncUi();
        await say(`${josa(d.nm, '은', '는')} 도발에 넘어가 버렸다! (3턴간 변화기 불가)`, 650, sid);
        return { fl: 0 };
      }
      if (m.haze) {
        await runFxSafe();
        battleSound.statusMove('HAZE');
        a.stg = { atk: 0, def: 0, spa: 0, spd: 0, spe: 0 };
        d.stg = { atk: 0, def: 0, spa: 0, spd: 0, spe: 0 };
        a.eva = 0;
        d.eva = 0;
        syncUi();
        await say('흑안개로 모두의 능력 변화가 원래대로 돌아왔다!', 650, sid);
        return { fl: 0 };
      }
      if (m.dn) {
        let raDn = m.acc;
        if (raDn < 999 && atkAb !== 'no_guard' && defAbRaw !== 'no_guard') {
          if (atkAb === 'victory_star' || atkAb === 'keen_eye') raDn *= 1.1;
          const defEvaDn = Math.max(0, Math.min(6, d.eva ?? 0));
          if (defEvaDn > 0) raDn *= 3 / (3 + defEvaDn);
          if (Math.random() * 100 > raDn) {
            battleSound.statusMove('FAIL');
            await say('그러나 빗나갔다!', 650, sid);
            return { fl: 0 };
          }
        }
        await runFxSafe();
        for (const [k, v] of Object.entries(m.dn) as Array<[StatKey, number]>) {
          await applyStatDrop(d, a, k, v, sid);
        }
        return { fl: 0 };
      }
      if (m.hl) {
        if (a.hp >= a.maxHp && (!m.healStatus || a.sts === 0)) {
          battleSound.statusMove('FAIL');
          await say(`${a.nm}의 체력은 이미 가득 차 있다!`, 650, sid);
          return { fl: 0 };
        }
        await runFxSafe();
        const healedHp = a.hp < a.maxHp;
        const curedStatus = Boolean(m.healStatus && a.sts !== 0);
        a.hp = Math.min(a.maxHp, a.hp + Math.floor(a.maxHp * m.hl));
        if (m.healStatus) {
          a.sts = 0;
          a.slp = 0;
          a.tox = 0;
        }
        if (m.roost) a.roosted = true;
        battleSound.heal();
        syncUi();
        await say(
          curedStatus && healedHp
            ? `${a.nm}의 체력과 상태이상이 모두 회복되었다!`
            : curedStatus
              ? `${a.nm}의 상태이상이 말끔히 회복되었다!`
              : `${a.nm}의 체력이 회복되었다!`,
          650,
          sid
        );
        return { fl: 0 };
      }
      if (m.inf) {
        let effAcc = m.inf === 'TOX' && a.tp.includes('독') ? 999 : m.acc;
        if (effAcc < 999 && atkAb !== 'no_guard' && defAbRaw !== 'no_guard') {
          if (atkAb === 'victory_star' || atkAb === 'keen_eye') effAcc *= 1.1;
          const defEvaInf = Math.max(0, Math.min(6, d.eva ?? 0));
          if (defEvaInf > 0) effAcc *= 3 / (3 + defEvaInf);
          if (Math.random() * 100 > effAcc) {
            battleSound.statusMove('FAIL');
            await say(`그러나 ${a.nm}의 공격은 빗나갔다!`, 650, sid);
            return { fl: 0 };
          }
        }
        if (m.name === '수면가루' && d.tp.includes('풀')) {
          battleSound.statusMove('FAIL');
          await say(`풀 타입인 ${d.nm}에게는 가루가 통하지 않는다!`, 650, sid);
          return { fl: 0 };
        }
        if (effMoveType === '전기' && defAb === 'lightning_rod') {
          await runFxSafe();
          if (d.stg.spa >= 6) {
            battleSound.statusMove('FAIL');
            await say(`${d.nm}의 피뢰침! 하지만 특수공격은 더 이상 오르지 않는다!`, 650, sid);
          } else {
            d.stg.spa = Math.min(6, d.stg.spa + 1);
            battleSound.statStage(true);
            syncUi();
            await say(`${d.nm}의 피뢰침으로 특수공격이 올랐다!`, 650, sid);
          }
          return { fl: 0 };
        }
        if (effMoveType === '불꽃' && defAb === 'flash_fire') {
          await runFxSafe();
          d.flashFireBoosted = true;
          battleSound.powerUp();
          syncUi();
          await say(`${d.nm}의 타오르는불꽃으로 불꽃의 위력이 올라갔다!`, 650, sid);
          return { fl: 0 };
        }
        if (m.inf === 'PAR' && d.tp.includes('땅')) {
          battleSound.statusMove('FAIL');
          await say(`${d.nm}에게는 효과가 없는 것 같다...`, 650, sid);
          return { fl: 0 };
        }
        await runFxSafe();
        if (d.sts !== 0) {
          battleSound.statusMove('FAIL');
          await say(`${josa(d.nm, '은', '는')} 이미 상태이상 상태다!`, 650, sid);
        } else if (!(await infSt(d, m.inf, sid, a))) {
          battleSound.statusMove('FAIL');
          await say(`${d.nm}에게는 효과가 없었다...`, 650, sid);
        }
        return { fl: 0 };
      }
      if (m.cf) {
        await runFxSafe();
        if (d.cf > 0) {
          battleSound.statusMove('FAIL');
          await say('이미 혼란 상태다!', 650, sid);
        } else {
          d.cf = 2 + Math.floor(Math.random() * 3);
          battleSound.statusMove('CF');
          await say(`${josa(d.nm, '은', '는')} 혼란에 빠졌다!`, 600, sid);
        }
        return { fl: 0 };
      }
      if (m.seed) {
        let raSeed = m.acc;
        if (raSeed < 999 && atkAb !== 'no_guard' && defAbRaw !== 'no_guard') {
          if (atkAb === 'victory_star' || atkAb === 'keen_eye') raSeed *= 1.1;
          const defEvaSeed = Math.max(0, Math.min(6, d.eva ?? 0));
          if (defEvaSeed > 0) raSeed *= 3 / (3 + defEvaSeed);
          if (Math.random() * 100 > raSeed) {
            battleSound.statusMove('FAIL');
            await say('그러나 빗나갔다!', 650, sid);
            return { fl: 0 };
          }
        }
        await runFxSafe();
        if (d.tp.includes('풀') || d.seed) {
          battleSound.statusMove('FAIL');
          await say(`${d.nm}에게는 효과가 없었다...`, 650, sid);
        } else {
          d.seed = 1;
          battleSound.statusMove('SEED');
          syncUi();
          await say(`${d.nm}에게 씨앗을 심었다!`, 600, sid);
        }
        return { fl: 0 };
      }
      if (m.curse) {
        if (a.tp.includes('고스트')) {
          if (d.cursed) {
            battleSound.statusMove('FAIL');
            await say(`${josa(d.nm, '은', '는')} 이미 저주에 걸려 있다!`, 650, sid);
            return { fl: 0 };
          }
          await runFxSafe();
          a.hp = Math.max(0, a.hp - Math.floor(a.maxHp / 2));
          d.cursed = 1;
          battleSound.statusMove('TOX');
          syncUi();
          await say(`${josa(a.nm, '은', '는')} 자신의 체력을 깎아 ${d.nm}에게 저주를 걸었다!`, 650, sid);
          return { fl: 0 };
        }
        await runFxSafe();
        for (const [k, v] of [
          ['spe', -1],
          ['atk', 1],
          ['def', 1],
        ] as Array<[StatKey, number]>) {
          const prev = a.stg[k];
          const next = Math.max(-6, Math.min(6, prev + v));
          a.stg[k] = next;
          syncUi();
          if (prev !== next) {
            battleSound.statStage(v > 0);
            await say(`${a.nm}의 ${josa(STAT_KO[k], '이', '가')} ${v > 0 ? '올랐다!' : '떨어졌다!'}`, 450, sid);
          }
        }
        return { fl: 0 };
      }
      if (m.evaUp) {
        await runFxSafe();
        const prev = a.eva ?? 0;
        const next = Math.min(6, prev + m.evaUp);
        a.eva = next;
        syncUi();
        if (prev === next) {
          battleSound.statusMove('FAIL');
          await say(`${a.nm}의 회피율은 더 이상 오르지 않는다!`, 480, sid);
        } else {
          battleSound.statStage(true, m.evaUp >= 2);
          await say(
            `${a.nm}의 회피율이 ${m.evaUp >= 2 ? '크게 올랐다!' : '올랐다!'}`,
            520,
            sid
          );
        }
        return { fl: 0 };
      }
      if (m.up) {
        await runFxSafe();
        const entries = Object.entries(m.up) as Array<[StatKey, number]>;
        let raisedAny = false;
        let maxBoost = 1;
        for (const [k, v] of entries) {
          const prev = a.stg[k];
          const next = Math.max(-6, Math.min(6, prev + v));
          if (v > 0 && next > prev) {
            raisedAny = true;
            if (v > maxBoost) maxBoost = v;
          }
          a.stg[k] = next;
          syncUi();
          if (prev === next) {
            battleSound.statusMove('FAIL');
            await say(`${a.nm}의 ${josa(STAT_KO[k], '은', '는')} 더 이상 ${v > 0 ? '오르지' : '떨어지지'} 않는다!`, 480, sid);
          } else {
            if (v > 0) battleSound.statStage(true, v >= 2);
            else battleSound.statStage(false, v <= -2);
            await say(
              `${a.nm}의 ${josa(STAT_KO[k], '이', '가')} ${
                v > 0
                  ? v >= 2
                    ? '크게 올랐다!'
                    : '올랐다!'
                  : v <= -2
                    ? '크게 떨어졌다!'
                    : '떨어졌다!'
              }`,
              480,
              sid
            );
          }
        }
        if (raisedAny && maxBoost >= 2) battleSound.powerUp();
        return { fl: 0 };
      }
    }

    const wType = wTypeNow;
    let ra =
      m.acc >= 999 || atkAb === 'no_guard' || defAbRaw === 'no_guard'
        ? 999
        : wType === 'HAIL' && m.name === '눈보라'
          ? 100
          : (wType === 'RAIN' || wType === 'RAIN_BASE') && (m.name === '번개' || m.name === '폭풍')
            ? 100
            : (wType === 'SUN' || wType === 'SUN_EX') &&
                (m.name === '번개' || m.name === '폭풍')
              ? 50
              : m.acc;
    if (ra < 999 && (atkAb === 'victory_star' || atkAb === 'keen_eye')) {
      ra *= 1.1;
    }
    const defEvaMain = Math.max(0, Math.min(6, d.eva ?? 0));
    if (ra < 999 && defEvaMain > 0 && atkAb !== 'no_guard' && defAbRaw !== 'no_guard') {
      ra *= 3 / (3 + defEvaMain);
    }
    if (ra < 999 && Math.random() * 100 > ra) {
      await say(`그러나 ${a.nm}의 공격은 빗나갔다!`, 650, sid);
      if (m.name === '무릎차기' && a.hp > 0) {
        a.hp = Math.max(0, a.hp - Math.max(1, Math.floor(a.maxHp / 2)));
        battleSound.hit(1.5);
        syncUi();
        await say(`${josa(a.nm, '은', '는')} 기세가 남아 지면에 세게 부딪혔다!`, 620, sid);
      }
      return { fl: 0 };
    }

    if (effMoveType === '전기' && defAb === 'lightning_rod') {
      d.stg.spa = Math.min(6, d.stg.spa + 1);
      battleSound.statStage(true);
      syncUi();
      await say(`${d.nm}의 피뢰침이 전기 기술을 흡수했다!`, 650, sid);
      return { fl: 0 };
    }
    if (effMoveType === '전기' && defAb === 'volt_absorb') {
      const heal = Math.max(1, Math.floor(d.maxHp / 4));
      d.hp = Math.min(d.maxHp, d.hp + heal);
      battleSound.heal();
      syncUi();
      await say(`${d.nm}의 축전으로 전기 공격을 흡수해 체력을 회복했다!`, 650, sid);
      return { fl: 0 };
    }
    if (effMoveType === '물' && defAb === 'water_absorb') {
      const heal = Math.max(1, Math.floor(d.maxHp / 4));
      d.hp = Math.min(d.maxHp, d.hp + heal);
      battleSound.heal();
      syncUi();
      await say(`${d.nm}의 저수로 물 공격을 흡수해 체력을 회복했다!`, 650, sid);
      return { fl: 0 };
    }
    if (effMoveType === '물' && defAb === 'storm_drain') {
      d.stg.spa = Math.min(6, d.stg.spa + 1);
      battleSound.statStage(true);
      syncUi();
      await say(`${d.nm}의 마중물이 물 기술을 흡수해 특수공격이 올랐다!`, 650, sid);
      return { fl: 0 };
    }
    if (effMoveType === '불꽃' && defAb === 'flash_fire') {
      d.flashFireBoosted = true;
      battleSound.powerUp();
      syncUi();
      await say(`${d.nm}의 타오르는불꽃으로 불꽃의 위력이 올라갔다!`, 650, sid);
      return { fl: 0 };
    }

    if (wType === 'RAIN' && effMoveType === '불꽃') {
      await say('시작의 바다의 강한 비로 불꽃 공격이 사라졌다!', 650, sid);
      return { fl: 0 };
    }
    if (wType === 'SUN_EX' && effMoveType === '물') {
      await say('끝의 대지의 강렬한 햇살로 물 공격이 증발했다!', 650, sid);
      return { fl: 0 };
    }
    if (calcEff(m, a, d) === 0) {
      if (defAb === 'levitate' && effMoveType === '땅' && !m.hitFly) {
        await say(`${d.nm}의 부유 특성 덕분에 땅 타입 공격이 닿지 않는다!`, 650, sid);
      } else {
        await say(`${d.nm}에게는 효과가 없는 것 같다...`, 650, sid);
      }
      if (m.name === '무릎차기' && a.hp > 0) {
        a.hp = Math.max(0, a.hp - Math.max(1, Math.floor(a.maxHp / 2)));
        battleSound.hit(1.5);
        syncUi();
        await say(`${josa(a.nm, '은', '는')} 기세가 남아 지면에 세게 부딪혔다!`, 620, sid);
      }
      return { fl: 0 };
    }

    if (m.name === '미스트볼' || m.name === '라스트퍼지') {
      if (attackerSlot === 1) snapRef.current.latiSigCount1++;
      else snapRef.current.latiSigCount2++;
    }

    const hits = m.h3
      ? 3
      : m.h2
        ? 2
        : m.mh
          ? m.ash
            ? 3
            : Math.random() < 0.35
              ? 2
              : Math.random() < 0.6
                ? 3
                : 4
          : 1;
    let td = 0;
    let le = 1;
    let acr = 0;
    let msTriggered = 0;
    let solidRockTriggered = 0;
    let thickFatTriggered = 0;
    let sturdyTriggered = 0;
    let disguiseTriggeredNow = false;
    let knockedNow = false;

    for (let h = 0; h < hits; h++) {
      if (d.hp <= 0 || sid !== sessionRef.current) break;
      const atkCls =
        m.name === '화룡점정'
          ? ''
          : m.ds
            ? isFgAttacker
              ? 'a-dp'
              : 'a-de'
            : isFgAttacker
              ? 'a-ap'
              : 'a-ae';
      if (isFgAttacker) setPlayerAnimClass(atkCls);
      else setEnemyAnimClass(atkCls);

      await runFxSafe(() => {
        if (HEAVY_QUAKE_MOVES.has(m.name) || m.power >= 95) {
          triggerQuake();
        }
        if (isFgAttacker) setEnemyAnimClass('a-hit');
        else setPlayerAnimClass('a-hit');

        const res = dmgCalc(a, d, m, defenderSlot);
        le = res.ef;

        if (defAb === 'disguise' && !d.disguiseBroken && res.ef > 0) {
          d.disguiseBroken = true;
          disguiseTriggeredNow = true;
          const maskRecoil = Math.min(d.hp, Math.max(1, Math.floor(d.maxHp / 8)));
          d.hp -= maskRecoil;
          battleSound.hit(0.5);
          syncUi();
          return;
        }

        if (res.cr) acr = 1;
        if (res.msHit) msTriggered = 1;
        if (res.solidRockHit) solidRockTriggered = 1;
        if (res.thickFatHit) thickFatTriggered = 1;
        if (res.sturdyTriggered) sturdyTriggered = 1;

        const act = Math.min(d.hp, res.dmg);
        d.hp -= act;
        td += act;
        if (m.knockOff && d.hp > 0 && act > 0 && !d.knocked) {
          d.knocked = true;
          knockedNow = true;
        }
        if ((effMoveType === '불꽃' || m.name === '열탕') && d.sts === 'FRZ') d.sts = 0;
        battleSound.hit(res.ef, SIGNATURE_MOVES.has(m.name));
        syncUi();
      });

      setPlayerAnimClass('');
      setEnemyAnimClass('');

      if (disguiseTriggeredNow) {
        disguiseTriggeredNow = false;
        await say(`${d.nm}의 탈이 대신 공격을 막아내고 벗겨졌다!`, 620, sid);
        if (sid !== sessionRef.current) return { fl: 0 };
      }
    }

    if (sid !== sessionRef.current) return { fl: 0 };
    if (d.illusionTarget && (td > 0 || d.hp <= 0)) {
      d.illusionTarget = undefined;
      syncUi();
      if (d.hp > 0) {
        await say(`${d.nm}의 일루전이 풀려 정체가 드러났다!`, 620, sid);
      }
    }
    if (msTriggered) await say(`${d.nm}의 멀티스케일로 데미지가 약해졌다!`, 520, sid);
    if (thickFatTriggered) await say(`${d.nm}의 두꺼운지방으로 데미지가 약해졌다!`, 500, sid);
    if (solidRockTriggered) await say(`${d.nm}의 하드록으로 데미지가 경감되었다!`, 500, sid);
    if (sturdyTriggered && d.hp === 1) await say(`${josa(d.nm, '은', '는')} 옹골참으로 버텨냈다!`, 560, sid);
    if (hits > 1) await say(`${hits}번 맞았다!`, 520, sid);
    if (acr) await say('급소에 맞았다!', 500, sid);
    if (le >= 2) await say('효과가 굉장했다!', 550, sid);
    else if (le < 1) await say('효과가 별로인 듯하다...', 550, sid);
    if (knockedNow && d.hp > 0) {
      await say(`${d.nm}의 지닌 도구를 탁쳐서 떨어뜨렸다!`, 520, sid);
    }

    if (td > 0 && sid === sessionRef.current) {
      if (d.hp > 0 && effMoveType === '악' && resolvePokemonAbilityId(d) === 'justified' && d.stg.atk < 6) {
        d.stg.atk = Math.min(6, d.stg.atk + 1);
        battleSound.statStage(true);
        syncUi();
        await say(`${d.nm}의 정의의마음으로 공격이 올랐다!`, 520, sid);
      }
      if (d.hp > 0 && resolvePokemonAbilityId(d) === 'cursed_body' && a.hp > 0 && Math.random() < 0.3) {
        const dropStat: StatKey = a.st.atk >= a.st.spa ? 'atk' : 'spa';
        await say(`${d.nm}의 저주받은바디가 발동했다!`, 460, sid);
        await applyStatDrop(a, d, dropStat, -1, sid);
      }
      if (m.ct && resolvePokemonAbilityId(d) === 'rough_skin' && a.hp > 0 && atkAb !== 'magic_guard') {
        a.hp = Math.max(0, a.hp - Math.max(1, Math.floor(a.maxHp / 8)));
        battleSound.hit(1);
        syncUi();
        await say(`${josa(a.nm, '은', '는')} ${d.nm}의 까칠한피부에 상처를 입었다!`, 550, sid);
      }
      if (m.ct && d.hp <= 0 && resolvePokemonAbilityId(d) === 'aftermath' && a.hp > 0 && atkAb !== 'magic_guard') {
        a.hp = Math.max(0, a.hp - Math.max(1, Math.floor(a.maxHp / 4)));
        battleSound.hit(1.5);
        syncUi();
        await say(`${d.nm}의 유폭으로 ${a.nm}에게 폭발 데미지가 들어갔다!`, 600, sid);
      }
    }

    if (m.dr && td > 0) {
      a.hp = Math.min(a.maxHp, a.hp + Math.max(1, Math.floor(td * m.dr)));
      battleSound.heal();
      syncUi();
      await say(`${d.nm}의 체력을 흡수했다!`, 520, sid);
    }
    if (m.rc && td > 0 && atkAb !== 'magic_guard') {
      a.hp = Math.max(0, a.hp - Math.max(1, Math.floor(td * m.rc)));
      syncUi();
      await say(`${josa(a.nm, '은', '는')} 반동으로 데미지를 입었다!`, 550, sid);
    }
    if (m.selfUp && a.hp > 0) {
      for (const [k, v] of Object.entries(m.selfUp) as Array<[StatKey, number]>) {
        if (a.stg[k] < 6) {
          a.stg[k] = Math.min(6, a.stg[k] + v);
          battleSound.statStage(true, v >= 2);
          syncUi();
          await say(`${a.nm}의 ${josa(STAT_KO[k], '이', '가')} 올랐다!`, 480, sid);
        }
      }
    }
    if (m.sd && a.hp > 0) {
      const loweredLabels: string[] = [];
      let bigDrop = false;
      for (const [k, v] of Object.entries(m.sd) as Array<[StatKey, number]>) {
        a.stg[k] = Math.max(-6, Math.min(6, a.stg[k] + v));
        loweredLabels.push(STAT_KO[k]);
        if (v <= -2) bigDrop = true;
      }
      battleSound.statStage(false, bigDrop);
      syncUi();
      await say(
        `${a.nm}의 ${josa(loweredLabels.join('·'), '이', '가')} ${bigDrop ? '크게 ' : ''}떨어졌다!`,
        520,
        sid
      );
    }
    if (m.ou && a.hp > 0) {
      a.ouc++;
      if (a.ouc >= 2) {
        a.ouc = 0;
        if (!a.cf) {
          a.cf = 2 + Math.floor(Math.random() * 2);
          battleSound.statusMove('CF');
          await say(`${josa(a.nm, '은', '는')} 너무 지쳐서 혼란에 빠졌다!`, 550, sid);
        }
      }
    }

    let fl = m.fakeOut ? 1 : 0;
    const ec = m.ef ? m.ef.c * (atkAb === 'serene_grace' ? 2 : 1) : 0;
    if (d.hp > 0 && m.ef && Math.random() * 100 < ec) {
      if (m.ef.t === 'st' && m.ef.s && m.ef.s !== 'def' && m.ef.s !== 'spd') {
        await infSt(d, m.ef.s as Exclude<StatusCondition, 0>, sid, a);
      } else if (m.ef.t === 'dn' && m.ef.s && m.ef.v !== undefined) {
        await applyStatDrop(d, a, m.ef.s as StatKey, m.ef.v, sid);
      } else if (m.ef.t === 'cf' && !d.cf) {
        d.cf = 2 + Math.floor(Math.random() * 3);
        battleSound.statusMove('CF');
        await say(`${josa(d.nm, '은', '는')} 혼란에 빠졌다!`, 520, sid);
      } else if (m.ef.t === 'fl') {
        fl = 1;
      }
    }

    const activeTeam = getTeam(attackerSlot);

    if (
      !options?.isSummonedLatios &&
      m.name === '라스트퍼지' &&
      isLatiosMon(a) &&
      a.hp > 0 &&
      sid === sessionRef.current
    ) {
      const hasLatiasPartner = activeTeam.some((mon) => isLatiasMon(mon) && mon.hp > 0);
      if (hasLatiasPartner) {
        const healAmt = Math.max(1, Math.floor(a.maxHp / 3));
        a.hp = Math.min(a.maxHp, a.hp + healAmt);
        battleSound.heal();
        if (isFgAttacker) setPlayerAnimClass('eon-heal');
        else setEnemyAnimClass('eon-heal');
        syncUi();
        if (arenaEl && fxCv) {
          await runHealFx(arenaEl, fxCv, ac);
        } else {
          await wait(620);
        }
        if (isFgAttacker) setPlayerAnimClass('');
        else setEnemyAnimClass('');
        await say('라티아스가 회복을 시켜주었다!', 780, sid);
        if (sid !== sessionRef.current) return { fl };
      }
    }

    if (
      !options?.isSummonedLatios &&
      m.name === '미스트볼' &&
      isLatiasMon(a) &&
      a.hp > 0 &&
      sid === sessionRef.current
    ) {
      const latiosPartner = activeTeam.find((mon) => isLatiosMon(mon) && mon.hp > 0);
      if (latiosPartner) {
        await say('라티오스가 부름을 받았습니다!', 700, sid);
        if (sid !== sessionRef.current) return { fl };

        if (isFgAttacker) setPlayerAnimClass('eon-soar');
        else setEnemyAnimClass('eon-soar');
        if (arenaEl && fxCv) {
          await runEonTagFx(arenaEl, fxCv, ac, 'DEPART');
        } else {
          await wait(520);
        }
        if (sid !== sessionRef.current) {
          setSlotOverride(attackerSlot, null);
          return { fl };
        }

        const summonSpriteMon: Pokemon = { ...latiosPartner };
        setSlotOverride(attackerSlot, summonSpriteMon);
        if (isFgAttacker) setPlayerAnimClass('eon-descend');
        else setEnemyAnimClass('eon-descend');
        battleSound.powerUp();
        if (arenaEl && fxCv) {
          await runEonTagFx(arenaEl, fxCv, ac, 'SUMMON');
        } else {
          await wait(560);
        }
        if (isFgAttacker) setPlayerAnimClass('');
        else setEnemyAnimClass('');
        if (sid !== sessionRef.current) {
          setSlotOverride(attackerSlot, null);
          return { fl };
        }

        const lusterMove: Move = { ...MOVES.lusterpurge, cp: MOVES.lusterpurge.pp };
        const summonActor: Pokemon = {
          ...latiosPartner,
          hp: Math.max(1, latiosPartner.hp),
          sts: 0,
          cf: 0,
          taunt: 0,
          stg: { ...latiosPartner.stg },
        };

        if (d.hp > 0) {
          const summonRes = await execAtk(summonActor, d, lusterMove, attackerSlot, sid, {
            isSummonedLatios: true,
          });
          if (summonRes.fl) fl = 1;
        } else {
          if (attackerSlot === 1) snapRef.current.latiSigCount1++;
          else snapRef.current.latiSigCount2++;
          await say(`${getPlayerLabel(attackerSlot)} · ${summonActor.nm}의 ${lusterMove.name}!`, 480, sid);
          if (sid === sessionRef.current) {
            battleSound.signatureMove(lusterMove.name, false);
            if (arenaEl && fxCv) {
              await runMoveFx(arenaEl, fxCv, lusterMove, ac, dc, summonActor, () => {
                battleSound.hit(calcEff(lusterMove, summonActor, d), true);
              }, aw);
            }
          }
        }

        if (sid === sessionRef.current) {
          if (isFgAttacker) setPlayerAnimClass('eon-soar');
          else setEnemyAnimClass('eon-soar');
          await wait(240);
          setSlotOverride(attackerSlot, null);
          if (isFgAttacker) setPlayerAnimClass('eon-descend');
          else setEnemyAnimClass('eon-descend');
          if (arenaEl && fxCv) {
            await runEonTagFx(arenaEl, fxCv, ac, 'RETURN');
          } else {
            await wait(480);
          }
          if (isFgAttacker) setPlayerAnimClass('');
          else setEnemyAnimClass('');
          await say(`${josa(a.nm, '이', '가')} 필드로 돌아왔다!`, 600, sid);
        } else {
          setSlotOverride(attackerSlot, null);
          return { fl };
        }
      }
    }

    if (!options?.isSummonedLatios && (m.name === '미스트볼' || m.name === '라스트퍼지')) {
      await triggerAutoLatiMega(attackerSlot, sid);
    }

    return { fl };
  };

  const endTurnStatusForMon = async (m: Pokemon, o: Pokemon, slot: 1 | 2, sid: number) => {
    if (m.hp <= 0 || sid !== sessionRef.current) return;
    const lbl = `${getPlayerLabel(slot)}의 `;
    const mAb = resolvePokemonAbilityId(m);
    const oAb = o ? resolvePokemonAbilityId(o) : null;
    const effW = getEffectiveWeatherType(snapRef.current.w, m, o);

    if (effW === 'HAIL' && !m.tp.includes('얼음') && mAb !== 'magic_guard') {
      m.hp = Math.max(0, m.hp - Math.max(1, Math.floor(m.maxHp / 16)));
      syncUi();
      await say(`${lbl}${josa(m.nm, '은', '는')} 싸라기눈에 데미지를 입었다!`, 500, sid);
    }
    if (m.hp > 0 && effW === 'SAND' && !m.tp.includes('바위') && !m.tp.includes('땅') && !m.tp.includes('강철') && mAb !== 'magic_guard' && sid === sessionRef.current) {
      m.hp = Math.max(0, m.hp - Math.max(1, Math.floor(m.maxHp / 16)));
      syncUi();
      await say(`${lbl}${josa(m.nm, '은', '는')} 모래바람에 데미지를 입었다!`, 500, sid);
    }
    if (m.hp > 0 && mAb === 'solar_power' && (effW === 'SUN' || effW === 'SUN_EX') && sid === sessionRef.current) {
      m.hp = Math.max(0, m.hp - Math.max(1, Math.floor(m.maxHp / 8)));
      syncUi();
      await say(`${lbl}${m.nm}의 선파워로 체력이 줄어들었다!`, 500, sid);
    }
    if (m.hp > 0 && snapRef.current.terrain?.type === 'GRASSY' && m.hp < m.maxHp && sid === sessionRef.current) {
      m.hp = Math.min(m.maxHp, m.hp + Math.max(1, Math.floor(m.maxHp / 16)));
      battleSound.heal();
      syncUi();
      await say(`그래스필드로 ${lbl}${m.nm}의 체력이 조금 회복되었다!`, 480, sid);
    }
    if (m.hp > 0 && mAb === 'hydration' && (effW === 'RAIN' || effW === 'RAIN_BASE') && m.sts !== 0 && sid === sessionRef.current) {
      m.sts = 0;
      m.slp = 0;
      m.tox = 0;
      battleSound.heal();
      syncUi();
      await say(`${lbl}${m.nm}의 촉촉바디로 상태이상이 말끔히 회복되었다!`, 500, sid);
    }
    if (m.hp <= 0 || sid !== sessionRef.current) return;
    if (mAb !== 'magic_guard') {
      if (m.sts === 'BRN') {
        m.hp = Math.max(0, m.hp - Math.max(1, Math.floor(m.maxHp / 16)));
        syncUi();
        await say(`${lbl}${josa(m.nm, '은', '는')} 화상 데미지를 입었다!`, 500, sid);
      } else if (m.sts === 'PSN') {
        m.hp = Math.max(0, m.hp - Math.max(1, Math.floor(m.maxHp / 8)));
        syncUi();
        await say(`${lbl}${josa(m.nm, '은', '는')} 독 데미지를 입었다!`, 500, sid);
      } else if (m.sts === 'TOX') {
        m.hp = Math.max(0, m.hp - Math.max(1, Math.floor((m.maxHp / 16) * m.tox++)));
        syncUi();
        await say(`${lbl}${josa(m.nm, '은', '는')} 맹독 데미지를 입었다!`, 500, sid);
      }
      if (m.hp > 0 && m.cursed && sid === sessionRef.current) {
        m.hp = Math.max(0, m.hp - Math.max(1, Math.floor(m.maxHp / 4)));
        battleSound.statusMove('TOX');
        syncUi();
        await say(`${lbl}${josa(m.nm, '은', '는')} 저주로 인해 체력이 깎였다!`, 500, sid);
      }
      if (m.hp > 0 && m.seed && o && o.hp > 0 && sid === sessionRef.current) {
        const d = Math.max(1, Math.floor(m.maxHp / 8));
        m.hp = Math.max(0, m.hp - d);
        o.hp = Math.min(o.maxHp, o.hp + d);
        syncUi();
        await say(`${lbl}${m.nm}의 체력이 씨뿌리기로 흡수되었다!`, 500, sid);
      }
      if (m.hp > 0 && o && o.hp > 0 && oAb === 'bad_dreams' && m.sts === 'SLP' && sid === sessionRef.current) {
        m.hp = Math.max(0, m.hp - Math.max(1, Math.floor(m.maxHp / 8)));
        battleSound.statusMove('TOX');
        syncUi();
        await say(`${o.nm}의 나이트메어로 ${lbl}${m.nm}에게 악몽 데미지가 들어갔다!`, 500, sid);
      }
    }
    if (m.hp > 0 && mAb === 'speed_boost' && m.stg.spe < 6 && sid === sessionRef.current) {
      m.stg.spe = Math.min(6, m.stg.spe + 1);
      battleSound.statStage(true);
      syncUi();
      await say(`${lbl}${m.nm}의 가속으로 스피드가 올랐다!`, 480, sid);
    }
  };

  const announceZygardeIfNeeded = async (sid: number) => {
    for (const slot of [1, 2] as const) {
      const mon = getMon(slot);
      if (mon.hp > 0 && mon.hp <= mon.maxHp * 0.5 && mon.swarmChange && !mon.zygarde100) {
        await transformZygarde100(mon, slot, sid);
        if (sid !== sessionRef.current) return;
      }
    }
  };

  const performSwitchIn = async (
    slot: 1 | 2,
    targetIndex: number,
    forced: boolean,
    sid: number
  ) => {
    const s = snapRef.current;
    const oldMon = getMon(slot);
    oldMon.protectKind = 0;
    oldMon.protectConsecutive = 0;
    oldMon.illusionTarget = undefined;
    oldMon.flashFireBoosted = false;
    oldMon.liberoUsed = false;
    oldMon.copiedAbility = undefined;
    if (oldMon.id === 681 && oldMon.bladeForm) {
      oldMon.bladeForm = false;
      oldMon.st.atk = calcStat(50);
      oldMon.st.def = calcStat(140);
      oldMon.st.spa = calcStat(50);
      oldMon.st.spd = calcStat(140);
    }

    if (oldMon.hp > 0) {
      const oAb = resolvePokemonAbilityId(oldMon);
      if (oAb === 'regenerator' && oldMon.hp < oldMon.maxHp) {
        oldMon.hp = Math.min(oldMon.maxHp, oldMon.hp + Math.max(1, Math.floor(oldMon.maxHp / 3)));
        battleSound.heal();
        syncUi();
        await say(`${getPlayerLabel(slot)}의 ${oldMon.nm}은(는) 재생력으로 체력을 회복했다!`, 600, sid);
        if (sid !== sessionRef.current) return;
      } else if (oAb === 'natural_cure' && oldMon.sts !== 0) {
        oldMon.sts = 0;
        oldMon.slp = 0;
        oldMon.tox = 0;
        battleSound.heal();
        syncUi();
        await say(`${getPlayerLabel(slot)}의 ${oldMon.nm}은(는) 자연회복으로 상태이상이 나았다!`, 580, sid);
        if (sid !== sessionRef.current) return;
      }
    }

    oldMon.stg = { atk: 0, def: 0, spa: 0, spd: 0, spe: 0 };
    oldMon.eva = 0;
    oldMon.cf = 0;
    oldMon.seed = 0;
    oldMon.cursed = 0;
    oldMon.taunt = 0;
    oldMon.roosted = false;
    oldMon.chargingMove = null;
    oldMon.turnsOnField = 0;
    oldMon.ouc = 0;
    oldMon.regiSynergyApplied = false;
    if (oldMon.sts === 'TOX') oldMon.tox = 1;

    if (!forced) {
      await say(`${getPlayerLabel(slot)}: 돌아와! ${oldMon.nm}!`, 550, sid);
      if (sid !== sessionRef.current) return;
    }

    if (slot === 1) s.i1 = targetIndex;
    else s.i2 = targetIndex;

    const entering = getMon(slot);
    entering.turnsOnField = 0;
    entering.roosted = false;
    entering.chargingMove = null;
    entering.regiSynergyApplied = false;
    entering.protectKind = 0;
    entering.protectConsecutive = 0;

    const isFg = isForegroundSlot(slot);
    if (isFg) setPlayerAnimClass('');
    else setEnemyAnimClass('');
    ballBurst(isFg, slot === 1 ? '#38bdf8' : '#fb7185');
    syncUi();
    await say(`${getPlayerLabel(slot)}: 가랏! ${entering.nm}!`, 650, sid);
    if (sid !== sessionRef.current) return;
    if (entering.shiny) {
      await playShinyEntryFx(slot, entering, sid);
      if (sid !== sessionRef.current) return;
    }

    const hasSr = slot === 1 ? s.sr1 : s.sr2;
    if (hasSr) {
      await applyStealthRock(entering, slot, sid);
      if (sid !== sessionRef.current) return;
      if (entering.hp <= 0) {
        if (isFg) setPlayerAnimClass('fnt');
        else setEnemyAnimClass('fnt');
        await say(`${getPlayerLabel(slot)}의 ${josa(entering.nm, '은', '는')} 쓰러졌다!`, 700, sid);
      }
    }
    if (entering.hp > 0 && sid === sessionRef.current) {
      await applyRegiSynergyOnEntry(entering, slot, sid);
    }
    if (entering.hp > 0 && sid === sessionRef.current) {
      await triggerAutoLatiMega(slot, sid);
    }
    if (entering.hp > 0 && sid === sessionRef.current) {
      await triggerEntryAbility(entering, getMon(slot === 1 ? 2 : 1), slot, sid);
    }
  };

  const performBagItem = async (slot: 1 | 2, item: 'hp' | 'fh', sid: number) => {
    const s = snapRef.current;
    const bag = slot === 1 ? s.bag1 : s.bag2;
    const mon = getMon(slot);
    if (bag[item] <= 0 || mon.hp <= 0) return;
    bag[item]--;

    if (item === 'hp') {
      mon.hp = Math.min(mon.maxHp, mon.hp + 120);
      battleSound.heal();
      syncUi();
      await say(`${getPlayerLabel(slot)}: 고급상처약으로 ${mon.nm}의 체력이 회복되었다!`, 750, sid);
    } else {
      mon.sts = 0;
      mon.cf = 0;
      mon.slp = 0;
      mon.tox = 0;
      battleSound.heal();
      syncUi();
      await say(`${getPlayerLabel(slot)}: 만병통치제로 ${mon.nm}의 상태이상이 회복되었다!`, 750, sid);
    }
  };

  const promptNextStateAfterAction = async (sid: number) => {
    if (sid !== sessionRef.current) return;
    const s = snapRef.current;

    const p1Alive = s.t1.some((m) => m.hp > 0);
    const p2Alive = s.t2.some((m) => m.hp > 0);

    if (!p1Alive || !p2Alive) {
      s.over = true;
      s.busy = false;
      s.forcedSwitchQueue = [];
      const winnerSlot: 1 | 2 = p1Alive ? 1 : 2;
      s.winner = winnerSlot;
      const winName = winnerSlot === 1 ? p1Name : p2Name;
      const loseName = winnerSlot === 1 ? p2Name : p1Name;
      battleSound.playBgm('VICTORY');
      syncUi();
      await say(
        `🏆 P${winnerSlot} ${josa(winName, '이', '가')} P${winnerSlot === 1 ? 2 : 1} ${loseName}와의 멀티 실전배틀에서 승리했다!!`,
        950,
        sid
      );
      return;
    }

    const needSwitch: Array<1 | 2> = [];
    if (s.t1[s.i1].hp <= 0) needSwitch.push(1);
    if (s.t2[s.i2].hp <= 0) needSwitch.push(2);

    if (needSwitch.length > 0) {
      s.forcedSwitchQueue = needSwitch;
      const nextSlot = needSwitch[0];
      s.perspective = nextSlot;
      s.busy = false;
      syncUi();

      // Re-sync sprite visibility for new perspective
      setPlayerAnimClass(getMon(nextSlot).hp <= 0 ? 'fnt' : '');
      setEnemyAnimClass(getMon(nextSlot === 1 ? 2 : 1).hp <= 0 ? 'fnt' : '');
      setMenuView('SWITCH');
      const nextName = nextSlot === 1 ? p1Name : p2Name;
      updateDialogue(`P${nextSlot} ${nextName}: 다음 포켓몬을 선택하세요!`);
      return;
    }

    // Normal next turn -> Switch back to Player 1 perspective immediately
    s.perspective = 1;
    s.p1Pending = null;
    s.gArm1 = false;
    s.gArm2 = false;
    s.busy = false;
    syncUi();

    setPlayerAnimClass(s.t1[s.i1].hp <= 0 ? 'fnt' : '');
    setEnemyAnimClass(s.t2[s.i2].hp <= 0 ? 'fnt' : '');
    setMenuView('MAIN');
    updateDialogue(`P1 ${p1Name}의 차례! ${josa(s.t1[s.i1].nm, '은', '는')} 무엇을 할까?`);
  };

  const handleFlinchedActor = async (
    victim: Pokemon,
    attacker: Pokemon,
    victimSlot: 1 | 2,
    sid: number
  ): Promise<boolean> => {
    const vAb = resolvePokemonAbilityId(victim);
    const broken = isDefenderAbilityBroken(attacker, vAb);
    if (!broken && vAb === 'inner_focus') {
      await say(`${getPlayerLabel(victimSlot)}의 ${victim.nm}은(는) 정신력으로 풀죽지 않았다!`, 560, sid);
      return false;
    }
    victim.chargingMove = null;
    await say(`${getPlayerLabel(victimSlot)}의 ${josa(victim.nm, '은', '는')} 풀죽어서 움직일 수 없다!`, 650, sid);
    if (vAb === 'steadfast' && victim.stg.spe < 6 && sid === sessionRef.current) {
      victim.stg.spe = Math.min(6, victim.stg.spe + 1);
      battleSound.statStage(true);
      syncUi();
      await say(`${victim.nm}의 불굴의마음으로 스피드가 올랐다!`, 550, sid);
    }
    return true;
  };

  const resolveMultiTurn = async (a1: MultiPendingAction, a2: MultiPendingAction) => {
    const sid = sessionRef.current;
    const s = snapRef.current;
    s.busy = true;
    s.p1Pending = null;
    getMon(1).protectKind = 0;
    getMon(2).protectKind = 0;
    syncUi();

    const p1FaintedFlags = { done: false };
    const p2FaintedFlags = { done: false };

    const handlePostHitFaint = async (
      attacker: Pokemon,
      attackerSlot: 1 | 2,
      defender: Pokemon,
      defenderSlot: 1 | 2
    ) => {
      if (sid !== sessionRef.current) return;
      await announceZygardeIfNeeded(sid);
      if (sid !== sessionRef.current) return;

      if (defender.hp <= 0 && !(defenderSlot === 1 ? p1FaintedFlags.done : p2FaintedFlags.done)) {
        if (defenderSlot === 1) p1FaintedFlags.done = true;
        else p2FaintedFlags.done = true;
        if (isForegroundSlot(defenderSlot)) setPlayerAnimClass('fnt');
        else setEnemyAnimClass('fnt');
        await say(`${getPlayerLabel(defenderSlot)}의 ${josa(defender.nm, '은', '는')} 쓰러졌다!`, 750, sid);
        if (sid !== sessionRef.current) return;
        await triggerKillTransform(attacker, attackerSlot, sid);
      }

      if (attacker.hp <= 0 && !(attackerSlot === 1 ? p1FaintedFlags.done : p2FaintedFlags.done)) {
        if (attackerSlot === 1) p1FaintedFlags.done = true;
        else p2FaintedFlags.done = true;
        if (isForegroundSlot(attackerSlot)) setPlayerAnimClass('fnt');
        else setEnemyAnimClass('fnt');
        await say(`${getPlayerLabel(attackerSlot)}의 ${josa(attacker.nm, '은', '는')} 쓰러졌다!`, 750, sid);
      }
    };

    // Phase 1: Switches & Bag items resolve before attacks
    const nonMoveSlots: Array<{ slot: 1 | 2; act: MultiPendingAction }> = [];
    if (a1.type !== 'MOVE') nonMoveSlots.push({ slot: 1, act: a1 });
    if (a2.type !== 'MOVE') nonMoveSlots.push({ slot: 2, act: a2 });

    // Faster active Pokémon switches/heals first if both non-move
    if (nonMoveSlots.length === 2) {
      if (getSpeed(getMon(2), getMon(1)) > getSpeed(getMon(1), getMon(2))) {
        nonMoveSlots.reverse();
      }
    }

    for (const entry of nonMoveSlots) {
      if (sid !== sessionRef.current) return;
      if (entry.act.type === 'SWITCH') {
        await performSwitchIn(entry.slot, entry.act.targetIndex, false, sid);
      } else if (entry.act.type === 'BAG') {
        await performBagItem(entry.slot, entry.act.item, sid);
      }
    }
    if (sid !== sessionRef.current) return;

    // Phase 2: Armed gimmicks activate before moves
    const moveEntries: Array<{
      slot: 1 | 2;
      moveIndex: number;
      armGimmick: boolean;
    }> = [];
    if (a1.type === 'MOVE' && getMon(1).hp > 0) {
      moveEntries.push({ slot: 1, moveIndex: a1.moveIndex, armGimmick: a1.armGimmick });
    }
    if (a2.type === 'MOVE' && getMon(2).hp > 0) {
      moveEntries.push({ slot: 2, moveIndex: a2.moveIndex, armGimmick: a2.armGimmick });
    }

    // Activate gimmicks for move users that armed them (in speed order)
    const gimmickUsers = moveEntries.filter((e) => e.armGimmick);
    if (gimmickUsers.length === 2 && getSpeed(getMon(2), getMon(1)) > getSpeed(getMon(1), getMon(2))) {
      gimmickUsers.reverse();
    }
    for (const gUser of gimmickUsers) {
      if (sid !== sessionRef.current) return;
      await evoForSlot(gUser.slot, getMon(gUser.slot), sid);
    }
    if (sid !== sessionRef.current) return;

    // Phase 3: Move Execution Order
    if (moveEntries.length === 1) {
      const only = moveEntries[0];
      const foeSlot: 1 | 2 = only.slot === 1 ? 2 : 1;
      const attacker = getMon(only.slot);
      const defender = getMon(foeSlot);
      if (attacker.hp > 0 && defender.hp > 0) {
        const mv = attacker.mv[only.moveIndex];
        await execAtk(attacker, defender, mv, only.slot, sid, {
          foeMoveCat: '변화',
          foeAlreadyMoved: true,
        });
        await handlePostHitFaint(attacker, only.slot, defender, foeSlot);
      }
    } else if (moveEntries.length === 2) {
      const m1 = getMon(1);
      const m2 = getMon(2);
      const mv1 = m1.mv[a1.type === 'MOVE' ? a1.moveIndex : 0];
      const mv2 = m2.mv[a2.type === 'MOVE' ? a2.moveIndex : 0];
      const pr1 = getMovePriority(mv1, m1);
      const pr2 = getMovePriority(mv2, m2);
      let p1First: boolean;
      if (pr1 !== pr2) {
        p1First = pr1 > pr2;
      } else {
        const sp1 = getSpeed(m1, m2);
        const sp2 = getSpeed(m2, m1);
        p1First = sp1 === sp2 ? Math.random() < 0.5 : sp1 > sp2;
      }

      const firstSlot: 1 | 2 = p1First ? 1 : 2;
      const secondSlot: 1 | 2 = p1First ? 2 : 1;
      const firstMon = getMon(firstSlot);
      const secondMon = getMon(secondSlot);
      const firstMv = p1First ? mv1 : mv2;
      const secondMv = p1First ? mv2 : mv1;

      if (firstMon.hp > 0 && secondMon.hp > 0) {
        const r = await execAtk(firstMon, secondMon, firstMv, firstSlot, sid, {
          foeMoveCat: secondMv.cat,
          foeAlreadyMoved: false,
        });
        await handlePostHitFaint(firstMon, firstSlot, secondMon, secondSlot);

        if (sid === sessionRef.current && firstMon.hp > 0 && secondMon.hp > 0) {
          const flinched = r.fl
            ? await handleFlinchedActor(secondMon, firstMon, secondSlot, sid)
            : false;
          if (!flinched && sid === sessionRef.current) {
            await execAtk(secondMon, firstMon, secondMv, secondSlot, sid, {
              foeMoveCat: firstMv.cat,
              foeAlreadyMoved: true,
            });
            await handlePostHitFaint(secondMon, secondSlot, firstMon, firstSlot);
          }
        }
      }
    }

    if (sid !== sessionRef.current) return;

    // Phase 4: End of Turn
    const cur1 = getMon(1);
    const cur2 = getMon(2);
    cur1.roosted = false;
    cur2.roosted = false;
    cur1.protectKind = 0;
    cur2.protectKind = 0;

    if (cur1.hp > 0) {
      await endTurnStatusForMon(cur1, cur2, 1, sid);
      if (cur1.hp <= 0 && !p1FaintedFlags.done) {
        p1FaintedFlags.done = true;
        if (isForegroundSlot(1)) setPlayerAnimClass('fnt');
        else setEnemyAnimClass('fnt');
        await say(`${getPlayerLabel(1)}의 ${josa(cur1.nm, '은', '는')} 쓰러졌다!`, 700, sid);
      }
    }
    if (cur2.hp > 0 && sid === sessionRef.current) {
      await endTurnStatusForMon(cur2, cur1, 2, sid);
      if (cur2.hp <= 0 && !p2FaintedFlags.done) {
        p2FaintedFlags.done = true;
        if (isForegroundSlot(2)) setPlayerAnimClass('fnt');
        else setEnemyAnimClass('fnt');
        await say(`${getPlayerLabel(2)}의 ${josa(cur2.nm, '은', '는')} 쓰러졌다!`, 700, sid);
      }
    }
    if (sid !== sessionRef.current) return;

    await announceZygardeIfNeeded(sid);
    if (sid !== sessionRef.current) return;

    for (const mon of [cur1, cur2]) {
      if (mon.hp > 0) {
        mon.turnsOnField = (mon.turnsOnField ?? 0) + 1;
        if (mon.taunt && mon.taunt > 0) {
          mon.taunt--;
          if (mon.taunt === 0) {
            await say(`${mon.nm}의 도발이 풀렸다!`, 480, sid);
          }
        }
      }
    }

    if (s.scr1.ls > 0) s.scr1.ls--;
    if (s.scr1.rf > 0) s.scr1.rf--;
    if (s.scr2.ls > 0) s.scr2.ls--;
    if (s.scr2.rf > 0) s.scr2.rf--;

    if (s.w) {
      s.w.t--;
      if (s.w.t <= 0) {
        const wt = s.w.type;
        s.w = null;
        syncUi();
        const weatherEndMsg =
          wt === 'HAIL'
            ? '싸라기눈이 그쳤다!'
            : wt === 'RAIN'
              ? '시작의 바다의 폭우가 잦아들었다!'
              : wt === 'RAIN_BASE'
                ? '비가 그쳤다!'
                : wt === 'SAND'
                  ? '모래바람이 잦아들었다!'
                  : wt === 'SUN_EX'
                    ? '끝의 대지의 강렬한 햇살이 잦아들었다!'
                    : wt === 'DELTA'
                      ? '델타스트림의 난기류가 잦아들었다!'
                      : '햇살이 원래대로 돌아왔다!';
        await say(weatherEndMsg, 600, sid);
      } else {
        syncUi();
      }
    }

    if (s.terrain) {
      s.terrain.t--;
      if (s.terrain.t <= 0) {
        s.terrain = null;
        syncUi();
        await say('그래스필드가 원래대로 돌아왔다!', 550, sid);
      } else {
        syncUi();
      }
    }

    await promptNextStateAfterAction(sid);
  };

  const commitPlayerAction = async (action: MultiPendingAction) => {
    const s = snapRef.current;
    if (s.busy || s.over) return;

    if (s.perspective === 1) {
      // Save P1's secret decision & flip immediately to P2!
      s.p1Pending = action;
      s.gArm1 = false;
      s.perspective = 2;
      syncUi();
      setPlayerAnimClass(s.t2[s.i2].hp <= 0 ? 'fnt' : '');
      setEnemyAnimClass(s.t1[s.i1].hp <= 0 ? 'fnt' : '');
      setMenuView('MAIN');
      updateDialogue(
        `P1 ${josa(p1Name, '이', '가')} 선택을 마쳤다! 바로 P2 ${p2Name}의 차례! ${josa(s.t2[s.i2].nm, '은', '는')} 무엇을 할까?`
      );
      return;
    }

    // perspective === 2 -> Both actions collected -> Resolve turn!
    const p1Act = s.p1Pending;
    if (!p1Act) return;
    s.gArm2 = false;
    await resolveMultiTurn(p1Act, action);
  };

  const handleUseMove = (moveIdx: number) => {
    const s = snapRef.current;
    if (s.busy || s.over) return;
    battleSound.uiMenu('MOVE');
    const armGimmick = s.perspective === 1 ? s.gArm1 : s.gArm2;
    void commitPlayerAction({ type: 'MOVE', moveIndex: moveIdx, armGimmick });
  };

  const handleSwitchPokemon = async (ni: number, forced: boolean) => {
    const s = snapRef.current;
    if ((s.busy && !forced) || s.over) return;
    battleSound.uiMenu('CONFIRM');

    if (forced) {
      const sid = sessionRef.current;
      const activeSlot = s.perspective;
      s.busy = true;
      if (activeSlot === 1) s.gArm1 = false;
      else s.gArm2 = false;
      syncUi();

      await performSwitchIn(activeSlot, ni, true, sid);
      if (sid !== sessionRef.current) return;

      // Remove this slot from forcedSwitchQueue & check next
      s.forcedSwitchQueue = s.forcedSwitchQueue.filter((x) => x !== activeSlot);
      await promptNextStateAfterAction(sid);
      return;
    }

    void commitPlayerAction({ type: 'SWITCH', targetIndex: ni });
  };

  const handleUseBag = async (item: 'hp' | 'fh') => {
    const s = snapRef.current;
    if (s.busy || s.over) return;
    const mon = getMon(s.perspective);
    if (item === 'hp' && mon.hp === mon.maxHp) {
      await say('이미 체력이 가득 차 있다!', 700);
      return;
    }
    if (item === 'fh' && !mon.sts && !mon.cf) {
      await say('상태이상에 걸려 있지 않다!', 700);
      return;
    }
    battleSound.uiMenu('CONFIRM');
    void commitPlayerAction({ type: 'BAG', item });
  };

  const handleTryRun = async () => {
    const s = snapRef.current;
    if (s.busy || s.over) return;
    battleSound.uiMenu('RUN');
    const sid = sessionRef.current;
    await say('안돼! 멀티 실전배틀에서는 도망칠 수 없다!', 750, sid);
    if (sid !== sessionRef.current) return;
    const curSlot = snapRef.current.perspective;
    const curName = curSlot === 1 ? p1Name : p2Name;
    updateDialogue(`P${curSlot} ${curName}의 차례! ${josa(getMon(curSlot).nm, '은', '는')} 무엇을 할까?`);
  };

  const handleToggleGimmick = () => {
    const s = snapRef.current;
    if (s.busy || s.over) return;
    const slot = s.perspective;
    const isUsed = slot === 1 ? s.gUsed1 : s.gUsed2;
    const isPlateClaimed =
      slot === 1 ? s.arceusPlateClaimed1 : s.arceusPlateClaimed2;
    const p = getMon(slot);
    if (p.gk === 'PLATE') {
      if (isUsed && !isPlateClaimed) return;
      battleSound.uiMenu('GIMMICK', true);
      setPlateModal(true);
      return;
    }
    if (isUsed) return;
    const team = getTeam(slot);
    const hasFusionPartner = team.some((m) => m.id === 643 || m.id === 644);
    if (p.id === 646 && !p.kyuremForm && hasFusionPartner) {
      battleSound.uiMenu('GIMMICK', true);
      setFusionModal(true);
      return;
    }
    if (slot === 1) {
      const next = !s.gArm1;
      battleSound.uiMenu('GIMMICK', next);
      s.gArm1 = next;
    } else {
      const next = !s.gArm2;
      battleSound.uiMenu('GIMMICK', next);
      s.gArm2 = next;
    }
    syncUi();
  };

  const handleConfirmPlate = async (plateType: PokemonType) => {
    setPlateModal(false);
    const s = snapRef.current;
    const slot = s.perspective;
    const isUsed = slot === 1 ? s.gUsed1 : s.gUsed2;
    const isPlateClaimed =
      slot === 1 ? s.arceusPlateClaimed1 : s.arceusPlateClaimed2;
    if (s.busy || s.over || (isUsed && !isPlateClaimed)) return;

    const p = getMon(slot);
    if (p.gk !== 'PLATE') return;

    const sid = sessionRef.current;
    const info = getArceusPlateInfo(plateType);
    const theme = TERA_THEME[plateType];
    s.busy = true;
    if (slot === 1) {
      s.gArm1 = false;
      s.gUsed1 = true;
      s.arceusPlateClaimed1 = true;
      s.gLbl1 = `멀티타입 · ${info.plateName}`;
    } else {
      s.gArm2 = false;
      s.gUsed2 = true;
      s.arceusPlateClaimed2 = true;
      s.gLbl2 = `멀티타입 · ${info.plateName}`;
    }
    syncUi();

    await say(
      `${getPlayerLabel(slot)}의 아르세우스가 ${info.plateName}(을)를 몸에 두르기 시작했다!`,
      620,
      sid
    );
    await playEvoFx(
      slot,
      theme.primary,
      theme.secondary,
      () => {
        p.plateType = plateType;
        p.tp = [plateType];
        p.ot = [plateType];
        p.sd = info.spriteSlug;
        p.formLabel = `창조신 · ${info.plateName}`;
        p.mv = p.mv.map((mv) =>
          mv.name === '심판의뭉치' ? { ...mv, type: plateType } : mv
        );
        syncUi();
      },
      sid,
      'PLATE'
    );
    if (sid !== sessionRef.current) return;
    await say(
      `아르세우스는 ${plateType} 타입으로 변했다! 심판의뭉치도 ${plateType} 타입이 되었다!`,
      850,
      sid
    );
    if (sid !== sessionRef.current) return;
    s.busy = false;
    syncUi();
    const curName = slot === 1 ? p1Name : p2Name;
    updateDialogue(`P${slot} ${curName}의 차례! ${josa(p.nm, '은', '는')} 무엇을 할까?`);
    setMenuView('FIGHT');
  };

  const handleConfirmFusion = async (partner: 'RESHIRAM' | 'ZEKROM') => {
    setFusionModal(false);
    const s = snapRef.current;
    const slot = s.perspective;
    const isUsed = slot === 1 ? s.gUsed1 : s.gUsed2;
    if (s.busy || s.over || isUsed) return;

    const team = getTeam(slot);
    const p = getMon(slot);
    if (p.id !== 646 || p.kyuremForm) return;
    const hasPartner = team.some((m) =>
      partner === 'RESHIRAM' ? m.id === 643 : m.id === 644
    );
    if (!hasPartner) return;

    const sid = sessionRef.current;
    s.busy = true;
    if (slot === 1) {
      s.gArm1 = false;
      s.gUsed1 = true;
    } else {
      s.gArm2 = false;
      s.gUsed2 = true;
    }
    syncUi();

    if (partner === 'RESHIRAM') {
      if (slot === 1) s.gLbl1 = '화이트큐레무 합체';
      else s.gLbl2 = '화이트큐레무 합체';
      await say(
        `${getPlayerLabel(slot)}의 유전자쐐기가 공명한다! 큐레무와 레시라무가 하나가 된다!`,
        700,
        sid
      );
      await playEvoFx(
        slot,
        '#f97316',
        '#38bdf8',
        () => {
          p.id = 10023;
          p.sd = 'kyurem-white';
          p.nm = '화이트큐레무';
          p.kyuremForm = 'WHITE';
          p.sc = 1.56;
          p.dm = 'dot-f';
          p.maxHp += 120;
          p.hp += 120;
          p.st.atk = calcStat(120);
          p.st.def = calcStat(90);
          p.st.spa = calcStat(170);
          p.st.spd = calcStat(100);
          p.st.spe = calcStat(95);
          const glIdx = p.mv.findIndex((mv) => mv.name === '얼어붙은 세계');
          if (glIdx >= 0) p.mv[glIdx] = { ...MOVES.iceburn, cp: MOVES.iceburn.pp };
          const partnerIdx = team.findIndex((m) => m.id === 643);
          if (partnerIdx >= 0) {
            const [absorbed] = team.splice(partnerIdx, 1);
            p.fusedPartner = absorbed;
            if (slot === 1) s.i1 = team.indexOf(p);
            else s.i2 = team.indexOf(p);
          }
          syncUi();
        },
        sid,
        'FUSION'
      );
      if (sid !== sessionRef.current) return;
      await say('레시라무가 합체하여 화이트큐레무가 되었다!', 850, sid);
    } else {
      if (slot === 1) s.gLbl1 = '블랙큐레무 합체';
      else s.gLbl2 = '블랙큐레무 합체';
      await say(
        `${getPlayerLabel(slot)}의 유전자쐐기가 격렬하게 공명한다! 큐레무와 제크로무가 하나가 된다!`,
        700,
        sid
      );
      await playEvoFx(
        slot,
        '#6366f1',
        '#facc15',
        () => {
          p.id = 10022;
          p.sd = 'kyurem-black';
          p.nm = '블랙큐레무';
          p.kyuremForm = 'BLACK';
          p.sc = 1.56;
          p.dm = 'dot-f';
          p.maxHp += 120;
          p.hp += 120;
          p.st.atk = calcStat(170);
          p.st.def = calcStat(100);
          p.st.spa = calcStat(120);
          p.st.spd = calcStat(90);
          p.st.spe = calcStat(95);
          const glIdx = p.mv.findIndex((mv) => mv.name === '얼어붙은 세계');
          if (glIdx >= 0) p.mv[glIdx] = { ...MOVES.freezeshock, cp: MOVES.freezeshock.pp };
          const partnerIdx = team.findIndex((m) => m.id === 644);
          if (partnerIdx >= 0) {
            const [absorbed] = team.splice(partnerIdx, 1);
            p.fusedPartner = absorbed;
            if (slot === 1) s.i1 = team.indexOf(p);
            else s.i2 = team.indexOf(p);
          }
          syncUi();
        },
        sid,
        'FUSION'
      );
      if (sid !== sessionRef.current) return;
      await say('제크로무가 합체하여 블랙큐레무가 되었다!', 850, sid);
    }

    if (sid !== sessionRef.current) return;
    s.busy = false;
    syncUi();
    const curName = slot === 1 ? p1Name : p2Name;
    updateDialogue(`P${slot} ${curName}의 차례! ${josa(p.nm, '은', '는')} 무엇을 할까?`);
    setMenuView('FIGHT');
  };

  const handleSelectMenu = (view: MenuView) => {
    if (view === 'FIGHT') battleSound.uiMenu('FIGHT');
    else if (view === 'BAG') battleSound.uiMenu('BAG');
    else if (view === 'SWITCH') battleSound.uiMenu('SWITCH');
    else battleSound.uiMenu('BACK');
    if (view !== 'FIGHT') {
      if (snapRef.current.perspective === 1) snapRef.current.gArm1 = false;
      else snapRef.current.gArm2 = false;
      syncUi();
    }
    setMenuView(view);
  };

  const isP1View = snap.perspective === 1;
  const activeMon = isP1View ? snap.t1[snap.i1] : snap.t2[snap.i2];
  const oppMon = isP1View ? snap.t2[snap.i2] : snap.t1[snap.i1];
  const activeTeam = isP1View ? snap.t1 : snap.t2;
  const oppTeam = isP1View ? snap.t2 : snap.t1;
  const activeIdx = isP1View ? snap.i1 : snap.i2;
  const activeBag = isP1View ? snap.bag1 : snap.bag2;
  const activeGimmickUsed = isP1View ? snap.gUsed1 : snap.gUsed2;
  const activeGimmickLbl = isP1View ? snap.gLbl1 : snap.gLbl2;
  const activeGimmickArm = isP1View ? snap.gArm1 : snap.gArm2;
  const activeScreens = isP1View ? snap.scr1 : snap.scr2;
  const oppScreens = isP1View ? snap.scr2 : snap.scr1;
  const activeSr = isP1View ? snap.sr1 : snap.sr2;
  const oppSr = isP1View ? snap.sr2 : snap.sr1;
  const forcedSwitch =
    !snap.over && snap.forcedSwitchQueue.includes(snap.perspective);

  const multiArenaInfo: MultiArenaInfo = {
    perspectiveSlot: snap.perspective,
    perspectiveName: isP1View ? p1Name : p2Name,
    perspectiveChar: isP1View ? p1Char : p2Char,
    opponentName: isP1View ? p2Name : p1Name,
    opponentChar: isP1View ? p2Char : p1Char,
    p1Name,
    p1Char,
    p2Name,
    p2Char,
  };

  return (
    <main className="w-full max-w-[840px] bg-[#161b29] border-4 border-slate-700 rounded-[18px] shadow-[0_24px_60px_rgba(0,0,0,0.7)] overflow-hidden relative">
      {/* Header */}
      <header className="flex items-center justify-between gap-2.5 px-4 py-2.5 bg-[#0f1422] border-b-2 border-[#2b334e] text-sm">
        <div className="flex items-center gap-2 min-w-0 shrink-0">
          <span className="px-2 py-0.5 rounded bg-gradient-to-r from-sky-600 to-rose-600 text-white text-[11px] font-black shrink-0">
            멀티 실전배틀
          </span>
          <span className="font-black text-sky-300 truncate max-w-[90px]">{p1Name}</span>
          <span className="text-slate-500 text-xs font-black">VS</span>
          <span className="font-black text-rose-300 truncate max-w-[90px]">{p2Name}</span>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5 min-w-0">
          {snap.w && (
            <span
              className={`px-2.5 py-0.5 rounded-full text-xs font-extrabold text-white whitespace-nowrap ${
                snap.w.type === 'HAIL'
                  ? 'bg-[linear-gradient(90deg,#38bdf8,#0284c7)]'
                  : snap.w.type === 'RAIN' || snap.w.type === 'RAIN_BASE'
                    ? 'bg-[linear-gradient(90deg,#2563eb,#1d4ed8)]'
                    : snap.w.type === 'SAND'
                      ? 'bg-[linear-gradient(90deg,#d97706,#92400e)]'
                      : snap.w.type === 'DELTA'
                        ? 'bg-[linear-gradient(90deg,#10b981,#0f766e)]'
                        : snap.w.type === 'SUN_EX'
                          ? 'bg-[linear-gradient(90deg,#dc2626,#ea580c)]'
                          : 'bg-[linear-gradient(90deg,#f59e0b,#ef4444)]'
              }${isAirLockActive(activeMon, oppMon) ? ' opacity-55 line-through' : ''}`}
            >
              {snap.w.type === 'HAIL'
                ? `🌨️ 싸라기눈 (${snap.w.t}턴)`
                : snap.w.type === 'RAIN'
                  ? `🌧️ 시작의바다 (${snap.w.t}턴)`
                  : snap.w.type === 'RAIN_BASE'
                    ? `🌧️ 비 (${snap.w.t}턴)`
                    : snap.w.type === 'SAND'
                      ? `🏜️ 모래바람 (${snap.w.t}턴)`
                      : snap.w.type === 'DELTA'
                        ? `🌪️ 델타스트림 (${snap.w.t}턴)`
                        : snap.w.type === 'SUN_EX'
                          ? `🌋 끝의대지 (${snap.w.t}턴)`
                          : `☀️ 쾌청 (${snap.w.t}턴)`}
            </span>
          )}
          {snap.terrain?.type === 'GRASSY' && (
            <span className="px-2.5 py-0.5 rounded-full text-xs font-extrabold text-white whitespace-nowrap bg-[linear-gradient(90deg,#16a34a,#059669)]">
              🌿 그래스필드 ({snap.terrain.t}턴)
            </span>
          )}

          <button
            type="button"
            onClick={onToggleMute}
            title={muted ? '소리 켜기' : '음소거'}
            aria-label={muted ? '소리 켜기' : '음소거'}
            className="flex items-center justify-center w-8 h-8 rounded-lg bg-[#2c3552] hover:bg-[#384366] text-slate-200 border border-[#495682] cursor-pointer"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={() => {
              battleSound.click();
              onRerollDraft();
            }}
            className="flex items-center gap-1 bg-amber-600/85 hover:bg-amber-500 text-white border border-amber-400/60 rounded-lg px-2.5 py-1.5 cursor-pointer text-xs font-bold whitespace-nowrap"
          >
            <Dices className="w-3.5 h-3.5" />
            다시 뽑기
          </button>

          <button
            type="button"
            onClick={() => {
              battleSound.click();
              startBattleSession();
            }}
            className="flex items-center gap-1 bg-sky-700/85 hover:bg-sky-600 text-white border border-sky-400/60 rounded-lg px-2.5 py-1.5 cursor-pointer text-xs font-bold whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            재대결
          </button>

          <button
            type="button"
            onClick={() => {
              battleSound.click();
              onBackToSingle();
            }}
            className="bg-[#2c3552] hover:bg-[#384366] text-white border border-[#495682] rounded-lg px-2.5 py-1.5 cursor-pointer text-xs font-bold whitespace-nowrap"
          >
            싱글 모드
          </button>
        </div>
      </header>

      {/* Arena */}
      <BattleArena
        stage="CYNTHIA"
        weather={snap.w}
        playerMon={activeMon}
        enemyMon={oppMon}
        playerTeam={activeTeam}
        enemyTeam={oppTeam}
        arenaRef={arenaRef}
        snowCanvasRef={snowCanvasRef}
        fxCanvasRef={fxCanvasRef}
        fxOverlayRef={fxOverlayRef}
        playerWrapRef={playerWrapRef}
        enemyWrapRef={enemyWrapRef}
        arenaQuake={arenaQuake}
        hideEnemyHud={hideEnemyHud}
        hidePlayerHud={hidePlayerHud}
        playerAnimClass={playerAnimClass}
        enemyAnimClass={enemyAnimClass}
        intro={intro}
        playerScreens={activeScreens}
        enemyScreens={oppScreens}
        playerStealthRock={activeSr}
        enemyStealthRock={oppSr}
        playerOverrideMon={isP1View ? overrideBySlot[1] : overrideBySlot[2]}
        enemyOverrideMon={isP1View ? overrideBySlot[2] : overrideBySlot[1]}
        multiInfo={multiArenaInfo}
      />

      {/* Controls */}
      <ControlPanel
        dialogue={dialogue}
        logs={logs}
        menuView={menuView}
        busy={snap.busy}
        over={snap.over}
        forcedSwitch={forcedSwitch}
        stage="CYNTHIA"
        playerMon={activeMon}
        playerTeam={activeTeam}
        playerIdx={activeIdx}
        bag={activeBag}
        gimmickUsed={activeGimmickUsed}
        gimmickLabel={activeGimmickLbl}
        gimmickArmed={activeGimmickArm}
        arceusPlateClaimed={
          isP1View ? snap.arceusPlateClaimed1 : snap.arceusPlateClaimed2
        }
        onSelectMenu={handleSelectMenu}
        onToggleGimmick={handleToggleGimmick}
        onUseMove={handleUseMove}
        onSwitchPokemon={handleSwitchPokemon}
        onUseBag={handleUseBag}
        onTryRun={handleTryRun}
        onRetryStage={() => startBattleSession()}
        onRestartAll={onRerollDraft}
        onPlayNewGamePlus={() => startBattleSession()}
        activeTurnBadge={
          !snap.over
            ? {
                slot: snap.perspective,
                name: isP1View ? p1Name : p2Name,
                character: isP1View ? p1Char : p2Char,
              }
            : undefined
        }
        multiVictory={
          snap.over && snap.winner
            ? {
                winnerSlot: snap.winner,
                winnerName: snap.winner === 1 ? p1Name : p2Name,
                onRerollDraft: () => {
                  battleSound.click();
                  onRerollDraft();
                },
                onRematchSameTeam: () => {
                  battleSound.click();
                  startBattleSession();
                },
                onBackToSingle: () => {
                  battleSound.click();
                  onBackToSingle();
                },
              }
            : undefined
        }
      />

      {/* Kyurem Fusion Modal */}
      {fusionModal && (
        <FusionModal
          hasReshiram={activeTeam.some((m) => m.id === 643)}
          hasZekrom={activeTeam.some((m) => m.id === 644)}
          onSelect={handleConfirmFusion}
          onCancel={() => setFusionModal(false)}
        />
      )}

      {/* Arceus Multitype Plate Modal */}
      {plateModal && (
        <ArceusPlateModal
          mon={activeMon}
          onSelect={handleConfirmPlate}
          onCancel={() => setPlateModal(false)}
        />
      )}
    </main>
  );
};
