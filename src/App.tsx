import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Swords,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  ArceusCreationOverlay,
  type ArceusCreationEventData,
} from './components/ArceusCreationOverlay';
import { ArceusPlateModal } from './components/ArceusPlateModal';
import { BattleArena, type IntroVisualState } from './components/BattleArena';
import { ControlPanel } from './components/ControlPanel';
import { FusionModal } from './components/FusionModal';
import { LegendaryDraftModal } from './components/LegendaryDraftModal';
import { LegendaryEncounterOverlay } from './components/LegendaryEncounterOverlay';
import { MultiBattleView } from './components/MultiBattleView';
import { MultiSetupFlow } from './components/MultiSetupFlow';
import { ReviveModal } from './components/ReviveModal';
import { SaveResumeModal } from './components/SaveResumeModal';
import { SubLegendaryShopModal } from './components/SubLegendaryShopModal';
import { TeamBuilderModal } from './components/TeamBuilderModal';
import {
  CH,
  CREATION_TRIO_IDS,
  HIGH_LEGENDARY_FACTORIES,
  MOVES,
  REGIGIGAS_ID,
  REGI_SERIES_IDS,
  STAGES,
  SUB_LEGENDARY_STAR_COST,
  TERA_THEME,
  applyAshGreninjaTransform,
  calcHp,
  calcStat,
  createArceus,
  createBerserkZygarde,
  createEnemyTeam,
  createGuaranteedSubLegendaryList,
  createHighLegendaryGroup,
  createPlayerTeam,
  createRandomLegendaryGroup,
  getArceusPlateInfo,
  josa,
  resetPokemonForBattle,
  resetTeamForBattle,
  rollShiny,
  transformToOriginForm,
} from './data/pokemonData';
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
} from './data/abilities';
import type {
  BattleSnapshot,
  LegendaryDraftState,
  MenuView,
  Move,
  MultiPhase,
  MultiPlayerSetup,
  Pokemon,
  PokemonType,
  RevivePromptState,
  SavedGameData,
  SaveSlotId,
  SaveSlotMap,
  StatKey,
  StageId,
  StatusCondition,
  WeatherType,
} from './types/battle';
import {
  getElementCenter,
  runBerserkRootShieldFx,
  runEonTagFx,
  runEvoFx,
  runHealFx,
  runMoveFx,
  runShinySparkleFx,
  runZygardeAerialDescentFx,
  startAmbientParticles,
} from './utils/canvasFx';
import {
  clearSaveSlot,
  hasAnySavedSlot,
  loadAllSaveSlots,
  loadAllSaveSlotsBackup,
  writeSaveSlot,
} from './utils/saveGame';
import type { BgmTrackId } from './utils/bgmData';
import { battleSound, type GimmickSfxKind } from './utils/sound';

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

function createInitialSnapshot(
  stage: StageId,
  customTeam?: Pokemon[],
  wishingStars = 0,
  arceusEventDone = false
): BattleSnapshot {
  return {
    stage,
    pt: customTeam ? resetTeamForBattle(customTeam) : createPlayerTeam(),
    et: createEnemyTeam(stage),
    pi: 0,
    ei: 0,
    bag: { hp: 2, fh: 1 },
    gUsed: false,
    gLbl: '',
    gArm: false,
    w: null,
    terrain: null,
    eScr: { ls: 0, rf: 0 },
    pScr: { ls: 0, rf: 0 },
    eSr: false,
    pSr: false,
    busy: true,
    over: false,
    fs: false,
    pLatiSigCount: 0,
    eLatiSigCount: 0,
    wishingStars,
    arceusEventDone,
    arceusPlateClaimed: false,
    lysandreZygardeSummoned: false,
  };
}

export default function App() {
  const [snap, setSnap] = useState<BattleSnapshot>(() =>
    createInitialSnapshot('GREEN')
  );
  const snapRef = useRef<BattleSnapshot>(snap);

  const [, setRenderTick] = useState(0);
  const syncUi = useCallback(() => {
    setSnap({ ...snapRef.current });
    setRenderTick((t) => t + 1);
  }, []);

  const [dialogue, setDialogue] = useState('');
  const [logs, setLogs] = useState<string[]>([]);
  const [menuView, setMenuView] = useState<MenuView>('MAIN');
  const [muted, setMuted] = useState(false);
  const [encounterDraft, setEncounterDraft] = useState<LegendaryDraftState | null>(null);
  const [legendaryDraft, setLegendaryDraft] = useState<LegendaryDraftState | null>(null);
  const [revivePrompt, setRevivePrompt] = useState<RevivePromptState | null>(null);
  const [fusionModal, setFusionModal] = useState(false);
  const [plateModal, setPlateModal] = useState(false);
  const [teamBuilderOpen, setTeamBuilderOpen] = useState(false);
  const [teamBuilderCancelable, setTeamBuilderCancelable] = useState(false);
  const [subLegendaryShop, setSubLegendaryShop] = useState<{
    mons: Pokemon[];
    fromDraft: boolean;
  } | null>(null);
  const [arceusEvent, setArceusEvent] = useState<{
    data: ArceusCreationEventData;
    nextStage: StageId | 'CHAMPION';
    finalTeam: Pokemon[];
  } | null>(null);
  const [saveSlots, setSaveSlots] = useState<SaveSlotMap>(() => loadAllSaveSlots());
  const hasSavedGame = hasAnySavedSlot(saveSlots);
  const [saveModal, setSaveModal] = useState<{
    mode: 'boot' | 'save' | 'load' | 'reset';
  } | null>(null);
  const [saveFeedback, setSaveFeedback] = useState<SaveSlotId | null>(null);

  // Multi Real Battle (2P) state
  const [appMode, setAppMode] = useState<'SINGLE' | 'MULTI_SETUP' | 'MULTI_BATTLE'>('SINGLE');
  const [multiSetupKey, setMultiSetupKey] = useState(0);
  const [multiInitPhase, setMultiInitPhase] = useState<MultiPhase>('CHAR_P1');
  const [multiP1, setMultiP1] = useState<MultiPlayerSetup | undefined>(undefined);
  const [multiP2, setMultiP2] = useState<MultiPlayerSetup | undefined>(undefined);

  const encounterRef = useRef<LegendaryDraftState | null>(null);
  const legendaryDraftRef = useRef<LegendaryDraftState | null>(null);
  const reviveResolverRef = useRef<((indices: number[]) => void) | null>(null);
  const stageWonRef = useRef(false);
  const seenLowGroupsRef = useRef<number[]>([]);
  const seenHighGroupsRef = useRef<number[]>([]);
  const logsRef = useRef<string[]>([]);
  const dialogueRef = useRef<string>('');

  // Visual animation states
  const [arenaQuake, setArenaQuake] = useState(false);
  const [hideEnemyHud, setHideEnemyHud] = useState(true);
  const [hidePlayerHud, setHidePlayerHud] = useState(true);
  const [playerAnimClass, setPlayerAnimClass] = useState('fnt');
  const [enemyAnimClass, setEnemyAnimClass] = useState('fnt');
  const [playerOverrideMon, setPlayerOverrideMon] = useState<Pokemon | null>(null);
  const [enemyOverrideMon, setEnemyOverrideMon] = useState<Pokemon | null>(null);
  const [intro, setIntro] = useState<IntroVisualState>({
    show: true,
    open: false,
    flashGo: false,
    barPhase: 'idle',
  });
  const [berserkEyeActive, setBerserkEyeActive] = useState(false);
  const [berserkEyePulseKey, setBerserkEyePulseKey] = useState(0);
  const berserkEyeTimerRef = useRef<number | null>(null);

  // DOM refs
  const arenaRef = useRef<HTMLDivElement>(null);
  const snowCanvasRef = useRef<HTMLCanvasElement>(null);
  const fxCanvasRef = useRef<HTMLCanvasElement>(null);
  const fxOverlayRef = useRef<HTMLDivElement>(null);
  const playerWrapRef = useRef<HTMLDivElement>(null);
  const enemyWrapRef = useRef<HTMLDivElement>(null);
  const headerTrackRef = useRef<HTMLDivElement>(null);
  const headerDragRef = useRef<{
    isDown: boolean;
    startX: number;
    startScrollLeft: number;
    moved: boolean;
  }>({ isDown: false, startX: 0, startScrollLeft: 0, moved: false });

  // Cancellation token for async battle sequences
  const sessionRef = useRef(0);

  const pMon = () => snapRef.current.pt[snapRef.current.pi];
  const eMon = () => snapRef.current.et[snapRef.current.ei];
  const getSpeed = (m: Pokemon, o?: Pokemon | null) =>
    getEffectiveSpeed(m, snapRef.current.w, o);

  const updateDialogue = useCallback((msg: string) => {
    dialogueRef.current = msg;
    setDialogue(msg);
  }, []);

  const addLog = useCallback((msg: string) => {
    setLogs((prev) => {
      const next = [...prev, msg];
      logsRef.current = next;
      return next;
    });
  }, []);

  const saveCurrentGameToSlot = useCallback(
    (slot: SaveSlotId, pendingDraftOverride?: LegendaryDraftState | null) => {
      const currentSnap = snapRef.current;
      const wonChampion =
        currentSnap.over &&
        currentSnap.stage === 'LYSANDRE' &&
        currentSnap.pt.some((m) => m.hp > 0);
      if (currentSnap.over && !wonChampion) return false;

      const pendingDraft =
        pendingDraftOverride !== undefined
          ? pendingDraftOverride
          : encounterRef.current ?? legendaryDraftRef.current;

      const ok = writeSaveSlot(slot, {
        version: 1,
        slot,
        savedAt: Date.now(),
        snap: currentSnap,
        dialogue: dialogueRef.current,
        logs: logsRef.current,
        seenLowGroups: seenLowGroupsRef.current,
        seenHighGroups: seenHighGroupsRef.current,
        pendingDraft,
      });
      if (ok) {
        setSaveSlots(loadAllSaveSlots());
      }
      return ok;
    },
    []
  );

  const say = useCallback(
    async (msg: string, delay = 800, sid?: number) => {
      if (sid !== undefined && sid !== sessionRef.current) return;
      updateDialogue(msg);
      addLog(msg);
      const isCharacterSpeech =
        /[:：]\s*["'“]|[(（](?:그린|레드|난천|N|비주기|플라드리)\s*[:：]/.test(msg);
      const effectiveDelay = isCharacterSpeech ? Math.max(delay, 3200) : delay;
      await wait(effectiveDelay);
    },
    [addLog, updateDialogue]
  );

  const triggerBerserkEyePulse = useCallback(() => {
    if (berserkEyeTimerRef.current !== null) {
      window.clearTimeout(berserkEyeTimerRef.current);
    }
    battleSound.berserkEyeFlash();
    setBerserkEyePulseKey((k) => k + 1);
    setBerserkEyeActive(true);
    berserkEyeTimerRef.current = window.setTimeout(() => {
      setBerserkEyeActive(false);
      berserkEyeTimerRef.current = null;
    }, 1750);
  }, []);

  const triggerQuake = useCallback(() => {
    setArenaQuake(false);
    requestAnimationFrame(() => {
      setArenaQuake(true);
      setTimeout(() => setArenaQuake(false), 460);
    });
  }, []);

  const ballBurst = useCallback((isPlayer: boolean, col = '#fff') => {
    const ov = fxOverlayRef.current;
    const arenaEl = arenaRef.current;
    const wrap = isPlayer ? playerWrapRef.current : enemyWrapRef.current;
    if (ov && arenaEl && wrap) {
      const { x, y } = getElementCenter(arenaEl, wrap);
      ov.innerHTML = `<div class="fx-rng" style="left:${x}px;top:${y}px;border-color:${col}"></div><div class="fx-fl" style="background:rgba(255,255,255,.35)"></div>`;
    }
    if (isPlayer) {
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

  const playShinyEntryFx = useCallback(async (isPlayer: boolean, mon: Pokemon, sid: number) => {
    if (!mon?.shiny || sid !== sessionRef.current) return;
    battleSound.shinySparkle();
    const arenaEl = arenaRef.current;
    const cv = fxCanvasRef.current;
    const wrap = isPlayer ? playerWrapRef.current : enemyWrapRef.current;
    if (arenaEl && cv && wrap) {
      const center = getElementCenter(arenaEl, wrap);
      await runShinySparkleFx(arenaEl, cv, center);
    } else {
      await wait(550);
    }
  }, []);

  const applyRegiSynergyOnEntry = useCallback(
    async (mon: Pokemon, team: Pokemon[], sid: number) => {
      if (sid !== sessionRef.current || snapRef.current.over || !mon || mon.hp <= 0 || mon.regiSynergyApplied) {
        return;
      }
      if (REGI_SERIES_IDS.has(mon.id) && team.some((m) => m.id === REGIGIGAS_ID)) {
        mon.regiSynergyApplied = true;
        const keys: StatKey[] = ['atk', 'def', 'spa', 'spd', 'spe'];
        for (const k of keys) {
          mon.stg[k] = Math.min(6, mon.stg[k] + 1);
        }
        battleSound.statStage(true, true);
        syncUi();
        await say(`레지기가스의 기운으로 ${mon.nm}의 모든 능력치가 올랐다!`, 750, sid);
      } else if (mon.id === REGIGIGAS_ID) {
        const regiCount = team.filter((m) => REGI_SERIES_IDS.has(m.id)).length;
        if (regiCount > 0) {
          mon.regiSynergyApplied = true;
          mon.stg.atk = Math.min(6, mon.stg.atk + regiCount);
          mon.stg.def = Math.min(6, mon.stg.def + regiCount);
          battleSound.statStage(true, regiCount >= 2);
          syncUi();
          await say(
            `파티의 레지시리즈 ${regiCount}마리와 공명해 레지기가스의 공격과 방어가 ${regiCount}단계 올랐다!`,
            800,
            sid
          );
        }
      }
    },
    [say, syncUi]
  );

  const playEvoFx = useCallback(
    async (
      isPlayer: boolean,
      col1: string,
      col2: string,
      onTransform: () => void,
      sid: number,
      sfxKind: GimmickSfxKind = 'MEGA'
    ) => {
      if (sid !== sessionRef.current) return;
      const ov = fxOverlayRef.current;
      const arenaEl = arenaRef.current;
      const cv = fxCanvasRef.current;
      const wrap = isPlayer ? playerWrapRef.current : enemyWrapRef.current;
      const monId = isPlayer ? pMon().id : eMon().id;
      battleSound.playGimmickSfx(sfxKind, monId);

      if (isPlayer) setPlayerAnimClass('a-ev');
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
      if (isPlayer) setPlayerAnimClass('');
      else setEnemyAnimClass('');
      if (ov) ov.innerHTML = '';
    },
    [triggerQuake]
  );

  // Ambient particles & Berserk Zygarde movement sparkle loop
  useEffect(() => {
    if (appMode !== 'SINGLE') return;
    const cv = snowCanvasRef.current;
    if (!cv) return;
    return startAmbientParticles(
      cv,
      () => ({
        stage: snapRef.current.stage,
        weather: snapRef.current.w,
      }),
      () => {
        const cur = snapRef.current;
        const activeE = cur.et[cur.ei];
        if (
          cur.over ||
          cur.stage !== 'LYSANDRE' ||
          !activeE ||
          !activeE.berserkZygarde ||
          activeE.hp <= 0
        ) {
          return null;
        }
        const arenaEl = arenaRef.current;
        const wrapEl = enemyWrapRef.current;
        if (!arenaEl || !wrapEl) return null;
        const spriteEl = wrapEl.querySelector('img') ?? wrapEl;
        const ar = arenaEl.getBoundingClientRect();
        const ir = spriteEl.getBoundingClientRect();
        if (ir.width <= 0 || ir.height <= 0) return null;
        return {
          active: true,
          x: ir.left - ar.left,
          y: ir.top - ar.top,
          w: ir.width,
          h: ir.height,
          perfect: Boolean(activeE.berserkPerfect),
        };
      }
    );
  }, [appMode]);

  const playIntro = useCallback(
    async (stage: StageId, sid: number) => {
      const meta = STAGES[stage];
      battleSound.playBgm(stage);
      setMenuView('MAIN');
      setHideEnemyHud(true);
      setHidePlayerHud(true);
      setEnemyAnimClass('fnt');
      setPlayerAnimClass('fnt');
      setIntro({ show: true, open: false, flashGo: false, barPhase: 'idle' });

      const chalMsg = `${josa(meta.trainerName, '이', '가')} 승부를 걸어왔다!`;
      updateDialogue(chalMsg);
      addLog(chalMsg);

      await wait(120);
      if (sid !== sessionRef.current) return;
      setIntro((prev) => ({ ...prev, flashGo: true }));

      await wait(500);
      if (sid !== sessionRef.current) return;
      setIntro((prev) => ({ ...prev, barPhase: 'in' }));

      await wait(3450);
      if (sid !== sessionRef.current) return;
      setIntro((prev) => ({ ...prev, barPhase: 'out' }));

      await wait(240);
      if (sid !== sessionRef.current) return;
      setIntro((prev) => ({ ...prev, open: true }));

      await wait(480);
      if (sid !== sessionRef.current) return;

      setHideEnemyHud(false);
      ballBurst(false, '#ef4444');
      await say(
        `${josa(meta.trainerName, '은', '는')} ${josa(meta.leadName, '을', '를')} 내보냈다!`,
        650,
        sid
      );
      if (sid !== sessionRef.current) return;
      if (eMon().shiny) {
        await playShinyEntryFx(false, eMon(), sid);
        if (sid !== sessionRef.current) return;
      }

      await triggerEntryAbility(eMon(), null, snapRef.current.et, sid);
      if (sid !== sessionRef.current) return;

      setHidePlayerHud(false);
      ballBurst(true, '#38bdf8');
      await say(`가랏! ${pMon().nm}!`, 600, sid);
      if (sid !== sessionRef.current) return;
      if (pMon().shiny) {
        await playShinyEntryFx(true, pMon(), sid);
        if (sid !== sessionRef.current) return;
      }
      await applyRegiSynergyOnEntry(pMon(), snapRef.current.pt, sid);
      if (sid !== sessionRef.current) return;
      await triggerEntryAbility(pMon(), eMon(), snapRef.current.pt, sid);
      if (sid !== sessionRef.current) return;

      setIntro({ show: false, open: false, flashGo: false, barPhase: 'idle' });
      snapRef.current.busy = false;
      syncUi();
      updateDialogue(`${josa(pMon().nm, '은', '는')} 무엇을 할까?`);
      setMenuView('MAIN');
    },
    [addLog, applyRegiSynergyOnEntry, ballBurst, playShinyEntryFx, say, syncUi, updateDialogue]
  );

  const launchStage = useCallback(
    async (
      stage: StageId,
      options: {
        clearLog?: boolean;
        announceReset?: boolean;
        preserveTeam?: boolean;
        overrideTeam?: Pokemon[];
        arceusEventDone?: boolean;
      } = {}
    ) => {
      const {
        clearLog = false,
        announceReset = false,
        preserveTeam = false,
        overrideTeam,
        arceusEventDone,
      } = options;
      const sid = ++sessionRef.current;
      encounterRef.current = null;
      legendaryDraftRef.current = null;
      stageWonRef.current = false;
      if (reviveResolverRef.current) {
        reviveResolverRef.current([]);
        reviveResolverRef.current = null;
      }
      setRevivePrompt(null);
      setFusionModal(false);
      setPlateModal(false);
      setTeamBuilderOpen(false);
      setSubLegendaryShop(null);
      setArceusEvent(null);
      setEncounterDraft(null);
      setLegendaryDraft(null);
      setSaveModal(null);
      if (clearLog) {
        logsRef.current = [];
        setLogs([]);
        seenLowGroupsRef.current = [];
        seenHighGroupsRef.current = [];
      }
      const nextTeam = overrideTeam
        ? overrideTeam
        : preserveTeam
          ? snapRef.current.pt
          : undefined;
      if (announceReset) {
        const count = nextTeam?.length ?? 6;
        await say(`내 포켓몬 ${count}마리의 체력과 기믹이 모두 초기화되었다!`, 850, sid);
        if (sid !== sessionRef.current) return;
      }
      if (fxOverlayRef.current) fxOverlayRef.current.innerHTML = '';
      setBerserkEyeActive(false);
      setPlayerOverrideMon(null);
      setEnemyOverrideMon(null);
      const carryStars =
        preserveTeam || overrideTeam ? (snapRef.current.wishingStars ?? 0) : 0;
      const carryArceusDone =
        arceusEventDone !== undefined
          ? arceusEventDone
          : preserveTeam || overrideTeam
            ? Boolean(snapRef.current.arceusEventDone)
            : false;
      snapRef.current = createInitialSnapshot(stage, nextTeam, carryStars, carryArceusDone);
      syncUi();
      await playIntro(stage, sid);
    },
    [playIntro, say, syncUi]
  );

  const restoreSavedGame = useCallback(
    (saved: SavedGameData) => {
      sessionRef.current++;
      if (reviveResolverRef.current) {
        reviveResolverRef.current([]);
        reviveResolverRef.current = null;
      }
      if (fxOverlayRef.current) fxOverlayRef.current.innerHTML = '';

      const restoredSnap: BattleSnapshot = JSON.parse(JSON.stringify(saved.snap));
      restoredSnap.busy = false;
      restoredSnap.gArm = false;
      restoredSnap.pScr = restoredSnap.pScr || { ls: 0, rf: 0 };
      restoredSnap.eScr = restoredSnap.eScr || { ls: 0, rf: 0 };
      restoredSnap.terrain = restoredSnap.terrain ?? null;
      restoredSnap.pSr = Boolean(restoredSnap.pSr);
      restoredSnap.eSr = Boolean(restoredSnap.eSr);
      restoredSnap.pLatiSigCount = restoredSnap.pLatiSigCount ?? 0;
      restoredSnap.eLatiSigCount = restoredSnap.eLatiSigCount ?? 0;
      restoredSnap.wishingStars = restoredSnap.wishingStars ?? 0;
      restoredSnap.lysandreZygardeSummoned = Boolean(restoredSnap.lysandreZygardeSummoned);
      restoredSnap.arceusPlateClaimed = Boolean(
        restoredSnap.arceusPlateClaimed ||
          (restoredSnap.gUsed && restoredSnap.gLbl?.startsWith('멀티타입'))
      );
      restoredSnap.arceusEventDone = Boolean(
        restoredSnap.arceusEventDone ||
          (restoredSnap.pt.some((m) => m.id === 493) &&
            restoredSnap.pt.some(
              (m) => m.id === 10245 || m.id === 10246 || m.id === 10007
            ))
      );
      const normalizeMoves = (m: Pokemon) => {
        m.mv.forEach((mv) => {
          if (mv.name === '얼다세계') mv.name = '얼어붙은 세계';
        });
        if (m.formLabel === '전용기 2회 공명 메가진화') {
          m.formLabel = '전용기 3회 공명 메가진화';
        }
        if (m.fusedPartner) normalizeMoves(m.fusedPartner);
      };
      restoredSnap.pt.forEach((mon) => {
        normalizeMoves(mon);
        if ((mon.gk as unknown as string) === 'ZYGARDE100') {
          mon.gk = 0;
          mon.swarmChange = true;
        }
        if (
          (mon.gk as unknown as string) === 'MLATIAS' ||
          (mon.gk as unknown as string) === 'MLATIOS'
        ) {
          mon.gk = 0;
          mon.formLabel = '전용기 3회 공명 메가진화';
        }
      });
      restoredSnap.et.forEach(normalizeMoves);
      if (saved.pendingDraft?.group?.mons) {
        saved.pendingDraft.group.mons.forEach(normalizeMoves);
      }
      const activePRaw = restoredSnap.pt[restoredSnap.pi];
      if (!restoredSnap.over && (!activePRaw || activePRaw.hp <= 0)) {
        if (!restoredSnap.pt.some((m) => m.hp > 0)) {
          restoredSnap.over = true;
        } else {
          restoredSnap.fs = true;
        }
      }
      snapRef.current = restoredSnap;
      setSnap(restoredSnap);
      setFusionModal(false);
      setPlateModal(false);

      seenLowGroupsRef.current = [...(saved.seenLowGroups || [])];
      seenHighGroupsRef.current = [...(saved.seenHighGroups || [])];

      const restoredLogs = [...(saved.logs || [])];
      logsRef.current = restoredLogs;
      setLogs(restoredLogs);

      const activeP = restoredSnap.pt[restoredSnap.pi];
      const activeE = restoredSnap.et[restoredSnap.ei];

      setArenaQuake(false);
      setBerserkEyeActive(false);
      setPlayerOverrideMon(null);
      setEnemyOverrideMon(null);
      setIntro({ show: false, open: false, flashGo: false, barPhase: 'idle' });
      setHideEnemyHud(false);
      setHidePlayerHud(false);
      setPlayerAnimClass(activeP && activeP.hp <= 0 ? 'fnt' : '');
      setEnemyAnimClass(activeE && activeE.hp <= 0 ? 'fnt' : '');
      setRevivePrompt(null);
      setSaveModal(null);
      setTeamBuilderOpen(false);
      setSubLegendaryShop(null);
      setArceusEvent(null);

      if (saved.pendingDraft) {
        battleSound.playBgm('VICTORY');
        stageWonRef.current = true;
        encounterRef.current = null;
        setEncounterDraft(null);
        legendaryDraftRef.current = saved.pendingDraft;
        setLegendaryDraft(saved.pendingDraft);
        updateDialogue('전설의 포켓몬 선택을 이어갑니다!');
        setMenuView('MAIN');
        return;
      }

      stageWonRef.current = false;
      encounterRef.current = null;
      legendaryDraftRef.current = null;
      setEncounterDraft(null);
      setLegendaryDraft(null);

      const wonChampion =
        restoredSnap.over &&
        restoredSnap.stage === 'LYSANDRE' &&
        restoredSnap.pt.some((m) => m.hp > 0);

      const resolveActiveBgmTrack = (snapState: BattleSnapshot): BgmTrackId => {
        const curEnemy = snapState.et[snapState.ei];
        if (
          snapState.stage === 'GIOVANNI' &&
          (curEnemy?.mMY === 1 || snapState.et.some((m) => m.mMY === 1 && m.hp > 0))
        ) {
          return 'GIOVANNI_MMY';
        }
        if (snapState.stage === 'N') {
          const zekromIdx = snapState.et.findIndex((m) => m.id === 644);
          if (
            zekromIdx !== -1 &&
            (snapState.ei >= zekromIdx || snapState.et[zekromIdx].hp < snapState.et[zekromIdx].maxHp)
          ) {
            return 'N_ZEKROM';
          }
        }
        if (snapState.stage === 'LYSANDRE') {
          if (
            curEnemy?.berserkPerfect ||
            snapState.et.some((m) => m.berserkPerfect && m.hp > 0)
          ) {
            return 'LYSANDRE_ZYGARDE_100';
          }
          if (
            curEnemy?.berserkZygarde ||
            snapState.et.some((m) => m.berserkZygarde && m.hp > 0)
          ) {
            return 'LYSANDRE_ZYGARDE';
          }
        }
        return snapState.stage;
      };

      if (!restoredSnap.over) {
        battleSound.playBgm(resolveActiveBgmTrack(restoredSnap));
      } else if (wonChampion) {
        battleSound.playBgm('VICTORY');
      } else {
        battleSound.stopBgm(true);
      }

      const nextDialogue =
        saved.dialogue ||
        (restoredSnap.fs
          ? '다음 포켓몬을 선택하세요!'
          : restoredSnap.over
            ? '🏆 챔피언 결전 기록을 불러왔습니다!'
            : `${josa(activeP.nm, '은', '는')} 무엇을 할까?`);
      updateDialogue(nextDialogue);
      setMenuView(restoredSnap.fs ? 'SWITCH' : 'MAIN');
    },
    [updateDialogue]
  );

  // Periodic crimson eye-pitch + screen dim/brighten effect while Berserk Zygarde is active
  useEffect(() => {
    const activeEnemy = snap.et[snap.ei];
    const isBerserkAlive =
      appMode === 'SINGLE' &&
      !snap.over &&
      snap.stage === 'LYSANDRE' &&
      Boolean(activeEnemy?.berserkZygarde && activeEnemy.hp > 0);

    if (!isBerserkAlive) {
      return;
    }

    const delay = 4400 + Math.floor(Math.random() * 2600);
    const id = window.setTimeout(() => {
      triggerBerserkEyePulse();
    }, delay);

    return () => window.clearTimeout(id);
  }, [
    appMode,
    snap.over,
    snap.stage,
    snap.ei,
    snap.et,
    berserkEyePulseKey,
    triggerBerserkEyePulse,
  ]);

  // Periodic low-toned monster cry while Berserk Zygarde is active
  useEffect(() => {
    const activeEnemy = snap.et[snap.ei];
    const isBerserkAlive =
      appMode === 'SINGLE' &&
      !snap.over &&
      snap.stage === 'LYSANDRE' &&
      Boolean(activeEnemy?.berserkZygarde && activeEnemy.hp > 0);

    if (!isBerserkAlive) {
      return;
    }

    let timerId: number | null = null;
    const scheduleCry = () => {
      const delay = 5600 + Math.floor(Math.random() * 3000);
      timerId = window.setTimeout(() => {
        const cur = snapRef.current;
        const curE = cur.et[cur.ei];
        if (!cur.over && cur.stage === 'LYSANDRE' && curE?.berserkZygarde && curE.hp > 0) {
          battleSound.zygardeLowCry();
          scheduleCry();
        }
      }, delay);
    };
    scheduleCry();

    return () => {
      if (timerId !== null) window.clearTimeout(timerId);
    };
  }, [appMode, snap.over, snap.stage, snap.ei, snap.et]);

  useEffect(() => {
    let cancelled = false;
    const slots = loadAllSaveSlots();
    if (hasAnySavedSlot(slots)) {
      setSaveSlots(slots);
      setIntro({ show: false, open: false, flashGo: false, barPhase: 'idle' });
      setSaveModal({ mode: 'boot' });
    } else {
      void loadAllSaveSlotsBackup().then((backup) => {
        if (cancelled) return;
        if (hasAnySavedSlot(backup)) {
          setSaveSlots(backup);
          setIntro({ show: false, open: false, flashGo: false, barPhase: 'idle' });
          setSaveModal({ mode: 'boot' });
        } else {
          setIntro({ show: false, open: false, flashGo: false, barPhase: 'idle' });
          setTeamBuilderCancelable(false);
          setTeamBuilderOpen(true);
        }
      });
    }
    return () => {
      cancelled = true;
      sessionRef.current++;
      battleSound.stopBgm(true);
    };
  }, [launchStage]);

  const calcEff = (m: Move, a: Pokemon, d: Pokemon): number =>
    calcTypeEffectivenessWithAbility(
      m,
      a,
      d,
      getEffectiveWeatherType(snapRef.current.w, a, d)
    );

  const dmgCalc = (a: Pokemon, d: Pokemon, m: Move, isP: boolean) => {
    const defScreens = isP
      ? snapRef.current.eScr
      : (snapRef.current.pScr ?? { ls: 0, rf: 0 });
    return computeDamageWithAbilities({
      a,
      d,
      m,
      weather: snapRef.current.w,
      terrain: snapRef.current.terrain,
      defScreens,
    });
  };

  const aiMove = (): Move => {
    const e = eMon();
    const p = pMon();
    if (e.chargingMove) {
      const charged = e.mv.find((m) => m.name === e.chargingMove && m.cp > 0);
      if (charged) return charged;
    }
    const rawValid = e.mv.filter((m) => m.cp > 0);
    const v =
      e.taunt && e.taunt > 0
        ? rawValid.filter((m) => m.cat !== '변화')
        : rawValid;
    const pool = v.length > 0 ? v : rawValid;
    const wType = getEffectiveWeatherType(snapRef.current.w, e, p);
    const pAbRaw = resolvePokemonAbilityId(p);
    const pAb = isDefenderAbilityBroken(e, pAbRaw) ? null : pAbRaw;
    let best = pool[0];
    let bs = -1;
    for (const m of pool) {
      let s = 10;
      const effType = getEffectiveMoveType(m, e);
      if (m.protect) {
        s = (e.protectConsecutive ?? 0) === 0 ? 32 : 0;
      } else if (m.hl) {
        s = e.hp >= e.maxHp ? 0 : e.hp < e.maxHp * 0.5 ? 140 : 4;
      } else if (m.aurora) {
        s =
          wType === 'HAIL' &&
          (snapRef.current.eScr.ls <= 0 || snapRef.current.eScr.rf <= 0)
            ? 88
            : 0;
      } else if (m.w) {
        const curW = snapRef.current.w?.type;
        s = curW === m.w || curW === 'SUN_EX' || curW === 'RAIN' || curW === 'DELTA' ? 0 : 78;
      } else if (m.scr) {
        s = (m.scr === 'LS' ? snapRef.current.eScr.ls : snapRef.current.eScr.rf) > 0 ? 0 : 78;
      } else if (m.sr) {
        s = snapRef.current.pSr
          ? 0
          : snapRef.current.pt.filter((mon) => mon.hp > 0).length > 1
            ? 86
            : 12;
      } else if (m.taunt) {
        s =
          (p.taunt && p.taunt > 0) ||
          (resolvePokemonAbilityId(e) === 'prankster' && p.tp.includes('악'))
            ? 0
            : p.mv.some((pm) => pm.cat === '변화')
              ? 76
              : 6;
      } else if (m.haze) {
        s =
          p.stg.atk + p.stg.spa + p.stg.spe >= 2 && e.stg.atk + e.stg.spa <= 0
            ? 94
            : 0;
      } else if (m.dn) {
        s =
          (resolvePokemonAbilityId(e) === 'prankster' && p.tp.includes('악')) ||
          pAb === 'clear_body'
            ? 0
            : p.stg.spd > -3
              ? 68
              : 4;
      } else if (m.inf) {
        const stRes = canInflictStatus(p, m.inf, snapRef.current.w, e);
        const immune =
          !stRes.ok ||
          (m.inf === 'PAR' && (p.tp.includes('땅') || pAb === 'lightning_rod')) ||
          (m.inf === 'BRN' && pAb === 'flash_fire') ||
          (m.name === '수면가루' && p.tp.includes('풀')) ||
          (resolvePokemonAbilityId(e) === 'prankster' && p.tp.includes('악'));
        s = immune ? 0 : m.inf === 'SLP' ? 84 : 74;
      } else if (m.cf) s = p.cf ? 0 : 66;
      else if (m.seed) s = p.seed || p.tp.includes('풀') ? 0 : 74;
      else if (m.curse)
        s = e.tp.includes('고스트')
          ? p.cursed || e.hp <= Math.floor(e.maxHp / 2)
            ? 0
            : 76
          : e.hp > e.maxHp * 0.5 && e.stg.atk < 3
            ? 74
            : 4;
      else if (m.evaUp)
        s = (e.eva ?? 0) < 3 && e.hp > e.maxHp * 0.45 ? 72 : 0;
      else if (m.cat === '변화')
        s = e.hp > e.maxHp * 0.52 && e.stg.atk < 2 && e.stg.spa < 2 ? 74 : 4;
      else {
        const { dmg, ef } = dmgCalc(e, p, m, false);
        const ea =
          (wType === 'SUN' || wType === 'SUN_EX') && (m.name === '번개' || m.name === '폭풍')
            ? 50
            : (wType === 'RAIN' || wType === 'RAIN_BASE') && (m.name === '번개' || m.name === '폭풍')
              ? 100
              : wType === 'HAIL' && m.name === '눈보라'
                ? 100
                : m.acc;
        s = dmg * (Math.min(100, ea) / 100);
        if (m.mh || m.h2) s *= 2.2;
        if (m.solar && wType !== 'SUN' && wType !== 'SUN_EX') s *= 0.55;
        if (m.fakeOut) s = (e.turnsOnField ?? 0) === 0 && ef > 0 ? s + 95 : 0;
        if (m.suckerPunch && p.hp > dmg * 1.35) s *= 0.72;
        const absorbed =
          (effType === '전기' && (pAb === 'lightning_rod' || pAb === 'volt_absorb')) ||
          (effType === '물' && (pAb === 'water_absorb' || pAb === 'storm_drain')) ||
          (effType === '불꽃' && pAb === 'flash_fire');
        if (
          ef === 0 ||
          absorbed ||
          (wType === 'RAIN' && effType === '불꽃') ||
          (wType === 'SUN_EX' && effType === '물')
        ) {
          s = 0;
        }
        if (getMovePriority(m, e) > 0 && p.hp <= dmg * 1.2 && (!m.fakeOut || (e.turnsOnField ?? 0) === 0)) {
          s += 150;
        }
      }
      s += Math.random() * 12;
      if (s > bs) {
        bs = s;
        best = m;
      }
    }
    return best;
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
      await say(`${target.nm}의 ${josa(STAT_KO_MAP[stat], '은', '는')} 더 이상 떨어지지 않는다!`, 550, sid);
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
      await say(`${target.nm}의 승기 발동! 특수공격이 크게 올랐다!`, 620, sid);
    }
    return true;
  };

  const applyStealthRock = async (m: Pokemon, sid: number) => {
    if (m.hp <= 0 || sid !== sessionRef.current) return;
    const ab = resolvePokemonAbilityId(m);
    if (ab === 'magic_guard' || ab === 'levitate') {
      await say(`${m.nm}의 ${ABILITY_DEFS[ab].name} 덕분에 뾰족한 바위 데미지를 받지 않았다!`, 600, sid);
      return;
    }
    const eff = m.tp.reduce((acc, t) => acc * (CH['바위']?.[t] ?? 1), 1);
    const dmg = Math.max(1, Math.floor((m.maxHp * eff) / 8));
    m.hp = Math.max(0, m.hp - dmg);
    battleSound.hit(eff >= 2 ? 2 : eff < 1 ? 0.5 : 1);
    syncUi();
    await say(`${m.nm}에게 뾰족한 바위가 박혔다!`, 700, sid);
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
        await say(check.reason, 600, sid);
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
        await say(`${t.nm}의 싱크로로 ${attacker.nm}에게도 같은 상태이상이 옮았다!`, 600, sid);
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
    await say(`${sourceName}의 특성 ${abilityName}! ${weatherMsg[wt]}`, 680, sid);
  };

  const triggerEntryAbility = async (
    entering: Pokemon,
    foe: Pokemon | null | undefined,
    team: Pokemon[],
    sid: number
  ) => {
    if (sid !== sessionRef.current || snapRef.current.over || entering.hp <= 0) return;

    const rawAb = resolvePokemonAbilityId(entering);

    // Illusion disguise setup (before any other check)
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

    // Trace copies foe's ability
    if (rawAb === 'trace' && foe && foe.hp > 0) {
      const foeAb = resolvePokemonAbilityId(foe);
      if (!NON_TRACEABLE_ABILITIES.has(foeAb)) {
        entering.copiedAbility = foeAb;
        battleSound.powerUp();
        syncUi();
        await say(
          `${entering.nm}의 트레이스! ${foe.nm}의 ${ABILITY_DEFS[foeAb].name}(을)를 복사했다!`,
          680,
          sid
        );
        if (sid !== sessionRef.current) return;
      }
    }

    const ab = resolvePokemonAbilityId(entering);

    if (ab === 'air_lock' && snapRef.current.w) {
      await say(`${entering.nm}의 에어록으로 날씨의 영향이 사라졌다!`, 650, sid);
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
        await say(`${entering.nm}의 특성 그래스메이커! 발밑에 그래스필드가 펼쳐졌다!`, 680, sid);
      }
    } else if (ab === 'intimidate' && foe && foe.hp > 0) {
      const foeAb = resolvePokemonAbilityId(foe);
      if (foeAb === 'inner_focus' || foeAb === 'scrappy') {
        await say(`${foe.nm}의 ${ABILITY_DEFS[foeAb].name} 덕분에 위협이 통하지 않았다!`, 600, sid);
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
        await say(
          `${entering.nm}의 다운로드로 ${STAT_KO_MAP[boostKey]}이 올랐다!`,
          620,
          sid
        );
      }
    } else if (ab === 'intrepid_sword' && !entering.entryBoostDone) {
      entering.entryBoostDone = true;
      if (entering.stg.atk < 6) {
        entering.stg.atk = Math.min(6, entering.stg.atk + 1);
        battleSound.statStage(true);
        syncUi();
        await say(`${entering.nm}의 불요의검! 공격이 올랐다!`, 620, sid);
      }
    } else if (ab === 'dauntless_shield' && !entering.entryBoostDone) {
      entering.entryBoostDone = true;
      if (entering.stg.def < 6) {
        entering.stg.def = Math.min(6, entering.stg.def + 1);
        battleSound.statStage(true);
        syncUi();
        await say(`${entering.nm}의 불굴의방패! 방어가 올랐다!`, 620, sid);
      }
    }
  };

  const evoEnemy = async (m: Pokemon, sid: number) => {
    if (m.cMB) {
      m.cMB = false;
      m.mB = 1;
      await say('그린의 거북왕나이트가 파랗게 빛난다!', 700, sid);
      await playEvoFx(
        false,
        '#38bdf8',
        '#0284c7',
        () => {
          m.id = 10036;
          m.sd = 'blastoise-mega';
          m.nm = '메가거북왕';
          m.ml = 1;
          m.sc = 1.14;
          m.st.atk = calcStat(103);
          m.st.def = calcStat(120);
          m.st.spa = calcStat(135);
          m.st.spd = calcStat(115);
          syncUi();
        },
        sid,
        'MEGA'
      );
      await say('그린의 거북왕은 메가거북왕으로 메가진화했다! (특성 메가런처!)', 900, sid);
    }
    if (m.cMX) {
      m.cMX = false;
      m.mX = 1;
      await say('상대 리자몽의 리자몽나이트X가 격렬하게 빛난다!', 700, sid);
      await playEvoFx(
        false,
        '#38bdf8',
        '#ec4899',
        () => {
          m.id = 10034;
          m.sd = 'charizard-megax';
          m.nm = '메가리자몽X';
          m.tp = ['불꽃', '드래곤'];
          m.tc = 1;
          m.sc = 1.18;
          m.st.atk = calcStat(130);
          m.st.def = calcStat(111);
          m.st.spa = calcStat(130);
          m.st.spe = calcStat(100);
          syncUi();
        },
        sid,
        'MEGA'
      );
      await say('상대의 리자몽은 메가리자몽X로 메가진화했다!', 900, sid);
    }
    if (m.cMG) {
      m.cMG = false;
      m.mG = 1;
      await say('난천의 한카리아스나이트가 찬란하게 빛난다!', 700, sid);
      await playEvoFx(
        false,
        '#c084fc',
        '#ef4444',
        () => {
          m.id = 10058;
          m.sd = 'garchomp-mega';
          m.nm = '메가한카리아스';
          m.sc = 1.18;
          m.st.atk = calcStat(170);
          m.st.def = calcStat(115);
          m.st.spa = calcStat(120);
          m.st.spd = calcStat(95);
          m.st.spe = calcStat(92);
          syncUi();
        },
        sid,
        'MEGA'
      );
      await say('난천의 한카리아스는 메가한카리아스로 메가진화했다!', 900, sid);
    }
    if (m.cMMX) {
      m.cMMX = false;
      await say('비주기의 키스톤과 뮤츠나이트X가 검붉은 빛으로 공명한다!', 750, sid);
      await playEvoFx(
        false,
        '#6366f1',
        '#a855f7',
        () => {
          m.id = 10043;
          m.sd = 'mewtwo-megax';
          m.nm = '메가뮤츠 X';
          m.tp = ['에스퍼', '격투'];
          m.mMX = 1;
          m.sc = 1.53;
          m.dm = 'dot-n';
          m.st.atk = calcStat(190);
          m.st.def = calcStat(100);
          m.st.spa = calcStat(154);
          m.st.spd = calcStat(100);
          m.st.spe = calcStat(130);
          syncUi();
        },
        sid,
        'MEGA'
      );
      await say('비주기의 뮤츠는 메가뮤츠 X로 메가진화했다!', 900, sid);
    }
    if (m.cTZ || m.cTR) {
      const teraType = m.tt || (m.cTR ? '불꽃' : '전기');
      const teraTheme = TERA_THEME[teraType];
      m.cTZ = false;
      m.cTR = false;
      await say(`N의 테라스탈오브가 빛난다! ${m.nm}에게 테라스탈 에너지가 모인다!`, 700, sid);
      await playEvoFx(
        false,
        teraTheme.primary,
        teraTheme.secondary,
        () => {
          m.tera = 1;
          if (m.tt) m.tp = [m.tt];
          syncUi();
        },
        sid,
        'TERA'
      );
      await say(
        `${josa(m.nm, '은', '는')} ${teraType} 타입으로 테라스탈했다! (${teraType} 기술 자속 2.0배!)`,
        900,
        sid
      );
    }
  };

  const transformZygarde100 = async (p: Pokemon, sid: number) => {
    if (p.zygarde100) return;
    p.zygarde100 = true;
    await say(
      '지가르데의 특성 스웜체인지 발동! 수많은 셀이 모여든다!',
      700,
      sid
    );
    await playEvoFx(
      true,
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
    await say('지가르데는 퍼펙트 지가르데(100%폼)로 변신했다!', 900, sid);
  };

  const evoPlayer = async (p: Pokemon, sid: number) => {
    if (snapRef.current.gUsed) return;
    if (p.gk === 'TERA' && p.tt) {
      const teraTheme = TERA_THEME[p.tt];
      snapRef.current.gUsed = true;
      snapRef.current.gLbl = `${p.nm} ${p.tt} 테라스탈`;
      await say(
        `테라스탈오브가 눈부시게 빛난다! ${p.nm}에게 테라스탈의 힘이 모인다!`,
        700,
        sid
      );
      await playEvoFx(
        true,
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
      await say(`${josa(p.nm, '은', '는')} ${p.tt} 타입으로 테라스탈했다! (자속 2.0배!)`, 900, sid);
    } else if (p.gk === 'BOND') {
      snapRef.current.gUsed = true;
      snapRef.current.gLbl = '지우개굴닌자 유대변화';
      p.ash = 1;
      await say('개굴닌자와 트레이너의 유대가 강하게 공명한다!', 700, sid);
      await playEvoFx(
        true,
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
        900,
        sid
      );
    } else if (p.gk === 'MY') {
      snapRef.current.gUsed = true;
      snapRef.current.gLbl = '메가리자몽Y 메가진화';
      p.mY = 1;
      await say('내 리자몽의 리자몽나이트Y가 뜨겁게 빛난다!', 700, sid);
      await playEvoFx(
        true,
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
          snapRef.current.w = { type: 'SUN', t: 5 };
          syncUi();
        },
        sid,
        'MEGA'
      );
      await say('리자몽은 메가리자몽Y로 메가진화했다! (특성 가뭄: 쾌청!)', 900, sid);
    } else if (p.gk === 'MD') {
      snapRef.current.gUsed = true;
      snapRef.current.gLbl = '메가망나뇽 메가진화';
      p.mD = 1;
      await say('내 망나뇽의 망나뇽나이트가 눈부시게 빛난다!', 700, sid);
      await playEvoFx(
        true,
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
      await say('망나뇽은 메가망나뇽으로 메가진화했다! (멀티스케일 유지!)', 900, sid);
    } else if (p.gk === 'MS') {
      snapRef.current.gUsed = true;
      snapRef.current.gLbl = '메가나무킹 메가진화';
      p.mS = 1;
      await say('내 나무킹의 나무킹나이트가 눈부시게 빛난다!', 700, sid);
      await playEvoFx(
        true,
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
      await say('나무킹은 메가나무킹으로 메가진화했다! (풀·드래곤 / 피뢰침!)', 900, sid);
    } else if (p.gk === 'PKYOGRE') {
      snapRef.current.gUsed = true;
      snapRef.current.gLbl = '원시가이오가 원시회귀';
      p.primal = true;
      await say('쪽빛구슬이 눈부시게 빛난다! 가이오가에게 고대의 에너지가 흘러든다!', 700, sid);
      await playEvoFx(
        true,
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
          snapRef.current.w = { type: 'RAIN', t: 5 };
          syncUi();
        },
        sid,
        'PRIMAL'
      );
      await say('가이오가는 원시가이오가로 원시회귀했다! (특성 시작의바다 발동!)', 900, sid);
    } else if (p.gk === 'PGROUDON') {
      snapRef.current.gUsed = true;
      snapRef.current.gLbl = '원시그란돈 원시회귀';
      p.primal = true;
      await say('주홍구슬이 작열한다! 그란돈에게 태고의 대지 에너지가 솟구친다!', 700, sid);
      await playEvoFx(
        true,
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
          snapRef.current.w = { type: 'SUN_EX', t: 5 };
          syncUi();
        },
        sid,
        'PRIMAL'
      );
      await say('그란돈은 원시그란돈으로 원시회귀했다! (땅·불꽃 / 특성 끝의대지!)', 900, sid);
    } else if (p.gk === 'MRAY') {
      snapRef.current.gUsed = true;
      snapRef.current.gLbl = '메가레쿠쟈 메가진화';
      p.mRay = true;
      await say('트레이너의 염원이 레쿠쟈에게 닿아 천공의 힘이 해방된다!', 700, sid);
      await playEvoFx(
        true,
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
          snapRef.current.w = { type: 'DELTA', t: 5 };
          syncUi();
        },
        sid,
        'MEGA'
      );
      await say('레쿠쟈는 메가레쿠쟈로 메가진화했다! (특성 델타스트림 발동!)', 900, sid);
    } else if (p.gk === 'MLOP') {
      snapRef.current.gUsed = true;
      snapRef.current.gLbl = '메가이어롭 메가진화';
      p.mLop = 1;
      await say('내 이어롭의 이어롭나이트가 눈부시게 빛난다!', 700, sid);
      await playEvoFx(
        true,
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
      await say('이어롭은 메가이어롭으로 메가진화했다! (노말·격투 / 특성 배짱!)', 900, sid);
    }
  };

  const isLatiasMon = (m?: Pokemon | null) =>
    Boolean(m && (m.id === 380 || m.id === 10062));
  const isLatiosMon = (m?: Pokemon | null) =>
    Boolean(m && (m.id === 381 || m.id === 10063));

  const triggerAutoLatiMega = async (isP: boolean, sid: number) => {
    if (sid !== sessionRef.current || snapRef.current.over) return;
    const count = isP
      ? (snapRef.current.pLatiSigCount ?? 0)
      : (snapRef.current.eLatiSigCount ?? 0);
    if (count < 3) return;
    const mon = isP ? pMon() : eMon();
    if (!mon || mon.hp <= 0 || mon.mLati) return;

    if (isLatiasMon(mon)) {
      mon.mLati = true;
      await say(
        `라티아스와 라티오스의 전용기 공명으로 ${mon.nm}의 라티아스나이트가 눈부시게 빛난다!`,
        700,
        sid
      );
      await playEvoFx(
        isP,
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
        `라티아스와 라티오스의 전용기 공명으로 ${mon.nm}의 라티오스나이트가 날카롭게 빛난다!`,
        700,
        sid
      );
      await playEvoFx(
        isP,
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
    isP: boolean,
    sid: number,
    options?: {
      foeMoveCat?: Move['cat'];
      foeAlreadyMoved?: boolean;
      isSummonedLatios?: boolean;
    }
  ): Promise<{ fl: number }> => {
    if (a.hp <= 0 || snapRef.current.over || sid !== sessionRef.current) return { fl: 0 };

    if (a.sts === 'SLP') {
      a.slp--;
      if (a.slp > 0) {
        a.chargingMove = null;
        await say(`${josa(a.nm, '은', '는')} 쿨쿨 잠들어 있다!`, 800, sid);
        return { fl: 0 };
      }
      a.sts = 0;
      syncUi();
      await say(`${josa(a.nm, '은', '는')} 눈을 떴다!`, 700, sid);
    }

    if (a.sts === 'FRZ') {
      if (Math.random() < 0.2 || m.type === '불꽃') {
        a.sts = 0;
        syncUi();
        await say(`${a.nm}의 얼음이 녹았다!`, 700, sid);
      } else {
        a.chargingMove = null;
        await say(`${josa(a.nm, '은', '는')} 얼어붙어서 움직일 수 없다!`, 800, sid);
        return { fl: 0 };
      }
    }

    if (a.sts === 'PAR' && Math.random() < 0.25) {
      a.chargingMove = null;
      await say(`${josa(a.nm, '은', '는')} 몸이 저려서 움직일 수 없다!`, 800, sid);
      return { fl: 0 };
    }

    if (a.cf > 0) {
      a.cf--;
      if (!a.cf) {
        await say(`${a.nm}의 혼란이 풀렸다!`, 700, sid);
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
      await say(`${josa(a.nm, '은', '는')} 도발에 걸려 ${josa(m.name, '을', '를')} 쓸 수 없다!`, 700, sid);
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
      await say(`${isP ? '' : '상대 '}${josa(a.nm, '은', '는')} 빛을 모으기 시작했다!`, 750, sid);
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
    await say(`${isP ? '' : '상대 '}${a.nm}의 ${m.name}!`, 480, sid);
    if (sid !== sessionRef.current) return { fl: 0 };

    if (m.fakeOut && (a.turnsOnField ?? 0) > 0) {
      battleSound.statusMove('FAIL');
      await say('하지만 실패했다! (나온 첫 턴에만 사용할 수 있다)', 750, sid);
      return { fl: 0 };
    }

    if (m.suckerPunch && (options?.foeAlreadyMoved || options?.foeMoveCat === '변화')) {
      battleSound.statusMove('FAIL');
      await say('하지만 실패했다!', 700, sid);
      return { fl: 0 };
    }

    const arenaEl = arenaRef.current;
    const fxCv = fxCanvasRef.current;
    const aw = isP ? playerWrapRef.current : enemyWrapRef.current;
    const dw = isP ? enemyWrapRef.current : playerWrapRef.current;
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

    // Helper: check Protect/King's Shield/Baneful Bunker on target moves
    const targetsOpponent =
      m.cat !== '변화' || Boolean(m.inf || m.cf || m.seed || m.dn || m.taunt);
    if (targetsOpponent && d.protectKind) {
      if (m.cat !== '변화' && m.ct && atkAb === 'unseen_fist') {
        await say(`${a.nm}의 보이지않는주먹이 방어를 뚫었다!`, 520, sid);
      } else {
        battleSound.statusMove('FAIL');
        await say(`${josa(d.nm, '은', '는')} 공격을 방어했다!`, 620, sid);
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
          await say('하지만 실패했다!', 650, sid);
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
          600,
          sid
        );
        return { fl: 0 };
      }
      if (m.w) {
        const curW = snapRef.current.w?.type;
        if (curW === m.w || curW === 'SUN_EX' || curW === 'RAIN' || curW === 'DELTA') {
          battleSound.statusMove('FAIL');
          await say('하지만 실패했다!', 700, sid);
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
        const myScr = isP ? (snapRef.current.pScr ??= { ls: 0, rf: 0 }) : snapRef.current.eScr;
        if (wTypeNow !== 'HAIL' || (myScr.ls > 0 && myScr.rf > 0)) {
          battleSound.statusMove('FAIL');
          await say('하지만 실패했다! (싸라기눈이 내릴 때만 쓸 수 있다)', 750, sid);
          return { fl: 0 };
        }
        await runFxSafe();
        battleSound.statusMove('SCREEN');
        myScr.ls = 5;
        myScr.rf = 5;
        syncUi();
        await say(
          `오로라베일로 ${isP ? '내' : '상대'} 필드의 물리·특수 방어가 모두 강해졌다!`,
          650,
          sid
        );
        return { fl: 0 };
      }
      if (m.scr) {
        const myScr = isP ? (snapRef.current.pScr ??= { ls: 0, rf: 0 }) : snapRef.current.eScr;
        if ((m.scr === 'LS' && myScr.ls > 0) || (m.scr === 'RF' && myScr.rf > 0)) {
          battleSound.statusMove('FAIL');
          await say('이미 장막 효과가 지속되고 있다!', 700, sid);
          return { fl: 0 };
        }
        await runFxSafe();
        battleSound.statusMove('SCREEN');
        if (m.scr === 'LS') {
          myScr.ls = 5;
          syncUi();
          await say(`빛의장막으로 ${isP ? '내' : '상대'} 필드의 특수 방어가 강해졌다!`, 600, sid);
        } else {
          myScr.rf = 5;
          syncUi();
          await say(`리플렉터로 ${isP ? '내' : '상대'} 필드의 물리 방어가 강해졌다!`, 600, sid);
        }
        return { fl: 0 };
      }
      if (m.sr) {
        const alreadySet = isP ? snapRef.current.eSr : snapRef.current.pSr;
        if (alreadySet) {
          battleSound.statusMove('FAIL');
          await say('이미 뾰족한 바위가 펼쳐져 있다!', 700, sid);
          return { fl: 0 };
        }
        await runFxSafe();
        battleSound.statusMove('ROCK');
        if (isP) snapRef.current.eSr = true;
        else snapRef.current.pSr = true;
        syncUi();
        await say(`${isP ? '상대' : '내'} 진영 주위에 뾰족한 바위가 떠다니기 시작했다!`, 650, sid);
        return { fl: 0 };
      }
      if (atkAb === 'prankster' && targetsOpponent && d.tp.includes('악')) {
        battleSound.statusMove('FAIL');
        await say(`악 타입인 ${d.nm}에게는 짓궂은마음의 변화 기술이 통하지 않는다!`, 680, sid);
        return { fl: 0 };
      }
      if (m.taunt) {
        if (d.taunt && d.taunt > 0) {
          battleSound.statusMove('FAIL');
          await say('이미 도발에 걸려 있다!', 700, sid);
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
            await say('그러나 빗나갔다!', 700, sid);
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
          await say(`${a.nm}의 체력은 이미 가득 차 있다!`, 700, sid);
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
              : `${a.nm}의 체력이 회복되었다!${
                  m.roost && a.tp.includes('비행') ? ' (이 턴 동안 비행 타입 해제!)' : ''
                }`,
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
            await say(`그러나 ${a.nm}의 공격은 빗나갔다!`, 700, sid);
            return { fl: 0 };
          }
        }
        if (m.name === '수면가루' && d.tp.includes('풀')) {
          battleSound.statusMove('FAIL');
          await say(`풀 타입인 ${d.nm}에게는 가루가 통하지 않는다!`, 700, sid);
          return { fl: 0 };
        }
        if (effMoveType === '전기' && defAb === 'lightning_rod') {
          await runFxSafe();
          if (d.stg.spa >= 6) {
            battleSound.statusMove('FAIL');
            await say(`${d.nm}의 피뢰침! 하지만 특수공격은 더 이상 오르지 않는다!`, 700, sid);
          } else {
            d.stg.spa = Math.min(6, d.stg.spa + 1);
            battleSound.statStage(true);
            syncUi();
            await say(`${d.nm}의 피뢰침으로 특수공격이 올랐다!`, 700, sid);
          }
          return { fl: 0 };
        }
        if (effMoveType === '불꽃' && defAb === 'flash_fire') {
          await runFxSafe();
          d.flashFireBoosted = true;
          battleSound.powerUp();
          syncUi();
          await say(`${d.nm}의 타오르는불꽃으로 불꽃의 위력이 올라갔다!`, 680, sid);
          return { fl: 0 };
        }
        if (m.inf === 'PAR' && d.tp.includes('땅')) {
          battleSound.statusMove('FAIL');
          await say(`${d.nm}에게는 효과가 없는 것 같다...`, 700, sid);
          return { fl: 0 };
        }
        await runFxSafe();
        if (d.sts !== 0) {
          battleSound.statusMove('FAIL');
          await say(`${josa(d.nm, '은', '는')} 이미 상태이상 상태다!`, 700, sid);
        } else if (!(await infSt(d, m.inf, sid, a))) {
          battleSound.statusMove('FAIL');
          await say(`${d.nm}에게는 효과가 없었다...`, 700, sid);
        }
        return { fl: 0 };
      }
      if (m.cf) {
        await runFxSafe();
        if (d.cf > 0) {
          battleSound.statusMove('FAIL');
          await say('이미 혼란 상태다!', 700, sid);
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
            await say('그러나 빗나갔다!', 700, sid);
            return { fl: 0 };
          }
        }
        await runFxSafe();
        if (d.tp.includes('풀') || d.seed) {
          battleSound.statusMove('FAIL');
          await say(`${d.nm}에게는 효과가 없었다...`, 700, sid);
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
            await say(`${josa(d.nm, '은', '는')} 이미 저주에 걸려 있다!`, 700, sid);
            return { fl: 0 };
          }
          await runFxSafe();
          a.hp = Math.max(0, a.hp - Math.floor(a.maxHp / 2));
          d.cursed = 1;
          battleSound.statusMove('TOX');
          syncUi();
          await say(
            `${josa(a.nm, '은', '는')} 자신의 체력을 깎아 ${d.nm}에게 저주를 걸었다!`,
            700,
            sid
          );
          return { fl: 0 };
        }
        await runFxSafe();
        const curseChanges: Array<[StatKey, number]> = [
          ['spe', -1],
          ['atk', 1],
          ['def', 1],
        ];
        for (const [k, v] of curseChanges) {
          const prev = a.stg[k];
          const next = Math.max(-6, Math.min(6, prev + v));
          a.stg[k] = next;
          syncUi();
          if (prev === next) {
            battleSound.statusMove('FAIL');
            await say(
              `${a.nm}의 ${josa(STAT_KO[k], '은', '는')} 더 이상 ${v > 0 ? '오르지' : '떨어지지'} 않는다!`,
              450,
              sid
            );
          } else {
            battleSound.statStage(v > 0);
            await say(
              `${a.nm}의 ${josa(STAT_KO[k], '이', '가')} ${v > 0 ? '올랐다!' : '떨어졌다!'}`,
              450,
              sid
            );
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
            await say(
              `${a.nm}의 ${josa(STAT_KO[k], '은', '는')} 더 이상 ${v > 0 ? '오르지' : '떨어지지'} 않는다!`,
              480,
              sid
            );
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
        if (raisedAny && maxBoost >= 2) {
          battleSound.powerUp();
        }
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
      await say(`그러나 ${a.nm}의 공격은 빗나갔다!`, 700, sid);
      if (m.name === '무릎차기' && a.hp > 0) {
        a.hp = Math.max(0, a.hp - Math.max(1, Math.floor(a.maxHp / 2)));
        battleSound.hit(1.5);
        syncUi();
        await say(`${josa(a.nm, '은', '는')} 기세가 남아 지면에 세게 부딪혔다!`, 650, sid);
      }
      return { fl: 0 };
    }

    // Absorb / Immunity abilities
    if (effMoveType === '전기' && defAb === 'lightning_rod') {
      d.stg.spa = Math.min(6, d.stg.spa + 1);
      battleSound.statStage(true);
      syncUi();
      await say(`${d.nm}의 피뢰침이 전기 기술을 흡수했다!`, 700, sid);
      return { fl: 0 };
    }
    if (effMoveType === '전기' && defAb === 'volt_absorb') {
      const heal = Math.max(1, Math.floor(d.maxHp / 4));
      d.hp = Math.min(d.maxHp, d.hp + heal);
      battleSound.heal();
      syncUi();
      await say(`${d.nm}의 축전으로 전기 공격을 흡수해 체력을 회복했다!`, 700, sid);
      return { fl: 0 };
    }
    if (effMoveType === '물' && defAb === 'water_absorb') {
      const heal = Math.max(1, Math.floor(d.maxHp / 4));
      d.hp = Math.min(d.maxHp, d.hp + heal);
      battleSound.heal();
      syncUi();
      await say(`${d.nm}의 저수로 물 공격을 흡수해 체력을 회복했다!`, 700, sid);
      return { fl: 0 };
    }
    if (effMoveType === '물' && defAb === 'storm_drain') {
      d.stg.spa = Math.min(6, d.stg.spa + 1);
      battleSound.statStage(true);
      syncUi();
      await say(`${d.nm}의 마중물이 물 기술을 흡수해 특수공격이 올랐다!`, 700, sid);
      return { fl: 0 };
    }
    if (effMoveType === '불꽃' && defAb === 'flash_fire') {
      d.flashFireBoosted = true;
      battleSound.powerUp();
      syncUi();
      await say(`${d.nm}의 타오르는불꽃으로 불꽃의 위력이 올라갔다!`, 700, sid);
      return { fl: 0 };
    }

    if (wType === 'RAIN' && effMoveType === '불꽃') {
      await say('시작의 바다의 강한 비로 불꽃 공격이 사라졌다!', 700, sid);
      return { fl: 0 };
    }
    if (wType === 'SUN_EX' && effMoveType === '물') {
      await say('끝의 대지의 강렬한 햇살로 물 공격이 증발했다!', 700, sid);
      return { fl: 0 };
    }
    if (calcEff(m, a, d) === 0) {
      if (defAb === 'levitate' && effMoveType === '땅' && !m.hitFly) {
        await say(`${d.nm}의 부유 특성 덕분에 땅 타입 공격이 닿지 않는다!`, 700, sid);
      } else {
        await say(`${d.nm}에게는 효과가 없는 것 같다...`, 700, sid);
      }
      if (m.name === '무릎차기' && a.hp > 0) {
        a.hp = Math.max(0, a.hp - Math.max(1, Math.floor(a.maxHp / 2)));
        battleSound.hit(1.5);
        syncUi();
        await say(`${josa(a.nm, '은', '는')} 기세가 남아 지면에 세게 부딪혔다!`, 650, sid);
      }
      return { fl: 0 };
    }
    if (d.berserkPerfect && (d.berserkRootShieldHits ?? 0) > 0) {
      d.berserkRootShieldHits = Math.max(0, (d.berserkRootShieldHits ?? 1) - 1);
      battleSound.berserkEyeFlash();
      triggerQuake();
      if (arenaEl && fxCv) {
        await runBerserkRootShieldFx(arenaEl, fxCv, dc);
      } else {
        await wait(700);
      }
      if (sid !== sessionRef.current) return { fl: 0 };
      syncUi();
      await say(
        `검붉은 거목의 뿌리가 솟아올라 ${m.name}의 데미지를 완전히 막아냈다! (남은 결계: ${d.berserkRootShieldHits}회)`,
        1050,
        sid
      );
      if (d.berserkRootShieldHits === 0 && sid === sessionRef.current) {
        await say('거목의 뿌리 결계가 모두 부서졌다! 이제부터 공격 데미지가 통한다!', 850, sid);
      }
      return { fl: 0 };
    }

    if (m.name === '미스트볼' || m.name === '라스트퍼지') {
      if (isP) snapRef.current.pLatiSigCount = (snapRef.current.pLatiSigCount ?? 0) + 1;
      else snapRef.current.eLatiSigCount = (snapRef.current.eLatiSigCount ?? 0) + 1;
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
            ? isP
              ? 'a-dp'
              : 'a-de'
            : isP
              ? 'a-ap'
              : 'a-ae';
      if (isP) setPlayerAnimClass(atkCls);
      else setEnemyAnimClass(atkCls);

      await runFxSafe(() => {
        if (
          [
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
            '파워휩',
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
            '물거품아리아',
            '플레어송',
            '무릎차기',
            '블레이즈킥',
          ].includes(m.name)
        ) {
          triggerQuake();
        }
        if (isP) setEnemyAnimClass('a-hit');
        else setPlayerAnimClass('a-hit');

        const res = dmgCalc(a, d, m, isP);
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

      if (isP) {
        setPlayerAnimClass('');
        setEnemyAnimClass('');
      } else {
        setEnemyAnimClass('');
        setPlayerAnimClass('');
      }

      if (disguiseTriggeredNow) {
        disguiseTriggeredNow = false;
        await say(`${d.nm}의 탈이 대신 공격을 막아내고 벗겨졌다!`, 650, sid);
        if (sid !== sessionRef.current) return { fl: 0 };
      }
    }

    if (sid !== sessionRef.current) return { fl: 0 };
    if (d.illusionTarget && (td > 0 || d.hp <= 0)) {
      d.illusionTarget = undefined;
      syncUi();
      if (d.hp > 0) {
        await say(`${d.nm}의 일루전이 풀려 정체가 드러났다!`, 650, sid);
      }
    }
    if (msTriggered) await say(`${d.nm}의 멀티스케일로 데미지가 약해졌다!`, 550, sid);
    if (thickFatTriggered) await say(`${d.nm}의 두꺼운지방으로 데미지가 약해졌다!`, 520, sid);
    if (solidRockTriggered) await say(`${d.nm}의 하드록으로 데미지가 경감되었다!`, 520, sid);
    if (sturdyTriggered && d.hp === 1) await say(`${josa(d.nm, '은', '는')} 옹골참으로 버텨냈다!`, 580, sid);
    if (hits > 1) await say(`${hits}번 맞았다!`, 550, sid);
    if (acr) await say('급소에 맞았다!', 520, sid);
    if (le >= 2) await say('효과가 굉장했다!', 600, sid);
    else if (le < 1) await say('효과가 별로인 듯하다...', 600, sid);
    if (knockedNow && d.hp > 0) {
      await say(`${d.nm}의 지닌 도구를 탁쳐서 떨어뜨렸다!`, 550, sid);
    }

    // Contact & Hit-Reactive Abilities
    if (td > 0 && sid === sessionRef.current) {
      if (d.hp > 0 && effMoveType === '악' && resolvePokemonAbilityId(d) === 'justified' && d.stg.atk < 6) {
        d.stg.atk = Math.min(6, d.stg.atk + 1);
        battleSound.statStage(true);
        syncUi();
        await say(`${d.nm}의 정의의마음으로 공격이 올랐다!`, 540, sid);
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
        await say(`${josa(a.nm, '은', '는')} ${d.nm}의 까칠한피부에 상처를 입었다!`, 560, sid);
      }
      if (m.ct && d.hp <= 0 && resolvePokemonAbilityId(d) === 'aftermath' && a.hp > 0 && atkAb !== 'magic_guard') {
        a.hp = Math.max(0, a.hp - Math.max(1, Math.floor(a.maxHp / 4)));
        battleSound.hit(1.5);
        syncUi();
        await say(`${d.nm}의 유폭으로 ${a.nm}에게 폭발 데미지가 들어갔다!`, 620, sid);
      }
    }

    if (m.dr && td > 0) {
      a.hp = Math.min(a.maxHp, a.hp + Math.max(1, Math.floor(td * m.dr)));
      battleSound.heal();
      syncUi();
      await say(`${d.nm}의 체력을 흡수했다!`, 550, sid);
    }
    if (m.rc && td > 0 && atkAb !== 'magic_guard') {
      a.hp = Math.max(0, a.hp - Math.max(1, Math.floor(td * m.rc)));
      syncUi();
      await say(`${josa(a.nm, '은', '는')} 반동으로 데미지를 입었다!`, 600, sid);
    }
    if (m.selfUp && a.hp > 0) {
      for (const [k, v] of Object.entries(m.selfUp) as Array<[StatKey, number]>) {
        if (a.stg[k] < 6) {
          a.stg[k] = Math.min(6, a.stg[k] + v);
          battleSound.statStage(true, v >= 2);
          syncUi();
          await say(`${a.nm}의 ${josa(STAT_KO[k], '이', '가')} 올랐다!`, 500, sid);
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
          await say(`${josa(a.nm, '은', '는')} 너무 지쳐서 혼란에 빠졌다!`, 600, sid);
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
        await say(`${josa(d.nm, '은', '는')} 혼란에 빠졌다!`, 550, sid);
      } else if (m.ef.t === 'fl') {
        fl = 1;
      }
    }

    const activeTeam = isP ? snapRef.current.pt : snapRef.current.et;

    if (!options?.isSummonedLatios && m.name === '라스트퍼지' && isLatiosMon(a) && a.hp > 0 && sid === sessionRef.current) {
      const hasLatiasPartner = activeTeam.some((mon) => isLatiasMon(mon) && mon.hp > 0);
      if (hasLatiasPartner) {
        const healAmt = Math.max(1, Math.floor(a.maxHp / 3));
        a.hp = Math.min(a.maxHp, a.hp + healAmt);
        battleSound.heal();
        if (isP) setPlayerAnimClass('eon-heal');
        else setEnemyAnimClass('eon-heal');
        syncUi();
        if (arenaEl && fxCv) {
          await runHealFx(arenaEl, fxCv, ac);
        } else {
          await wait(620);
        }
        if (isP) setPlayerAnimClass('');
        else setEnemyAnimClass('');
        await say('라티아스가 회복을 시켜주었다!', 800, sid);
        if (sid !== sessionRef.current) return { fl };
      }
    }

    if (!options?.isSummonedLatios && m.name === '미스트볼' && isLatiasMon(a) && a.hp > 0 && sid === sessionRef.current) {
      const latiosPartner = activeTeam.find((mon) => isLatiosMon(mon) && mon.hp > 0);
      if (latiosPartner) {
        await say('라티오스가 부름을 받았습니다!', 700, sid);
        if (sid !== sessionRef.current) return { fl };

        if (isP) setPlayerAnimClass('eon-soar');
        else setEnemyAnimClass('eon-soar');
        if (arenaEl && fxCv) {
          await runEonTagFx(arenaEl, fxCv, ac, 'DEPART');
        } else {
          await wait(520);
        }
        if (sid !== sessionRef.current) {
          setPlayerOverrideMon(null);
          setEnemyOverrideMon(null);
          return { fl };
        }

        const summonSpriteMon: Pokemon = { ...latiosPartner };
        if (isP) {
          setPlayerOverrideMon(summonSpriteMon);
          setPlayerAnimClass('eon-descend');
        } else {
          setEnemyOverrideMon(summonSpriteMon);
          setEnemyAnimClass('eon-descend');
        }
        battleSound.powerUp();
        if (arenaEl && fxCv) {
          await runEonTagFx(arenaEl, fxCv, ac, 'SUMMON');
        } else {
          await wait(560);
        }
        if (isP) setPlayerAnimClass('');
        else setEnemyAnimClass('');
        if (sid !== sessionRef.current) {
          setPlayerOverrideMon(null);
          setEnemyOverrideMon(null);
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
          const summonRes = await execAtk(summonActor, d, lusterMove, isP, sid, {
            isSummonedLatios: true,
          });
          if (summonRes.fl) fl = 1;
        } else {
          if (isP) snapRef.current.pLatiSigCount = (snapRef.current.pLatiSigCount ?? 0) + 1;
          else snapRef.current.eLatiSigCount = (snapRef.current.eLatiSigCount ?? 0) + 1;
          await say(`${isP ? '' : '상대 '}${summonActor.nm}의 ${lusterMove.name}!`, 480, sid);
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
          if (isP) setPlayerAnimClass('eon-soar');
          else setEnemyAnimClass('eon-soar');
          await wait(240);
          if (isP) {
            setPlayerOverrideMon(null);
            setPlayerAnimClass('eon-descend');
          } else {
            setEnemyOverrideMon(null);
            setEnemyAnimClass('eon-descend');
          }
          if (arenaEl && fxCv) {
            await runEonTagFx(arenaEl, fxCv, ac, 'RETURN');
          } else {
            await wait(480);
          }
          if (isP) setPlayerAnimClass('');
          else setEnemyAnimClass('');
          await say(`${josa(a.nm, '이', '가')} 필드로 돌아왔다!`, 600, sid);
        } else {
          setPlayerOverrideMon(null);
          setEnemyOverrideMon(null);
          return { fl };
        }
      }
    }

    if (!options?.isSummonedLatios && (m.name === '미스트볼' || m.name === '라스트퍼지')) {
      await triggerAutoLatiMega(isP, sid);
    }

    return { fl };
  };

  const endTurn = async (m: Pokemon, o: Pokemon, sid: number) => {
    if (m.hp <= 0 || sid !== sessionRef.current) return;
    const mAb = resolvePokemonAbilityId(m);
    const oAb = o ? resolvePokemonAbilityId(o) : null;
    const effW = getEffectiveWeatherType(snapRef.current.w, m, o);

    if (effW === 'HAIL' && !m.tp.includes('얼음') && mAb !== 'magic_guard') {
      m.hp = Math.max(0, m.hp - Math.max(1, Math.floor(m.maxHp / 16)));
      syncUi();
      await say(`${josa(m.nm, '은', '는')} 싸라기눈에 데미지를 입었다!`, 500, sid);
    }
    if (m.hp > 0 && effW === 'SAND' && !m.tp.includes('바위') && !m.tp.includes('땅') && !m.tp.includes('강철') && mAb !== 'magic_guard' && sid === sessionRef.current) {
      m.hp = Math.max(0, m.hp - Math.max(1, Math.floor(m.maxHp / 16)));
      syncUi();
      await say(`${josa(m.nm, '은', '는')} 모래바람에 데미지를 입었다!`, 500, sid);
    }
    if (m.hp > 0 && mAb === 'solar_power' && (effW === 'SUN' || effW === 'SUN_EX') && sid === sessionRef.current) {
      m.hp = Math.max(0, m.hp - Math.max(1, Math.floor(m.maxHp / 8)));
      syncUi();
      await say(`${m.nm}의 선파워로 체력이 줄어들었다!`, 500, sid);
    }
    if (m.hp > 0 && snapRef.current.terrain?.type === 'GRASSY' && m.hp < m.maxHp && sid === sessionRef.current) {
      m.hp = Math.min(m.maxHp, m.hp + Math.max(1, Math.floor(m.maxHp / 16)));
      battleSound.heal();
      syncUi();
      await say(`그래스필드로 ${m.nm}의 체력이 조금 회복되었다!`, 480, sid);
    }
    if (m.hp > 0 && mAb === 'hydration' && (effW === 'RAIN' || effW === 'RAIN_BASE') && m.sts !== 0 && sid === sessionRef.current) {
      m.sts = 0;
      m.slp = 0;
      m.tox = 0;
      battleSound.heal();
      syncUi();
      await say(`${m.nm}의 촉촉바디로 상태이상이 말끔히 회복되었다!`, 520, sid);
    }
    if (m.hp <= 0 || sid !== sessionRef.current) return;
    if (mAb !== 'magic_guard') {
      if (m.sts === 'BRN') {
        m.hp = Math.max(0, m.hp - Math.max(1, Math.floor(m.maxHp / 16)));
        syncUi();
        await say(`${josa(m.nm, '은', '는')} 화상 데미지를 입었다!`, 550, sid);
      } else if (m.sts === 'PSN') {
        m.hp = Math.max(0, m.hp - Math.max(1, Math.floor(m.maxHp / 8)));
        syncUi();
        await say(`${josa(m.nm, '은', '는')} 독 데미지를 입었다!`, 550, sid);
      } else if (m.sts === 'TOX') {
        m.hp = Math.max(0, m.hp - Math.max(1, Math.floor((m.maxHp / 16) * m.tox++)));
        syncUi();
        await say(`${josa(m.nm, '은', '는')} 맹독 데미지를 입었다!`, 550, sid);
      }
      if (m.hp > 0 && m.cursed && sid === sessionRef.current) {
        m.hp = Math.max(0, m.hp - Math.max(1, Math.floor(m.maxHp / 4)));
        battleSound.statusMove('TOX');
        syncUi();
        await say(`${josa(m.nm, '은', '는')} 저주로 인해 체력이 깎였다!`, 550, sid);
      }
      if (m.hp > 0 && m.seed && o && o.hp > 0 && sid === sessionRef.current) {
        const d = Math.max(1, Math.floor(m.maxHp / 8));
        m.hp = Math.max(0, m.hp - d);
        o.hp = Math.min(o.maxHp, o.hp + d);
        syncUi();
        await say(`${m.nm}의 체력이 씨뿌리기로 흡수되었다!`, 550, sid);
      }
      if (m.hp > 0 && o && o.hp > 0 && oAb === 'bad_dreams' && m.sts === 'SLP' && sid === sessionRef.current) {
        m.hp = Math.max(0, m.hp - Math.max(1, Math.floor(m.maxHp / 8)));
        battleSound.statusMove('TOX');
        syncUi();
        await say(`${o.nm}의 나이트메어로 ${m.nm}에게 악몽 데미지가 들어갔다!`, 520, sid);
      }
    }
    if (m.hp > 0 && mAb === 'speed_boost' && m.stg.spe < 6 && sid === sessionRef.current) {
      m.stg.spe = Math.min(6, m.stg.spe + 1);
      battleSound.statStage(true);
      syncUi();
      await say(`${m.nm}의 가속으로 스피드가 올랐다!`, 480, sid);
    }
  };

  const triggerLegendaryEncounter = (
    defeatedStage: StageId,
    nextStage: StageId | 'CHAMPION',
    group: LegendaryDraftState['group']
  ) => {
    const payload: LegendaryDraftState = { defeatedStage, nextStage, group };
    if (snapRef.current.arceusEventDone) {
      legendaryDraftRef.current = payload;
      battleSound.uiMenu('CONFIRM');
      setLegendaryDraft(payload);
      return;
    }
    encounterRef.current = payload;
    battleSound.powerUp();
    setEncounterDraft(payload);
  };

  const chkFnt = async (sid: number): Promise<boolean> => {
    if (
      sid !== sessionRef.current ||
      snapRef.current.over ||
      encounterRef.current ||
      stageWonRef.current
    ) {
      return true;
    }
    const p = pMon();
    const e = eMon();

    if (
      p.hp > 0 &&
      p.hp <= p.maxHp * 0.5 &&
      p.swarmChange &&
      !p.zygarde100
    ) {
      await transformZygarde100(p, sid);
      if (sid !== sessionRef.current) return true;
    }

    if (e.hp <= 0) {
      const willReviveBerserk100 = Boolean(e.canReviveBerserk100);
      const wasBerserkZygarde = Boolean(e.berserkZygarde);
      if (willReviveBerserk100) {
        e.canReviveBerserk100 = false;
      } else if (e.berserkZygarde) {
        setBerserkEyeActive(false);
        e.berserkZygarde = false;
        e.berserkPerfect = false;
        e.berserkRootShieldHits = 0;
        e.zygarde100 = false;
        e.id = 718;
        e.sd = 'zygarde';
        e.nm = '지가르데';
        e.formLabel = '50% 폼 · 제어 회복';
        e.sc = 1.48;
        ballBurst(false, '#22c55e');
        battleSound.heal();
        syncUi();
        await say('붉은 폭주의 기운이 걷히며 폭주 지가르데가 원래의 지가르데로 돌아왔다!', 1400, sid);
        if (sid !== sessionRef.current) return true;
      }
      if (wasBerserkZygarde) {
        battleSound.zygardeHeavyCollapse();
        triggerQuake();
      }
      setEnemyAnimClass('fnt');
      await say(`상대의 ${josa(e.nm, '은', '는')} 쓰러졌다!`, 800, sid);
      if (sid !== sessionRef.current) return true;

      if (p.hp > 0 && p.heroForm && !p.heroTransformed) {
        p.heroTransformed = true;
        if (p.heroForm === 'ZACIAN') {
          await say('자시안이 첫 쓰러뜨리기를 달성해 녹슨검이 눈부시게 빛난다!', 700, sid);
          await playEvoFx(
            true,
            '#38bdf8',
            '#fde047',
            () => {
              p.id = 10188;
              p.sd = 'zacian-crowned';
              p.nm = '자시안(검왕)';
              p.tp = ['페어리', '강철'];
              p.ot = ['페어리', '강철'];
              p.sc = 1.53;
              p.st.atk = calcStat(150);
              p.st.spe = calcStat(148);
              p.stg.atk = Math.min(6, p.stg.atk + 1);
              syncUi();
            },
            sid,
            'HERO'
          );
          await say('자시안은 검왕 자시안으로 각성했다! (공격 1단계 상승!)', 900, sid);
        } else {
          await say('자마젠타가 첫 쓰러뜨리기를 달성해 녹슨방패가 눈부시게 빛난다!', 700, sid);
          await playEvoFx(
            true,
            '#ef4444',
            '#fde047',
            () => {
              p.id = 10189;
              p.sd = 'zamazenta-crowned';
              p.nm = '자마젠타(방패왕)';
              p.tp = ['격투', '강철'];
              p.ot = ['격투', '강철'];
              p.sc = 1.53;
              p.st.def = calcStat(140);
              p.st.spd = calcStat(140);
              p.st.spe = calcStat(128);
              p.stg.def = Math.min(6, p.stg.def + 1);
              syncUi();
            },
            sid,
            'HERO'
          );
          await say('자마젠타는 방패왕 자마젠타로 각성했다! (방어 1단계 상승!)', 900, sid);
        }
        if (sid !== sessionRef.current) return true;
      }

      if (p.hp > 0 && p.battleBond && !p.ash) {
        p.ash = 1;
        await say('개굴닌자가 첫 쓰러뜨리기를 달성해 트레이너와의 유대가 강하게 공명한다!', 700, sid);
        await playEvoFx(
          true,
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
        if (sid !== sessionRef.current) return true;
        await say(
          '특성 유대변화로 지우개굴닌자로 변신했다! (공격·방어·특방·속도 2단계 상승 · 기술배치 변경 · 물수리검 강화!)',
          900,
          sid
        );
      }

      if (e.canReviveMMY) {
        e.canReviveMMY = false;
        battleSound.stopBgm(true, 1.85);
        await say('비주기: "크윽... 여기서 끝날 순 없다! 일어나라, 뮤츠!!"', 3200, sid);
        if (sid !== sessionRef.current) return true;
        setEnemyAnimClass('');
        ballBurst(false, '#a855f7');
        e.id = 150;
        e.sd = 'mewtwo';
        e.nm = '뮤츠';
        e.tp = ['에스퍼'];
        e.mMX = 0;
        e.hp = e.maxHp;
        e.sts = 0;
        e.cf = 0;
        e.slp = 0;
        e.tox = 0;
        e.seed = 0;
        e.cursed = 0;
        e.taunt = 0;
        e.roosted = false;
        e.chargingMove = null;
        e.turnsOnField = 0;
        e.stg = { atk: 0, def: 0, spa: 0, spd: 0, spe: 0 };
        e.eva = 0;
        e.sc = 1.5;
        e.dm = 'dot-f';
        e.st.atk = calcStat(110);
        e.st.def = calcStat(90);
        e.st.spa = calcStat(154);
        e.st.spd = calcStat(90);
        e.st.spe = calcStat(130);
        e.mv.forEach((mv) => {
          mv.cp = mv.pp;
        });
        battleSound.heal();
        syncUi();
        await say('쓰러졌던 뮤츠가 강렬한 염력과 함께 부활했다!', 1300, sid);
        if (sid !== sessionRef.current) return true;

        await say('비주기의 뮤츠나이트Y가 눈부신 보랏빛으로 폭주한다!', 1100, sid);
        await playEvoFx(
          false,
          '#c084fc',
          '#38bdf8',
          () => {
            e.id = 10044;
            e.sd = 'mewtwo-megay';
            e.nm = '메가뮤츠 Y';
            e.tp = ['에스퍼'];
            e.mMY = 1;
            e.sc = 1.46;
            e.dm = 'dot-f';
            e.st.atk = calcStat(150);
            e.st.def = calcStat(70);
            e.st.spa = calcStat(194);
            e.st.spd = calcStat(120);
            e.st.spe = calcStat(140);
            syncUi();
          },
          sid,
          'MEGA'
        );
        if (sid !== sessionRef.current) return true;
        battleSound.playBgm('GIOVANNI_MMY');
        await say('뮤츠는 메가뮤츠 Y로 새롭게 메가진화했다!!', 1400, sid);
        if (sid !== sessionRef.current) return true;

        const faintedCount = snapRef.current.pt.filter((m) => m.hp <= 0).length;
        if (faintedCount > 0) {
          const maxRevive = Math.min(1, faintedCount);
          await say(
            `메가뮤츠 Y의 강대한 사이코 에너지가 공명한다! 쓰러진 내 포켓몬 ${maxRevive}마리를 선택해 부활시킬 수 있다!`,
            1400,
            sid
          );
          if (sid !== sessionRef.current) return true;

          const chosenIndices = await new Promise<number[]>((resolve) => {
            reviveResolverRef.current = resolve;
            setRevivePrompt({ maxCount: maxRevive });
          });
          if (sid !== sessionRef.current) return true;

          const revivedNames: string[] = [];
          for (const idx of chosenIndices) {
            const ally = snapRef.current.pt[idx];
            if (ally && ally.hp <= 0) {
              ally.hp = ally.maxHp;
              ally.sts = 0;
              ally.cf = 0;
              ally.slp = 0;
              ally.tox = 0;
              ally.seed = 0;
              ally.cursed = 0;
              ally.taunt = 0;
              ally.roosted = false;
              ally.chargingMove = null;
              ally.turnsOnField = 0;
              ally.ouc = 0;
              ally.stg = { atk: 0, def: 0, spa: 0, spd: 0, spe: 0 };
              ally.eva = 0;
              revivedNames.push(ally.nm);
            }
          }
          if (revivedNames.length > 0) {
            battleSound.heal();
            syncUi();
            await say(
              `${revivedNames.join(', ')}의 체력이 모두 회복되어 부활했다!`,
              900,
              sid
            );
          } else {
            await say('부활을 선택하지 않고 승부를 이어간다!', 650, sid);
          }
          if (sid !== sessionRef.current) return true;
        }

        if (p.hp <= 0 && sid === sessionRef.current) {
          setPlayerAnimClass('fnt');
          await say(`${josa(p.nm, '은', '는')} 쓰러졌다!`, 800, sid);
          if (sid !== sessionRef.current) return true;
          if (!snapRef.current.pt.some((m) => m.hp > 0)) {
            snapRef.current.over = true;
            battleSound.stopBgm(true);
            battleSound.defeat();
            syncUi();
            await say('눈앞이 깜깜해졌다... 비주기에게 패배했다.', 1100, sid);
            return true;
          }
          snapRef.current.fs = true;
          syncUi();
          updateDialogue('다음 포켓몬을 선택하세요!');
          setMenuView('SWITCH');
          return true;
        }

        return true;
      }

      if (willReviveBerserk100) {
        battleSound.stopBgm(true, 1.85);
        await say(
          '플라드리: "아직 끝나지 않았다...! 대지의 분노와 함께 완전한 모습으로 깨어나라, 지가르데!!"',
          2800,
          sid
        );
        if (sid !== sessionRef.current) return true;
        setEnemyAnimClass('');
        ballBurst(false, '#dc2626');
        battleSound.zygardeHeavyEntry();
        triggerQuake();
        await playEvoFx(
          false,
          '#dc2626',
          '#09090b',
          () => {
            e.id = 10120;
            e.sd = 'zygarde-complete';
            e.nm = '폭주 지가르데(100%폼)';
            e.formLabel = 'XYZ 폭주 퍼펙트폼';
            e.tp = ['드래곤', '땅'];
            e.ot = ['드래곤', '땅'];
            e.sc = 1.61;
            e.dm = 'dot-f';
            e.berserkZygarde = true;
            e.berserkPerfect = true;
            e.zygarde100 = true;
            e.berserkRootShieldHits = 2;
            e.maxHp = 401;
            e.hp = 401;
            e.sts = 0;
            e.cf = 0;
            e.slp = 0;
            e.tox = 0;
            e.seed = 0;
            e.cursed = 0;
            e.taunt = 0;
            e.roosted = false;
            e.chargingMove = null;
            e.turnsOnField = 0;
            e.stg = { atk: 0, def: 0, spa: 0, spd: 0, spe: 0 };
            e.eva = 0;
            e.st.atk = calcStat(130);
            e.st.def = calcStat(121);
            e.st.spa = calcStat(115);
            e.st.spd = calcStat(105);
            e.st.spe = calcStat(100);
            e.mv.forEach((mv) => {
              mv.cp = mv.pp;
            });
            syncUi();
          },
          sid,
          'ZYGARDE'
        );
        if (sid !== sessionRef.current) return true;

        battleSound.playBgm('LYSANDRE_ZYGARDE_100');
        battleSound.zygardeLowCry();
        triggerBerserkEyePulse();
        await say(
          '검붉은 거목의 뿌리가 대지를 뚫고 솟아오르며 폭주 지가르데(100%폼)으로 다시 부활했다!!',
          1400,
          sid
        );
        if (sid !== sessionRef.current) return true;
        await say(
          '거목의 뿌리 결계가 전개되었다! (처음 공격 2회 데미지 무효 · 상태이상 변화기는 적용)',
          1200,
          sid
        );
        if (sid !== sessionRef.current) return true;

        if (p.hp <= 0 && sid === sessionRef.current) {
          setPlayerAnimClass('fnt');
          await say(`${josa(p.nm, '은', '는')} 쓰러졌다!`, 800, sid);
          if (sid !== sessionRef.current) return true;
          if (!snapRef.current.pt.some((m) => m.hp > 0)) {
            snapRef.current.over = true;
            battleSound.stopBgm(true);
            battleSound.defeat();
            syncUi();
            await say('눈앞이 깜깜해졌다... 플라드리 박사에게 패배했다.', 1100, sid);
            return true;
          }
          snapRef.current.fs = true;
          syncUi();
          updateDialogue('다음 포켓몬을 선택하세요!');
          setMenuView('SWITCH');
          return true;
        }

        return true;
      }

      const ne = snapRef.current.et.findIndex((m) => m.hp > 0);
      if (ne === -1) {
        if (
          snapRef.current.stage === 'LYSANDRE' &&
          !snapRef.current.lysandreZygardeSummoned
        ) {
          snapRef.current.lysandreZygardeSummoned = true;
          battleSound.stopBgm(true, 1.85);
          await say(
            '플라드리: "크윽... 여기서 멈출 순 없다! 나와라 지가르데, 붉은 폭주로 세계를 정화하라!!"',
            3200,
            sid
          );
          if (sid !== sessionRef.current) return true;

          const zygardeBoss = createBerserkZygarde();
          snapRef.current.et.push(zygardeBoss);
          snapRef.current.ei = snapRef.current.et.length - 1;
          setEnemyAnimClass('zygarde-descend');
          syncUi();
          battleSound.zygardeHeavyEntry();
          triggerQuake();

          const arenaEl = arenaRef.current;
          const fxCv = fxCanvasRef.current;
          const ew = enemyWrapRef.current;
          if (arenaEl && fxCv && ew) {
            const targetPt = getElementCenter(arenaEl, ew);
            await runZygardeAerialDescentFx(arenaEl, fxCv, targetPt);
          } else {
            await wait(1150);
          }
          if (sid !== sessionRef.current) return true;

          setEnemyAnimClass('');
          battleSound.playBgm('LYSANDRE_ZYGARDE');
          battleSound.zygardeLowCry();
          triggerBerserkEyePulse();
          await say(
            '하늘에서 강렬한 붉은 섬광과 함께 XYZ 폭주 지가르데가 강림했다! (체력 401)',
            1400,
            sid
          );
          if (sid !== sessionRef.current) return true;

          if (snapRef.current.eSr && sid === sessionRef.current) {
            await applyStealthRock(zygardeBoss, sid);
            if (await chkFnt(sid)) return true;
          }

          if (p.hp <= 0 && sid === sessionRef.current) {
            setPlayerAnimClass('fnt');
            await say(`${josa(p.nm, '은', '는')} 쓰러졌다!`, 800, sid);
            if (sid !== sessionRef.current) return true;
            if (!snapRef.current.pt.some((m) => m.hp > 0)) {
              snapRef.current.over = true;
              battleSound.stopBgm(true);
              battleSound.defeat();
              syncUi();
              await say('눈앞이 깜깜해졌다... 플라드리 박사에게 패배했다.', 1100, sid);
              return true;
            }
            snapRef.current.fs = true;
            syncUi();
            updateDialogue('다음 포켓몬을 선택하세요!');
            setMenuView('SWITCH');
            return true;
          }

          return true;
        }

        stageWonRef.current = true;
        battleSound.playBgm('VICTORY');
        snapRef.current.wishingStars = (snapRef.current.wishingStars ?? 0) + 1;
        syncUi();
        if (snapRef.current.stage === 'GREEN') {
          await say(
            '트레이너 그린과의 승부에서 이겼다! (그린: 칫... 역시 만만치 않군!)',
            3200,
            sid
          );
          if (sid !== sessionRef.current) return true;
          battleSound.shinySparkle();
          await say('⭐ 트레이너를 쓰러뜨려 소원의별을 획득했다!', 900, sid);
          if (sid !== sessionRef.current) return true;
          if (seenLowGroupsRef.current.length >= 7) seenLowGroupsRef.current = [];
          const group = createRandomLegendaryGroup(seenLowGroupsRef.current, snapRef.current.pt);
          seenLowGroupsRef.current = [...seenLowGroupsRef.current, group.id];
          await say(
            snapRef.current.arceusEventDone
              ? '✨ 아르세우스 이벤트 달성 완료! 전설 이벤트에서는 더 이상 전설을 선택할 수 없다!'
              : '어디선가 전설의 포켓몬의 기운이 느껴진다!',
            1100,
            sid
          );
          if (sid !== sessionRef.current) return true;
          triggerLegendaryEncounter('GREEN', 'RED', group);
          return true;
        }
        if (snapRef.current.stage === 'RED') {
          await say(
            '포켓몬 트레이너 레드와의 승부에서 이겼다! (레드: ...... ......)',
            3200,
            sid
          );
          if (sid !== sessionRef.current) return true;
          battleSound.shinySparkle();
          await say('⭐ 트레이너를 쓰러뜨려 소원의별을 획득했다!', 900, sid);
          if (sid !== sessionRef.current) return true;
          if (seenLowGroupsRef.current.length >= 7) seenLowGroupsRef.current = [];
          const group = createRandomLegendaryGroup(seenLowGroupsRef.current, snapRef.current.pt);
          seenLowGroupsRef.current = [...seenLowGroupsRef.current, group.id];
          await say(
            snapRef.current.arceusEventDone
              ? '✨ 아르세우스 이벤트 달성 완료! 전설 이벤트에서는 더 이상 전설을 선택할 수 없다!'
              : '어디선가 전설의 포켓몬의 기운이 느껴진다!',
            1100,
            sid
          );
          if (sid !== sessionRef.current) return true;
          triggerLegendaryEncounter('RED', 'CYNTHIA', group);
          return true;
        }
        if (snapRef.current.stage === 'CYNTHIA') {
          await say(
            '챔피언 난천과의 결승전에서 승리했다! (난천: 훌륭한 유대감이었어!)',
            3200,
            sid
          );
          if (sid !== sessionRef.current) return true;
          battleSound.shinySparkle();
          await say('⭐ 트레이너를 쓰러뜨려 소원의별을 획득했다!', 900, sid);
          if (sid !== sessionRef.current) return true;
          if (seenHighGroupsRef.current.length >= 8) seenHighGroupsRef.current = [];
          const group = createHighLegendaryGroup(seenHighGroupsRef.current, snapRef.current.pt);
          seenHighGroupsRef.current = [...seenHighGroupsRef.current, group.id];
          await say(
            snapRef.current.arceusEventDone
              ? '✨ 아르세우스 이벤트 달성 완료! 전설 이벤트에서는 더 이상 전설을 선택할 수 없다!'
              : '시공을 뒤흔드는 초전설의 기운이 몰려온다!',
            1100,
            sid
          );
          if (sid !== sessionRef.current) return true;
          triggerLegendaryEncounter('CYNTHIA', 'N', group);
          return true;
        }
        if (snapRef.current.stage === 'N') {
          await say(
            '플라스마단 N과의 결전에서 승리했다! (N: 진실과 이상이 하나가 되었어...)',
            3200,
            sid
          );
          if (sid !== sessionRef.current) return true;
          battleSound.shinySparkle();
          await say('⭐ 트레이너를 쓰러뜨려 소원의별을 획득했다!', 900, sid);
          if (sid !== sessionRef.current) return true;
          if (seenHighGroupsRef.current.length >= 8) seenHighGroupsRef.current = [];
          const group = createHighLegendaryGroup(seenHighGroupsRef.current, snapRef.current.pt);
          seenHighGroupsRef.current = [...seenHighGroupsRef.current, group.id];
          await say(
            snapRef.current.arceusEventDone
              ? '✨ 아르세우스 이벤트 달성 완료! 전설 이벤트에서는 더 이상 전설을 선택할 수 없다!'
              : '로켓단 비밀 기지 결전을 앞두고 초전설의 기운이 응답한다!',
            1100,
            sid
          );
          if (sid !== sessionRef.current) return true;
          triggerLegendaryEncounter('N', 'GIOVANNI', group);
          return true;
        }
        if (snapRef.current.stage === 'GIOVANNI') {
          await say(
            '로켓단 보스 비주기와의 결전에서 승리했다! (비주기: 큭... 로켓단의 야망이 무너지다니...)',
            3200,
            sid
          );
          if (sid !== sessionRef.current) return true;
          battleSound.shinySparkle();
          await say('⭐ 트레이너를 쓰러뜨려 소원의별을 획득했다!', 900, sid);
          if (sid !== sessionRef.current) return true;
          if (seenHighGroupsRef.current.length >= 8) seenHighGroupsRef.current = [];
          const group = createHighLegendaryGroup(seenHighGroupsRef.current, snapRef.current.pt);
          seenHighGroupsRef.current = [...seenHighGroupsRef.current, group.id];
          await say(
            snapRef.current.arceusEventDone
              ? '✨ 아르세우스 이벤트 달성 완료! 전설 이벤트에서는 더 이상 전설을 선택할 수 없다!'
              : '플레어단 비밀 기지의 최종 결전을 앞두고 초전설의 기운이 응답한다!',
            1100,
            sid
          );
          if (sid !== sessionRef.current) return true;
          triggerLegendaryEncounter('GIOVANNI', 'LYSANDRE', group);
          return true;
        }
        await say(
          '플레어단 보스 플라드리 박사와 폭주 지가르데와의 최종 결전에서 승리했다! (플라드리: 이런... 나의 이상이...) ',
          3200,
          sid
        );
        if (sid !== sessionRef.current) return true;
        battleSound.shinySparkle();
        await say('⭐ 트레이너를 쓰러뜨려 소원의별을 획득했다!', 900, sid);
        if (sid !== sessionRef.current) return true;
        snapRef.current.over = true;
        syncUi();
        await say(
          '🏆 그린, 레드, 난천, N, 비주기, 그리고 플라드리 박사와 폭주 지가르데까지 모두 쓰러뜨리고 진정한 챔피언이 되었다!!',
          3200,
          sid
        );
        return true;
      }

      snapRef.current.ei = ne;
      const enteringEnemy = eMon();
      enteringEnemy.turnsOnField = 0;
      enteringEnemy.roosted = false;
      enteringEnemy.chargingMove = null;
      setEnemyAnimClass('');
      syncUi();
      const tn =
        snapRef.current.stage === 'LYSANDRE'
          ? '플라드리 박사'
          : snapRef.current.stage === 'GIOVANNI'
            ? '보스 비주기'
            : snapRef.current.stage === 'N'
              ? '트레이너 N'
              : snapRef.current.stage === 'CYNTHIA'
                ? '챔피언 난천'
                : snapRef.current.stage === 'RED'
                  ? '포켓몬 트레이너 레드'
                  : '트레이너 그린';
      const isNZekromPhase2 =
        snapRef.current.stage === 'N' && enteringEnemy.id === 644 && sid === sessionRef.current;
      if (isNZekromPhase2) {
        battleSound.stopBgm(true, 1.85);
      }
      await say(
        `${josa(tn, '은', '는')} ${josa(enteringEnemy.nm, '을', '를')} 내보냈다!`,
        isNZekromPhase2 ? 1500 : 800,
        sid
      );
      if (isNZekromPhase2 && sid === sessionRef.current) {
        battleSound.playBgm('N_ZEKROM');
      }
      if (enteringEnemy.shiny && sid === sessionRef.current) {
        await playShinyEntryFx(false, enteringEnemy, sid);
      }
      if (snapRef.current.eSr && sid === sessionRef.current) {
        await applyStealthRock(enteringEnemy, sid);
        if (await chkFnt(sid)) return true;
      }
      await evoEnemy(enteringEnemy, sid);
      if (enteringEnemy.hp > 0 && sid === sessionRef.current) {
        await triggerEntryAbility(enteringEnemy, pMon(), snapRef.current.et, sid);
      }
    }

    if (p.hp <= 0 && sid === sessionRef.current) {
      setPlayerAnimClass('fnt');
      await say(`${josa(p.nm, '은', '는')} 쓰러졌다!`, 800, sid);
      if (sid !== sessionRef.current) return true;

      if (!snapRef.current.pt.some((m) => m.hp > 0)) {
        snapRef.current.over = true;
        battleSound.stopBgm(true);
        battleSound.defeat();
        syncUi();
        const lm =
          snapRef.current.stage === 'LYSANDRE'
            ? '플라드리 박사에게 패배했다.'
            : snapRef.current.stage === 'GIOVANNI'
              ? '비주기에게 패배했다.'
              : snapRef.current.stage === 'N'
                ? 'N에게 패배했다.'
                : snapRef.current.stage === 'CYNTHIA'
                  ? '난천에게 패배했다.'
                  : snapRef.current.stage === 'RED'
                    ? '레드에게 패배했다.'
                    : '그린에게 패배했다.';
        await say(`눈앞이 깜깜해졌다... ${lm}`, 1100, sid);
        return true;
      }

      snapRef.current.fs = true;
      syncUi();
      updateDialogue('다음 포켓몬을 선택하세요!');
      setMenuView('SWITCH');
      return true;
    }

    return false;
  };

  const turnEnd = async (sid: number) => {
    if (
      sid !== sessionRef.current ||
      snapRef.current.over ||
      encounterRef.current ||
      stageWonRef.current
    ) {
      return;
    }
    if (!snapRef.current.over && !snapRef.current.fs) {
      const pCur = pMon();
      const eCur = eMon();
      pCur.roosted = false;
      eCur.roosted = false;
      pCur.protectKind = 0;
      eCur.protectKind = 0;
      await endTurn(pCur, eCur, sid);
      await endTurn(eCur, pCur, sid);
      if (!(await chkFnt(sid))) {
        pCur.turnsOnField = (pCur.turnsOnField ?? 0) + 1;
        eCur.turnsOnField = (eCur.turnsOnField ?? 0) + 1;
        for (const mon of [pCur, eCur]) {
          if (mon.hp > 0 && mon.taunt && mon.taunt > 0) {
            mon.taunt--;
            if (mon.taunt === 0) {
              await say(`${mon.nm}의 도발이 풀렸다!`, 480, sid);
            }
          }
        }
        if (snapRef.current.eScr.ls > 0) snapRef.current.eScr.ls--;
        if (snapRef.current.eScr.rf > 0) snapRef.current.eScr.rf--;
        if (snapRef.current.pScr) {
          if (snapRef.current.pScr.ls > 0) snapRef.current.pScr.ls--;
          if (snapRef.current.pScr.rf > 0) snapRef.current.pScr.rf--;
        }
        if (snapRef.current.w) {
          snapRef.current.w.t--;
          if (snapRef.current.w.t <= 0) {
            const wt = snapRef.current.w.type;
            snapRef.current.w = null;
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
            await say(weatherEndMsg, 650, sid);
          } else {
            syncUi();
          }
        }
        if (snapRef.current.terrain) {
          snapRef.current.terrain.t--;
          if (snapRef.current.terrain.t <= 0) {
            snapRef.current.terrain = null;
            syncUi();
            await say('그래스필드가 원래대로 돌아왔다!', 600, sid);
          } else {
            syncUi();
          }
        }
      }
    }
    if (sid !== sessionRef.current) return;
    snapRef.current.busy = false;
    syncUi();
    if (!snapRef.current.over && !snapRef.current.fs) {
      updateDialogue(`${josa(pMon().nm, '은', '는')} 무엇을 할까?`);
      setMenuView('MAIN');
    }
  };

  const handleFlinchedActor = async (
    victim: Pokemon,
    attacker: Pokemon,
    sid: number
  ): Promise<boolean> => {
    const vAb = resolvePokemonAbilityId(victim);
    const broken = isDefenderAbilityBroken(attacker, vAb);
    if (!broken && vAb === 'inner_focus') {
      await say(`${victim.nm}의 정신력으로 풀죽지 않았다!`, 580, sid);
      return false;
    }
    victim.chargingMove = null;
    await say(`${josa(victim.nm, '은', '는')} 풀죽어서 움직일 수 없다!`, 700, sid);
    if (vAb === 'steadfast' && victim.stg.spe < 6 && sid === sessionRef.current) {
      victim.stg.spe = Math.min(6, victim.stg.spe + 1);
      battleSound.statStage(true);
      syncUi();
      await say(`${victim.nm}의 불굴의마음으로 스피드가 올랐다!`, 560, sid);
    }
    return true;
  };

  const handleUseMove = async (i: number) => {
    if (snapRef.current.busy || snapRef.current.over) return;
    battleSound.uiMenu('MOVE');
    const sid = sessionRef.current;
    snapRef.current.busy = true;
    const ag = snapRef.current.gArm;
    snapRef.current.gArm = false;

    const p = pMon();
    const e = eMon();
    p.protectKind = 0;
    e.protectKind = 0;
    syncUi();

    if (ag && !snapRef.current.gUsed) {
      await evoPlayer(p, sid);
      if (sid !== sessionRef.current) return;
    }

    const pm = p.mv[i];
    const em = aiMove();
    const pPr = getMovePriority(pm, p);
    const ePr = getMovePriority(em, e);
    const pf =
      pPr !== ePr ? pPr > ePr : getSpeed(p, e) >= getSpeed(e, p);

    if (pf) {
      const r = await execAtk(p, e, pm, true, sid, {
        foeMoveCat: em.cat,
        foeAlreadyMoved: false,
      });
      if (!(await chkFnt(sid)) && e.hp > 0 && sid === sessionRef.current) {
        const flinched = r.fl ? await handleFlinchedActor(e, p, sid) : false;
        if (!flinched && sid === sessionRef.current) {
          await execAtk(e, p, em, false, sid, {
            foeMoveCat: pm.cat,
            foeAlreadyMoved: true,
          });
        }
        await chkFnt(sid);
      }
    } else {
      const r = await execAtk(e, p, em, false, sid, {
        foeMoveCat: pm.cat,
        foeAlreadyMoved: false,
      });
      if (!(await chkFnt(sid)) && p.hp > 0 && sid === sessionRef.current) {
        const flinched = r.fl ? await handleFlinchedActor(p, e, sid) : false;
        if (!flinched && sid === sessionRef.current) {
          await execAtk(p, e, pm, true, sid, {
            foeMoveCat: em.cat,
            foeAlreadyMoved: true,
          });
        }
        await chkFnt(sid);
      }
    }

    if (
      !snapRef.current.over &&
      !encounterRef.current &&
      !stageWonRef.current &&
      sid === sessionRef.current
    ) {
      await turnEnd(sid);
    }
  };

  const handleSwitchPokemon = async (ni: number, forced: boolean) => {
    if (snapRef.current.busy && !forced) return;
    battleSound.uiMenu('CONFIRM');
    const sid = sessionRef.current;
    snapRef.current.busy = true;
    snapRef.current.fs = false;
    snapRef.current.gArm = false;
    syncUi();

    const o = pMon();
    o.protectKind = 0;
    o.protectConsecutive = 0;
    o.illusionTarget = undefined;
    o.flashFireBoosted = false;
    o.liberoUsed = false;
    o.copiedAbility = undefined;
    if (o.id === 681 && o.bladeForm) {
      o.bladeForm = false;
      o.st.atk = calcStat(50);
      o.st.def = calcStat(140);
      o.st.spa = calcStat(50);
      o.st.spd = calcStat(140);
    }
    eMon().protectKind = 0;

    if (o.hp > 0) {
      const oAb = resolvePokemonAbilityId(o);
      if (oAb === 'regenerator' && o.hp < o.maxHp) {
        o.hp = Math.min(o.maxHp, o.hp + Math.max(1, Math.floor(o.maxHp / 3)));
        battleSound.heal();
        syncUi();
        await say(`${o.nm}의 재생력으로 체력이 회복되었다!`, 620, sid);
        if (sid !== sessionRef.current) return;
      } else if (oAb === 'natural_cure' && o.sts !== 0) {
        o.sts = 0;
        o.slp = 0;
        o.tox = 0;
        battleSound.heal();
        syncUi();
        await say(`${o.nm}의 자연회복으로 상태이상이 나았다!`, 600, sid);
        if (sid !== sessionRef.current) return;
      }
    }

    o.stg = { atk: 0, def: 0, spa: 0, spd: 0, spe: 0 };
    o.eva = 0;
    o.cf = 0;
    o.seed = 0;
    o.cursed = 0;
    o.taunt = 0;
    o.roosted = false;
    o.chargingMove = null;
    o.turnsOnField = 0;
    o.ouc = 0;
    o.regiSynergyApplied = false;
    if (o.sts === 'TOX') o.tox = 1;

    if (!forced) {
      await say(`돌아와! ${o.nm}!`, 600, sid);
      if (sid !== sessionRef.current) return;
    }

    snapRef.current.pi = ni;
    const enteringPlayer = pMon();
    enteringPlayer.turnsOnField = 0;
    enteringPlayer.roosted = false;
    enteringPlayer.chargingMove = null;
    enteringPlayer.regiSynergyApplied = false;
    enteringPlayer.protectKind = 0;
    enteringPlayer.protectConsecutive = 0;
    setPlayerAnimClass('');
    ballBurst(true, '#38bdf8');
    syncUi();
    await say(`가랏! ${enteringPlayer.nm}!`, 700, sid);
    if (sid !== sessionRef.current) return;
    if (enteringPlayer.shiny) {
      await playShinyEntryFx(true, enteringPlayer, sid);
      if (sid !== sessionRef.current) return;
    }

    let enteredDead = false;
    if (snapRef.current.pSr && sid === sessionRef.current) {
      await applyStealthRock(enteringPlayer, sid);
      enteredDead = await chkFnt(sid);
    }

    if (!enteredDead && sid === sessionRef.current) {
      await applyRegiSynergyOnEntry(enteringPlayer, snapRef.current.pt, sid);
    }

    if (!enteredDead && sid === sessionRef.current) {
      await triggerAutoLatiMega(true, sid);
    }

    if (!enteredDead && sid === sessionRef.current) {
      await triggerEntryAbility(enteringPlayer, eMon(), snapRef.current.pt, sid);
    }

    if (!enteredDead && !forced && sid === sessionRef.current) {
      const em = aiMove();
      await execAtk(eMon(), enteringPlayer, em, false, sid, {
        foeMoveCat: '변화',
        foeAlreadyMoved: true,
      });
      await chkFnt(sid);
    }

    if (
      !snapRef.current.over &&
      !encounterRef.current &&
      !stageWonRef.current &&
      !snapRef.current.fs &&
      sid === sessionRef.current
    ) {
      await turnEnd(sid);
    }
  };

  const handleUseBag = async (k: 'hp' | 'fh') => {
    if (snapRef.current.busy || snapRef.current.over) return;
    const p = pMon();
    if (k === 'hp' && p.hp === p.maxHp) {
      await say('이미 체력이 가득 차 있다!', 800);
      return;
    }
    if (k === 'fh' && !p.sts && !p.cf) {
      await say('상태이상에 걸려 있지 않다!', 800);
      return;
    }

    battleSound.uiMenu('CONFIRM');
    const sid = sessionRef.current;
    snapRef.current.busy = true;
    snapRef.current.gArm = false;
    snapRef.current.bag[k]--;

    if (k === 'hp') {
      p.hp = Math.min(p.maxHp, p.hp + 120);
      battleSound.heal();
      syncUi();
      await say(`고급상처약으로 ${p.nm}의 체력이 회복되었다!`, 800, sid);
    } else {
      p.sts = 0;
      p.cf = 0;
      p.slp = 0;
      p.tox = 0;
      battleSound.heal();
      syncUi();
      await say(`만병통치제로 ${p.nm}의 상태이상이 회복되었다!`, 800, sid);
    }

    if (sid !== sessionRef.current) return;
    await execAtk(eMon(), p, aiMove(), false, sid);
    await chkFnt(sid);
    if (
      !snapRef.current.over &&
      !encounterRef.current &&
      !stageWonRef.current &&
      sid === sessionRef.current
    ) {
      await turnEnd(sid);
    }
  };

  const handleTryRun = async () => {
    if (snapRef.current.busy || snapRef.current.over) return;
    battleSound.uiMenu('RUN');
    const sid = sessionRef.current;
    await say('안돼! 트레이너와의 승부에서는 도망칠 수 없다!', 850, sid);
    if (sid !== sessionRef.current) return;
    setDialogue(`${josa(pMon().nm, '은', '는')} 무엇을 할까?`);
  };

  const handleToggleGimmick = () => {
    const cur = snapRef.current;
    if (cur.busy || cur.over) return;
    const p = pMon();
    if (p.gk === 'PLATE') {
      if (cur.gUsed && !cur.arceusPlateClaimed) return;
      battleSound.uiMenu('GIMMICK', true);
      setPlateModal(true);
      return;
    }
    if (cur.gUsed) return;
    const hasFusionPartner = cur.pt.some((m) => m.id === 643 || m.id === 644);
    if (p.id === 646 && !p.kyuremForm && hasFusionPartner) {
      battleSound.uiMenu('GIMMICK', true);
      setFusionModal(true);
      return;
    }
    const nextArmed = !cur.gArm;
    battleSound.uiMenu('GIMMICK', nextArmed);
    cur.gArm = nextArmed;
    syncUi();
  };

  const handleConfirmPlate = async (plateType: PokemonType) => {
    setPlateModal(false);
    const cur = snapRef.current;
    if (cur.busy || cur.over || (cur.gUsed && !cur.arceusPlateClaimed)) return;
    const p = pMon();
    if (p.gk !== 'PLATE') return;

    const sid = sessionRef.current;
    const info = getArceusPlateInfo(plateType);
    const theme = TERA_THEME[plateType];
    cur.busy = true;
    cur.gArm = false;
    cur.gUsed = true;
    cur.arceusPlateClaimed = true;
    cur.gLbl = `멀티타입 · ${info.plateName}`;
    syncUi();

    await say(
      `아르세우스가 ${info.plateName}(을)를 몸에 두르기 시작했다!`,
      620,
      sid
    );
    await playEvoFx(
      true,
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
      900,
      sid
    );
    if (sid !== sessionRef.current) return;
    cur.busy = false;
    syncUi();
    updateDialogue(`${josa(p.nm, '은', '는')} 무엇을 할까?`);
    setMenuView('FIGHT');
  };

  const handleConfirmFusion = async (partner: 'RESHIRAM' | 'ZEKROM') => {
    setFusionModal(false);
    const cur = snapRef.current;
    if (cur.busy || cur.over || cur.gUsed) return;
    const p = pMon();
    if (p.id !== 646 || p.kyuremForm) return;
    const hasPartner = cur.pt.some((m) =>
      partner === 'RESHIRAM' ? m.id === 643 : m.id === 644
    );
    if (!hasPartner) return;

    const sid = sessionRef.current;
    cur.busy = true;
    cur.gArm = false;
    cur.gUsed = true;
    syncUi();

    if (partner === 'RESHIRAM') {
      cur.gLbl = '화이트큐레무 합체';
      await say(
        '유전자쐐기가 눈부시게 공명한다! 큐레무와 레시라무의 진실의 힘이 하나가 된다!',
        700,
        sid
      );
      await playEvoFx(
        true,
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
          if (glIdx >= 0) {
            p.mv[glIdx] = { ...MOVES.iceburn, cp: MOVES.iceburn.pp };
          }
          const partnerIdx = cur.pt.findIndex((m) => m.id === 643);
          if (partnerIdx >= 0) {
            const [absorbed] = cur.pt.splice(partnerIdx, 1);
            p.fusedPartner = absorbed;
            cur.pi = cur.pt.indexOf(p);
          }
          syncUi();
        },
        sid,
        'FUSION'
      );
      if (sid !== sessionRef.current) return;
      await say(
        '레시라무가 합체하여 화이트큐레무가 되었다! (HP+120 / 얼어붙은 세계 → 콜드플레어 / 모든 기술에 화염·얼음결정 이펙트!)',
        950,
        sid
      );
    } else {
      cur.gLbl = '블랙큐레무 합체';
      await say(
        '유전자쐐기가 격렬하게 공명한다! 큐레무와 제크로무의 이상의 힘이 하나가 된다!',
        700,
        sid
      );
      await playEvoFx(
        true,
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
          if (glIdx >= 0) {
            p.mv[glIdx] = { ...MOVES.freezeshock, cp: MOVES.freezeshock.pp };
          }
          const partnerIdx = cur.pt.findIndex((m) => m.id === 644);
          if (partnerIdx >= 0) {
            const [absorbed] = cur.pt.splice(partnerIdx, 1);
            p.fusedPartner = absorbed;
            cur.pi = cur.pt.indexOf(p);
          }
          syncUi();
        },
        sid,
        'FUSION'
      );
      if (sid !== sessionRef.current) return;
      await say(
        '제크로무가 합체하여 블랙큐레무가 되었다! (HP+120 / 얼어붙은 세계 → 프리즈볼트 / 모든 기술에 번개·얼음결정 이펙트!)',
        950,
        sid
      );
    }

    if (sid !== sessionRef.current) return;
    cur.busy = false;
    syncUi();
    updateDialogue(`${josa(p.nm, '은', '는')} 무엇을 할까?`);
    setMenuView('FIGHT');
  };

  const handleSelectMenu = (view: MenuView) => {
    if (view === 'FIGHT') battleSound.uiMenu('FIGHT');
    else if (view === 'BAG') battleSound.uiMenu('BAG');
    else if (view === 'SWITCH') battleSound.uiMenu('SWITCH');
    else battleSound.uiMenu('BACK');
    if (view !== 'FIGHT') {
      snapRef.current.gArm = false;
      syncUi();
    }
    setMenuView(view);
  };

  const handleEncounterComplete = useCallback(() => {
    const current = encounterRef.current;
    encounterRef.current = null;
    setEncounterDraft(null);
    if (current) {
      legendaryDraftRef.current = current;
      setLegendaryDraft(current);
    }
  }, []);

  const handleConfirmRevive = useCallback((indices: number[]) => {
    setRevivePrompt(null);
    const resolver = reviveResolverRef.current;
    reviveResolverRef.current = null;
    resolver?.(indices);
  }, []);

  const handleConfirmLegendarySwap = async (
    legendaryIndex: number,
    replaceSlotIndex: number
  ) => {
    if (!legendaryDraft || snapRef.current.arceusEventDone) return;
    battleSound.powerUp();
    const { nextStage, group } = legendaryDraft;
    const chosen = group.mons[legendaryIndex];
    const replaced = snapRef.current.pt[replaceSlotIndex];
    const updatedTeam = [...snapRef.current.pt];
    updatedTeam[replaceSlotIndex] = chosen;
    if (replaced.fusedPartner && updatedTeam.length < 6) {
      updatedTeam.push(replaced.fusedPartner);
    }
    snapRef.current.pt = updatedTeam;
    legendaryDraftRef.current = null;
    setLegendaryDraft(null);
    await say(
      `${replaced.nm} 대신 ${josa(chosen.nm, '이', '가')} 파티에 합류했다!`,
      900
    );

    // Creation Trio Resonance Check: if 2 of Dialga(483), Palkia(484), Giratina(487) are present (and no Arceus yet)
    const hasArceus = updatedTeam.some((m) => m.id === 493);
    const presentTrio = updatedTeam.filter((m) =>
      (CREATION_TRIO_IDS as readonly number[]).includes(m.id)
    );
    if (!hasArceus && presentTrio.length === 2) {
      const missingId = CREATION_TRIO_IDS.find(
        (id) => !presentTrio.some((m) => m.id === id)
      )!;
      const addedThird = rollShiny(HIGH_LEGENDARY_FACTORIES[missingId]());
      const removedOthers = updatedTeam.filter(
        (m) => !(CREATION_TRIO_IDS as readonly number[]).includes(m.id)
      );
      const arceusMon = rollShiny(createArceus());
      const originTrio = [...presentTrio, addedThird].map((m) =>
        transformToOriginForm(m)
      );
      const finalTeam = [...originTrio, arceusMon];

      snapRef.current.arceusEventDone = true;
      snapRef.current.pt = finalTeam;
      snapRef.current.pi = 0;
      syncUi();

      setArceusEvent({
        data: {
          existingTrio: presentTrio,
          addedThird,
          originTrio,
          removedOthers,
          arceus: arceusMon,
        },
        nextStage,
        finalTeam,
      });
      return;
    }

    if (nextStage === 'CHAMPION') {
      snapRef.current.pt = resetTeamForBattle(updatedTeam);
      snapRef.current.over = true;
      syncUi();
      await say(
        '🏆 그린, 레드, 난천, N, 그리고 최강의 보스 비주기까지 모두 꺾고 진정한 챔피언이 되었다!!',
        3200
      );
      return;
    }
    await launchStage(nextStage, {
      announceReset: true,
      overrideTeam: updatedTeam,
    });
  };

  const handleCompleteArceusEvent = async () => {
    if (!arceusEvent) return;
    const { data, nextStage, finalTeam } = arceusEvent;
    setArceusEvent(null);
    snapRef.current.arceusEventDone = true;
    snapRef.current.pt = finalTeam;
    snapRef.current.pi = 0;
    addLog(
      `✨ 시공의 삼신 공명으로 ${data.addedThird.nm}이(가) 자동 추가되어 디아루가·펄기아·기라티나가 전부 오리진폼으로 각성하고, 나머지 포켓몬이 사라진 뒤 ${data.arceus.nm}(HP ${data.arceus.maxHp})가 파티에 합류했다!`
    );
    if (nextStage === 'CHAMPION') {
      snapRef.current.pt = resetTeamForBattle(finalTeam);
      snapRef.current.over = true;
      syncUi();
      await say(
        '🏆 그린, 레드, 난천, N, 그리고 최강의 보스 비주기까지 모두 꺾고 진정한 챔피언이 되었다!!',
        3200
      );
      return;
    }
    await launchStage(nextStage, {
      announceReset: true,
      overrideTeam: finalTeam,
      arceusEventDone: true,
    });
  };

  const handleRerollLegendaryDraft = () => {
    const current = legendaryDraftRef.current ?? legendaryDraft;
    if (!current || snapRef.current.arceusEventDone) return;
    const stars = snapRef.current.wishingStars ?? 0;
    if (stars < 1) return;

    snapRef.current.wishingStars = stars - 1;
    battleSound.shinySparkle();

    const isHigh =
      current.defeatedStage === 'CYNTHIA' || current.defeatedStage === 'N';
    const seenRef = isHigh ? seenHighGroupsRef : seenLowGroupsRef;
    const totalGroups = isHigh ? 8 : 7;
    const exclude = Array.from(new Set([...seenRef.current, current.group.id]));
    const nextGroup = isHigh
      ? createHighLegendaryGroup(
          exclude.length >= totalGroups ? [current.group.id] : exclude,
          snapRef.current.pt
        )
      : createRandomLegendaryGroup(
          exclude.length >= totalGroups ? [current.group.id] : exclude,
          snapRef.current.pt
        );
    if (exclude.length >= totalGroups) {
      seenRef.current = [nextGroup.id];
    } else {
      seenRef.current = [
        ...seenRef.current.filter((id) => id !== nextGroup.id),
        nextGroup.id,
      ];
    }

    const nextDraft: LegendaryDraftState = {
      ...current,
      group: nextGroup,
    };
    legendaryDraftRef.current = nextDraft;
    setLegendaryDraft(nextDraft);
    syncUi();

    const rerollMsg = `⭐ 소원의별을 사용해 전설의 포켓몬(${nextGroup.title})을 다시 뽑았다!`;
    updateDialogue(rerollMsg);
    addLog(rerollMsg);
  };

  const handleOpenSubLegendaryShop = (fromDraft = false) => {
    battleSound.click();
    setSubLegendaryShop({
      mons: createGuaranteedSubLegendaryList(),
      fromDraft,
    });
  };

  const handleConfirmSubLegendaryShop = async (
    chosen: Pokemon,
    replaceSlotIndex: number
  ) => {
    const cur = snapRef.current;
    if (cur.arceusEventDone) return;
    const stars = cur.wishingStars ?? 0;
    if (stars < SUB_LEGENDARY_STAR_COST) return;

    const isFromDraft = Boolean(subLegendaryShop?.fromDraft && legendaryDraft);
    const draftNextStage = legendaryDraft?.nextStage;

    cur.wishingStars = stars - SUB_LEGENDARY_STAR_COST;
    const replaced = cur.pt[replaceSlotIndex];
    const recruited = isFromDraft ? chosen : resetPokemonForBattle(chosen);
    const updatedTeam = [...cur.pt];
    updatedTeam[replaceSlotIndex] = recruited;
    if (replaced?.fusedPartner && updatedTeam.length < 6) {
      updatedTeam.push(resetPokemonForBattle(replaced.fusedPartner));
    }
    cur.pt = updatedTeam;
    if (!isFromDraft && replaceSlotIndex === cur.pi) {
      cur.fs = false;
      setPlayerAnimClass('');
    }
    setSubLegendaryShop(null);
    battleSound.powerUp();

    if (isFromDraft && draftNextStage) {
      legendaryDraftRef.current = null;
      setLegendaryDraft(null);
      await say(
        `⭐ 소원의별을 사용해 ${replaced.nm} 대신 ${josa(recruited.nm, '이', '가')} 확정 영입되었다!`,
        900
      );
      if (draftNextStage === 'CHAMPION') {
        snapRef.current.pt = resetTeamForBattle(updatedTeam);
        snapRef.current.over = true;
        syncUi();
        await say(
          '🏆 그린, 레드, 난천, N, 그리고 최강의 보스 비주기까지 모두 꺾고 진정한 챔피언이 되었다!!',
          3200
        );
        return;
      }
      await launchStage(draftNextStage, {
        announceReset: true,
        overrideTeam: updatedTeam,
      });
      return;
    }

    syncUi();
    const recruitMsg = `⭐ 소원의별을 사용해 ${replaced.nm} 대신 ${josa(recruited.nm, '이', '가')} 확정 영입되었다!`;
    addLog(recruitMsg);
    if (!cur.over && !cur.busy) {
      updateDialogue(
        cur.fs
          ? '다음 포켓몬을 선택하세요!'
          : `${josa(cur.pt[cur.pi].nm, '은', '는')} 무엇을 할까?`
      );
    }
  };

  const handleSkipLegendarySwap = async () => {
    if (!legendaryDraft) return;
    battleSound.click();
    const { nextStage } = legendaryDraft;
    legendaryDraftRef.current = null;
    setLegendaryDraft(null);
    if (nextStage === 'CHAMPION') {
      snapRef.current.pt = resetTeamForBattle(snapRef.current.pt);
      snapRef.current.over = true;
      syncUi();
      await say(
        '🏆 그린, 레드, 난천, N, 그리고 최강의 보스 비주기까지 모두 꺾고 진정한 챔피언이 되었다!!',
        3200
      );
      return;
    }
    await launchStage(nextStage, {
      announceReset: true,
      preserveTeam: true,
    });
  };

  const handleOpenSaveModal = () => {
    battleSound.click();
    setSaveSlots(loadAllSaveSlots());
    setSaveModal({ mode: 'save' });
  };

  const handleSaveToSlot = (slot: SaveSlotId) => {
    battleSound.click();
    if (saveCurrentGameToSlot(slot)) {
      setSaveModal(null);
      setSaveFeedback(slot);
      setTimeout(() => setSaveFeedback(null), 1900);
    }
  };

  const handleLoadSavedFromUi = async () => {
    battleSound.click();
    const backup = await loadAllSaveSlotsBackup();
    setSaveSlots(backup);
    if (hasAnySavedSlot(backup)) {
      setSaveModal({ mode: 'load' });
    }
  };

  const handleLoadSlot = (slot: SaveSlotId) => {
    battleSound.click();
    const target = saveSlots[slot] ?? loadAllSaveSlots()[slot];
    if (target) {
      restoreSavedGame(target);
    }
  };

  const handleFreshRestart = () => {
    battleSound.click();
    sessionRef.current++;
    battleSound.stopBgm(true);
    setSaveModal(null);
    setEncounterDraft(null);
    setLegendaryDraft(null);
    setRevivePrompt(null);
    setFusionModal(false);
    setPlateModal(false);
    setSubLegendaryShop(null);
    setArceusEvent(null);
    setIntro({ show: false, open: false, flashGo: false, barPhase: 'idle' });
    setTeamBuilderCancelable(false);
    setTeamBuilderOpen(true);
  };

  const handleConfirmCustomTeam = (pickedTeam: Pokemon[]) => {
    setTeamBuilderOpen(false);
    setTeamBuilderCancelable(false);
    void launchStage('GREEN', {
      clearLog: true,
      overrideTeam: pickedTeam,
      arceusEventDone: false,
    });
  };

  const handleDeleteSlot = (slot: SaveSlotId) => {
    battleSound.click();
    const wasBoot = saveModal?.mode === 'boot';
    const next = clearSaveSlot(slot);
    setSaveSlots(next);
    if (wasBoot && !hasAnySavedSlot(next)) {
      setSaveModal(null);
      setIntro({ show: false, open: false, flashGo: false, barPhase: 'idle' });
      setTeamBuilderCancelable(false);
      setTeamBuilderOpen(true);
    } else if (saveModal?.mode === 'load' && !hasAnySavedSlot(next)) {
      setSaveModal(null);
    }
  };

  const handleSkipGame = () => {
    const cur = snapRef.current;
    if (
      cur.over ||
      encounterRef.current ||
      legendaryDraftRef.current ||
      revivePrompt !== null ||
      fusionModal ||
      plateModal ||
      saveModal !== null ||
      teamBuilderOpen ||
      subLegendaryShop !== null ||
      arceusEvent !== null
    ) {
      return;
    }
    battleSound.click();
    sessionRef.current++;

    if (reviveResolverRef.current) {
      reviveResolverRef.current([]);
      reviveResolverRef.current = null;
    }
    setRevivePrompt(null);
    setFusionModal(false);
    setPlateModal(false);
    if (fxOverlayRef.current) fxOverlayRef.current.innerHTML = '';
    if (fxCanvasRef.current) {
      const ctx = fxCanvasRef.current.getContext('2d');
      ctx?.clearRect(0, 0, fxCanvasRef.current.width, fxCanvasRef.current.height);
    }
    if (arenaRef.current) arenaRef.current.style.transform = '';

    setIntro({ show: false, open: false, flashGo: false, barPhase: 'idle' });
    setHideEnemyHud(false);
    setHidePlayerHud(false);
    setPlayerOverrideMon(null);
    setEnemyOverrideMon(null);
    setPlayerAnimClass('');
    setEnemyAnimClass('fnt');

    cur.et.forEach((m) => {
      m.hp = 0;
      m.canReviveMMY = false;
    });
    cur.busy = false;
    cur.fs = false;
    cur.gArm = false;
    cur.wishingStars = (cur.wishingStars ?? 0) + 1;
    stageWonRef.current = true;
    battleSound.playBgm('VICTORY');

    const trainerLabel = STAGES[cur.stage].trainerTitle;
    const skipMsg = `[스킵] ${trainerLabel}와의 배틀을 스킵하고 승리 처리했다!`;
    updateDialogue(skipMsg);
    addLog(skipMsg);

    if (cur.stage === 'GREEN') {
      if (seenLowGroupsRef.current.length >= 7) seenLowGroupsRef.current = [];
      const group = createRandomLegendaryGroup(seenLowGroupsRef.current, cur.pt);
      seenLowGroupsRef.current = [...seenLowGroupsRef.current, group.id];
      syncUi();
      triggerLegendaryEncounter('GREEN', 'RED', group);
      return;
    }
    if (cur.stage === 'RED') {
      if (seenLowGroupsRef.current.length >= 7) seenLowGroupsRef.current = [];
      const group = createRandomLegendaryGroup(seenLowGroupsRef.current, cur.pt);
      seenLowGroupsRef.current = [...seenLowGroupsRef.current, group.id];
      syncUi();
      triggerLegendaryEncounter('RED', 'CYNTHIA', group);
      return;
    }
    if (cur.stage === 'CYNTHIA') {
      if (seenHighGroupsRef.current.length >= 8) seenHighGroupsRef.current = [];
      const group = createHighLegendaryGroup(seenHighGroupsRef.current, cur.pt);
      seenHighGroupsRef.current = [...seenHighGroupsRef.current, group.id];
      syncUi();
      triggerLegendaryEncounter('CYNTHIA', 'N', group);
      return;
    }
    if (cur.stage === 'N') {
      if (seenHighGroupsRef.current.length >= 8) seenHighGroupsRef.current = [];
      const group = createHighLegendaryGroup(seenHighGroupsRef.current, cur.pt);
      seenHighGroupsRef.current = [...seenHighGroupsRef.current, group.id];
      syncUi();
      triggerLegendaryEncounter('N', 'GIOVANNI', group);
      return;
    }
    if (cur.stage === 'GIOVANNI') {
      if (seenHighGroupsRef.current.length >= 8) seenHighGroupsRef.current = [];
      const group = createHighLegendaryGroup(seenHighGroupsRef.current, cur.pt);
      seenHighGroupsRef.current = [...seenHighGroupsRef.current, group.id];
      syncUi();
      triggerLegendaryEncounter('GIOVANNI', 'LYSANDRE', group);
      return;
    }

    cur.over = true;
    syncUi();
    const champMsg =
      '🏆 그린, 레드, 난천, N, 비주기, 그리고 플라드리 박사와 폭주 지가르데까지 모두 쓰러뜨리고 진정한 챔피언이 되었다!!';
    updateDialogue(champMsg);
    addLog(champMsg);
  };

  const toggleMute = () => {
    const next = !muted;
    battleSound.muted = next;
    setMuted(next);
  };

  const handleEnterMultiMode = () => {
    battleSound.uiMenu('FIGHT');
    sessionRef.current++;
    battleSound.stopBgm(true);
    if (reviveResolverRef.current) {
      reviveResolverRef.current([]);
      reviveResolverRef.current = null;
    }
    setRevivePrompt(null);
    setFusionModal(false);
    setPlateModal(false);
    setTeamBuilderOpen(false);
    setSubLegendaryShop(null);
    setArceusEvent(null);
    setEncounterDraft(null);
    setLegendaryDraft(null);
    setSaveModal(null);
    setPlayerOverrideMon(null);
    setEnemyOverrideMon(null);
    setMultiP1(undefined);
    setMultiP2(undefined);
    setMultiInitPhase('CHAR_P1');
    setMultiSetupKey((k) => k + 1);
    setAppMode('MULTI_SETUP');
  };

  const handleExitMultiToSingle = () => {
    battleSound.stopBgm(true);
    setAppMode('SINGLE');
    if (intro.show || snapRef.current.busy || snapRef.current.over) {
      const hasAlive = snapRef.current.pt.some((m) => m.hp > 0);
      void launchStage(hasAlive ? snapRef.current.stage : 'GREEN', {
        preserveTeam: hasAlive,
        clearLog: !hasAlive,
      });
    } else {
      const curSnap = snapRef.current;
      const curE = curSnap.et[curSnap.ei];
      let nextBgm: BgmTrackId = curSnap.stage;
      if (
        curSnap.stage === 'GIOVANNI' &&
        (curE?.mMY === 1 || curSnap.et.some((m) => m.mMY === 1 && m.hp > 0))
      ) {
        nextBgm = 'GIOVANNI_MMY';
      } else if (curSnap.stage === 'N') {
        const zIdx = curSnap.et.findIndex((m) => m.id === 644);
        if (zIdx !== -1 && (curSnap.ei >= zIdx || curSnap.et[zIdx].hp < curSnap.et[zIdx].maxHp)) {
          nextBgm = 'N_ZEKROM';
        }
      } else if (curSnap.stage === 'LYSANDRE') {
        if (curE?.berserkPerfect || curSnap.et.some((m) => m.berserkPerfect && m.hp > 0)) {
          nextBgm = 'LYSANDRE_ZYGARDE_100';
        } else if (curE?.berserkZygarde || curSnap.et.some((m) => m.berserkZygarde && m.hp > 0)) {
          nextBgm = 'LYSANDRE_ZYGARDE';
        }
      }
      battleSound.playBgm(nextBgm);
    }
  };

  const handleRerollMultiDraft = () => {
    battleSound.stopBgm(true);
    setMultiP1((prev) =>
      prev ? { ...prev, draft: [], ready: false, nameConfirmed: true } : prev
    );
    setMultiP2((prev) =>
      prev ? { ...prev, draft: [], ready: false, nameConfirmed: true } : prev
    );
    setMultiInitPhase('NAME_AND_ROULETTE');
    setMultiSetupKey((k) => k + 1);
    setAppMode('MULTI_SETUP');
  };

  if (appMode === 'MULTI_SETUP') {
    return (
      <div className="min-h-screen w-full flex flex-col items-center justify-center p-3 sm:p-5">
        <main className="w-full max-w-[980px] bg-[#161b29] border-4 border-slate-700 rounded-[18px] shadow-[0_24px_60px_rgba(0,0,0,0.7)] overflow-hidden">
          <MultiSetupFlow
            key={multiSetupKey}
            initialPhase={multiInitPhase}
            initialP1={multiP1}
            initialP2={multiP2}
            onStartBattle={(p1, p2) => {
              setMultiP1(p1);
              setMultiP2(p2);
              setAppMode('MULTI_BATTLE');
            }}
            onExitToSingle={handleExitMultiToSingle}
          />
        </main>
      </div>
    );
  }

  if (appMode === 'MULTI_BATTLE' && multiP1 && multiP2) {
    return (
      <div className="min-h-screen w-full flex flex-col items-center justify-center p-3 sm:p-5">
        <MultiBattleView
          p1Setup={multiP1}
          p2Setup={multiP2}
          onRerollDraft={handleRerollMultiDraft}
          onBackToSingle={handleExitMultiToSingle}
          muted={muted}
          onToggleMute={toggleMute}
        />
      </div>
    );
  }

  const stageMeta = STAGES[snap.stage];
  const stageOrder: StageId[] = ['GREEN', 'RED', 'CYNTHIA', 'N', 'GIOVANNI', 'LYSANDRE'];

  const scrollHeaderTrack = (delta: number) => {
    headerTrackRef.current?.scrollBy({ left: delta, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen w-full flex flex-col items-center justify-center p-3 sm:p-5">
      <main className="w-full max-w-[840px] bg-[#161b29] border-4 border-slate-700 rounded-[18px] shadow-[0_24px_60px_rgba(0,0,0,0.7)] overflow-hidden">
        {/* Top Bar */}
        <header className="flex items-center justify-between gap-2.5 px-3 sm:px-4 py-2.5 bg-[#0f1422] border-b-2 border-[#2b334e] text-sm">
          <div className="flex items-center gap-2 min-w-0 shrink-0">
            <span className="font-bold text-blue-300 truncate whitespace-nowrap">
              {stageMeta.location}
            </span>
            <span className="text-slate-500" aria-hidden="true">
              ·
            </span>
            <span className="text-slate-200 font-semibold whitespace-nowrap">
              VS {stageMeta.trainerTitle} ({snap.pt.length} vs {snap.et.length})
            </span>
          </div>

          <div className="flex items-center gap-1 min-w-0 flex-1 justify-end">
            <button
              type="button"
              onClick={() => scrollHeaderTrack(-180)}
              aria-label="상단 메뉴 왼쪽으로 슬라이드"
              title="메뉴 왼쪽으로 슬라이드"
              className="flex items-center justify-center w-6 h-8 rounded-md bg-slate-900/80 hover:bg-slate-800 text-slate-300 border border-slate-700/80 cursor-pointer shrink-0 transition-colors"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>

            <div
              ref={headerTrackRef}
              onPointerDown={(e) => {
                const el = headerTrackRef.current;
                if (!el) return;
                headerDragRef.current = {
                  isDown: true,
                  startX: e.clientX,
                  startScrollLeft: el.scrollLeft,
                  moved: false,
                };
              }}
              onPointerMove={(e) => {
                const drag = headerDragRef.current;
                const el = headerTrackRef.current;
                if (!drag.isDown || !el) return;
                const dx = e.clientX - drag.startX;
                if (Math.abs(dx) > 6) {
                  drag.moved = true;
                }
                if (drag.moved) {
                  el.scrollLeft = drag.startScrollLeft - dx;
                }
              }}
              onPointerUp={() => {
                headerDragRef.current.isDown = false;
              }}
              onPointerCancel={() => {
                headerDragRef.current.isDown = false;
                headerDragRef.current.moved = false;
              }}
              onClickCapture={(e) => {
                if (headerDragRef.current.moved) {
                  e.preventDefault();
                  e.stopPropagation();
                  headerDragRef.current.moved = false;
                }
              }}
              onWheel={(e) => {
                const el = headerTrackRef.current;
                if (!el) return;
                if (el.scrollWidth > el.clientWidth && Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
                  el.scrollLeft += e.deltaY;
                  e.preventDefault();
                }
              }}
              className="flex items-center gap-2 overflow-x-auto no-scrollbar scroll-smooth select-none cursor-grab active:cursor-grabbing px-0.5 py-0.5 min-w-0"
              role="region"
              aria-label="슬라이드 상단 메뉴"
            >
              {snap.w && (
                <span
                  className={`px-2.5 py-0.5 rounded-full text-xs font-extrabold text-white whitespace-nowrap shrink-0 ${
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
                  }${isAirLockActive(snap.pt[snap.pi], snap.et[snap.ei]) ? ' opacity-55 line-through' : ''}`}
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
                <span className="px-2.5 py-0.5 rounded-full text-xs font-extrabold text-white whitespace-nowrap shrink-0 bg-[linear-gradient(90deg,#16a34a,#059669)]">
                  🌿 그래스필드 ({snap.terrain.t}턴)
                </span>
              )}

              <div
                className="flex items-center gap-1 bg-slate-900/90 border border-slate-700 rounded-lg p-0.5 shrink-0"
                role="group"
                aria-label="스테이지 선택"
              >
                {stageOrder.map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => {
                      battleSound.click();
                      launchStage(st, {
                        clearLog: false,
                        preserveTeam: true,
                      });
                    }}
                    className={`px-2 py-1 rounded-md text-xs font-bold whitespace-nowrap cursor-pointer transition-colors ${
                      snap.stage === st
                        ? 'bg-blue-600 text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {st === 'GREEN'
                      ? '그린'
                      : st === 'RED'
                        ? '레드'
                        : st === 'CYNTHIA'
                          ? '난천'
                          : st === 'N'
                            ? 'N'
                            : st === 'GIOVANNI'
                              ? '비주기'
                              : '플라드리'}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={handleEnterMultiMode}
                title="2명의 플레이어가 각자 캐릭터와 랜덤 파티를 뽑아 실전배틀을 펼칩니다"
                className="flex items-center gap-1.5 bg-gradient-to-r from-sky-600 to-rose-600 hover:brightness-110 text-white border border-sky-300/70 rounded-lg px-2.5 py-1.5 cursor-pointer text-xs font-black whitespace-nowrap shrink-0 shadow-[0_0_14px_rgba(56,189,248,0.28)] transition-all"
              >
                <Swords className="w-3.5 h-3.5" />
                멀티 실전배틀
              </button>

              <button
                type="button"
                onClick={toggleMute}
                title={muted ? '소리 켜기' : '음소거'}
                aria-label={muted ? '소리 켜기' : '음소거'}
                className="flex items-center justify-center w-8 h-8 rounded-lg bg-[#2c3552] hover:bg-[#384366] text-slate-200 border border-[#495682] cursor-pointer shrink-0"
              >
                {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>

              <button
                type="button"
                onClick={handleOpenSaveModal}
                disabled={
                  intro.show ||
                  revivePrompt !== null ||
                  fusionModal ||
                  plateModal ||
                  teamBuilderOpen ||
                  subLegendaryShop !== null ||
                  arceusEvent !== null ||
                  (snap.over && !(snap.stage === 'LYSANDRE' && snap.pt.some((m) => m.hp > 0)))
                }
                title="최대 3개의 슬롯에 현재 시점을 영구 저장합니다"
                className={`border rounded-lg px-2.5 py-1.5 cursor-pointer text-xs font-bold whitespace-nowrap shrink-0 disabled:opacity-40 disabled:cursor-not-allowed transition-colors ${
                  saveFeedback
                    ? 'bg-emerald-600 border-emerald-400 text-white'
                    : 'bg-[#1f3b3a] hover:bg-[#28504e] border-emerald-500/60 text-emerald-100'
                }`}
              >
                {saveFeedback ? `✓ 슬롯 ${saveFeedback} 저장됨!` : '💾 저장'}
              </button>

              {hasSavedGame && (
                <button
                  type="button"
                  onClick={handleLoadSavedFromUi}
                  title="저장된 3개의 슬롯 중 하나를 골라 즉시 이어합니다"
                  className="bg-[#1b3154] hover:bg-[#244170] text-sky-100 border border-sky-400/60 rounded-lg px-2.5 py-1.5 cursor-pointer text-xs font-bold whitespace-nowrap shrink-0"
                >
                  ▶ 이어하기
                </button>
              )}

              <button
                type="button"
                onClick={handleSkipGame}
                disabled={
                  snap.over ||
                  encounterDraft !== null ||
                  legendaryDraft !== null ||
                  revivePrompt !== null ||
                  fusionModal ||
                  plateModal ||
                  saveModal !== null ||
                  teamBuilderOpen ||
                  subLegendaryShop !== null ||
                  arceusEvent !== null
                }
                title="현재 배틀을 스킵하고 즉시 승리 처리합니다"
                className="bg-[#3a2414] hover:bg-[#52331b] text-amber-100 border border-amber-500/60 rounded-lg px-2.5 py-1.5 cursor-pointer text-xs font-bold whitespace-nowrap shrink-0 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                ⏭ 스킵
              </button>

              <button
                type="button"
                onClick={async () => {
                  battleSound.click();
                  const backup = await loadAllSaveSlotsBackup();
                  setSaveSlots(backup);
                  if (hasAnySavedSlot(backup)) {
                    setSaveModal({ mode: 'reset' });
                  } else {
                    handleFreshRestart();
                  }
                }}
                className="bg-[#2c3552] hover:bg-[#384366] text-white border border-[#495682] rounded-lg px-2.5 py-1.5 cursor-pointer text-xs font-bold whitespace-nowrap shrink-0"
              >
                처음부터
              </button>
            </div>

            <button
              type="button"
              onClick={() => scrollHeaderTrack(180)}
              aria-label="상단 메뉴 오른쪽으로 슬라이드"
              title="메뉴 오른쪽으로 슬라이드"
              className="flex items-center justify-center w-6 h-8 rounded-md bg-slate-900/80 hover:bg-slate-800 text-slate-300 border border-slate-700/80 cursor-pointer shrink-0 transition-colors"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </header>

        {/* Battle Arena */}
        <BattleArena
          stage={snap.stage}
          weather={snap.w}
          playerMon={snap.pt[snap.pi]}
          enemyMon={snap.et[snap.ei]}
          playerTeam={snap.pt}
          enemyTeam={snap.et}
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
          playerScreens={snap.pScr}
          enemyScreens={snap.eScr}
          playerStealthRock={snap.pSr}
          enemyStealthRock={snap.eSr}
          playerOverrideMon={playerOverrideMon}
          enemyOverrideMon={enemyOverrideMon}
          berserkEyeActive={berserkEyeActive}
          berserkEyePulseKey={berserkEyePulseKey}
        />

        {/* Controls & Battle Log */}
        <ControlPanel
          dialogue={dialogue}
          logs={logs}
          menuView={menuView}
          busy={snap.busy}
          over={snap.over}
          forcedSwitch={snap.fs}
          stage={snap.stage}
          playerMon={snap.pt[snap.pi]}
          playerTeam={snap.pt}
          playerIdx={snap.pi}
          bag={snap.bag}
          gimmickUsed={snap.gUsed}
          gimmickLabel={snap.gLbl}
          gimmickArmed={snap.gArm}
          arceusPlateClaimed={Boolean(snap.arceusPlateClaimed)}
          onSelectMenu={handleSelectMenu}
          onToggleGimmick={handleToggleGimmick}
          onUseMove={handleUseMove}
          onSwitchPokemon={handleSwitchPokemon}
          onUseBag={handleUseBag}
          onTryRun={handleTryRun}
          onRetryStage={(st) => {
            battleSound.click();
            launchStage(st, { preserveTeam: true });
          }}
          onRestartAll={handleFreshRestart}
          onPlayNewGamePlus={() => {
            battleSound.click();
            launchStage('GREEN', { clearLog: true, preserveTeam: true });
          }}
          hasSavedGame={hasSavedGame}
          onLoadSavedGame={handleLoadSavedFromUi}
        />
      </main>

      {saveModal && (
        <SaveResumeModal
          mode={saveModal.mode}
          saveSlots={saveSlots}
          onSaveToSlot={handleSaveToSlot}
          onLoadSlot={handleLoadSlot}
          onDeleteSlot={handleDeleteSlot}
          onStartFresh={
            saveModal.mode === 'boot' || saveModal.mode === 'reset'
              ? handleFreshRestart
              : undefined
          }
          onCancel={
            saveModal.mode === 'save' ||
            saveModal.mode === 'load' ||
            saveModal.mode === 'reset'
              ? () => {
                  battleSound.click();
                  setSaveModal(null);
                }
              : undefined
          }
        />
      )}

      {encounterDraft && (
        <LegendaryEncounterOverlay
          group={encounterDraft.group}
          isHighTier={
            encounterDraft.defeatedStage === 'CYNTHIA' ||
            encounterDraft.defeatedStage === 'N'
          }
          onComplete={handleEncounterComplete}
        />
      )}

      {legendaryDraft && !subLegendaryShop && (
        <LegendaryDraftModal
          group={legendaryDraft.group}
          playerTeam={snap.pt}
          defeatedTrainer={legendaryDraft.defeatedStage}
          wishingStars={snap.wishingStars ?? 0}
          legendaryLocked={Boolean(snap.arceusEventDone)}
          onReroll={handleRerollLegendaryDraft}
          onOpenSubLegendaryShop={() => handleOpenSubLegendaryShop(true)}
          onConfirmSwap={handleConfirmLegendarySwap}
          onSkip={handleSkipLegendarySwap}
        />
      )}

      {subLegendaryShop && (
        <SubLegendaryShopModal
          mons={subLegendaryShop.mons}
          playerTeam={snap.pt}
          wishingStars={snap.wishingStars ?? 0}
          arceusLocked={Boolean(snap.arceusEventDone)}
          fromDraft={subLegendaryShop.fromDraft}
          onConfirmRecruit={handleConfirmSubLegendaryShop}
          onClose={() => {
            battleSound.click();
            setSubLegendaryShop(null);
          }}
        />
      )}

      {revivePrompt && (
        <ReviveModal
          playerTeam={snap.pt}
          maxCount={revivePrompt.maxCount}
          onConfirm={handleConfirmRevive}
        />
      )}

      {fusionModal && (
        <FusionModal
          hasReshiram={snap.pt.some((m) => m.id === 643)}
          hasZekrom={snap.pt.some((m) => m.id === 644)}
          onSelect={handleConfirmFusion}
          onCancel={() => setFusionModal(false)}
        />
      )}

      {plateModal && (
        <ArceusPlateModal
          mon={snap.pt[snap.pi]}
          onSelect={handleConfirmPlate}
          onCancel={() => setPlateModal(false)}
        />
      )}

      {teamBuilderOpen && (
        <TeamBuilderModal
          onConfirmTeam={handleConfirmCustomTeam}
          onCancel={
            teamBuilderCancelable
              ? () => {
                  setTeamBuilderOpen(false);
                  setTeamBuilderCancelable(false);
                }
              : undefined
          }
        />
      )}

      {arceusEvent && (
        <ArceusCreationOverlay
          event={arceusEvent.data}
          onComplete={handleCompleteArceusEvent}
        />
      )}
    </div>
  );
}
