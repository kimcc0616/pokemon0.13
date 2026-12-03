import React from 'react';
import { STAGES } from '../data/pokemonData';
import type {
  EnemyScreens,
  Pokemon,
  ProtagonistMeta,
  StageId,
  WeatherState,
} from '../types/battle';
import { BattleHud } from './BattleHud';
import { MultiProtagonistSprite } from './MultiProtagonistSprite';
import { PokemonSprite } from './PokemonSprite';
import { TrainerSprite } from './TrainerSprite';

export interface IntroVisualState {
  show: boolean;
  open: boolean;
  flashGo: boolean;
  barPhase: 'idle' | 'in' | 'out';
}

export interface MultiArenaInfo {
  perspectiveSlot: 1 | 2;
  perspectiveName: string;
  perspectiveChar: ProtagonistMeta;
  opponentName: string;
  opponentChar: ProtagonistMeta;
  p1Name: string;
  p1Char: ProtagonistMeta;
  p2Name: string;
  p2Char: ProtagonistMeta;
}

interface BattleArenaProps {
  stage: StageId;
  weather: WeatherState | null;
  playerMon: Pokemon;
  enemyMon: Pokemon;
  playerTeam: Pokemon[];
  enemyTeam: Pokemon[];
  arenaRef: React.RefObject<HTMLDivElement | null>;
  snowCanvasRef: React.RefObject<HTMLCanvasElement | null>;
  fxCanvasRef: React.RefObject<HTMLCanvasElement | null>;
  fxOverlayRef: React.RefObject<HTMLDivElement | null>;
  playerWrapRef: React.RefObject<HTMLDivElement | null>;
  enemyWrapRef: React.RefObject<HTMLDivElement | null>;
  arenaQuake: boolean;
  hideEnemyHud: boolean;
  hidePlayerHud: boolean;
  playerAnimClass: string;
  enemyAnimClass: string;
  intro: IntroVisualState;
  playerScreens?: EnemyScreens;
  enemyScreens?: EnemyScreens;
  playerStealthRock?: boolean;
  enemyStealthRock?: boolean;
  playerOverrideMon?: Pokemon | null;
  enemyOverrideMon?: Pokemon | null;
  berserkEyeActive?: boolean;
  berserkEyePulseKey?: number;
  multiInfo?: MultiArenaInfo;
}

export const BattleArena: React.FC<BattleArenaProps> = ({
  stage,
  weather,
  playerMon,
  enemyMon,
  playerTeam,
  enemyTeam,
  arenaRef,
  snowCanvasRef,
  fxCanvasRef,
  fxOverlayRef,
  playerWrapRef,
  enemyWrapRef,
  arenaQuake,
  hideEnemyHud,
  hidePlayerHud,
  playerAnimClass,
  enemyAnimClass,
  intro,
  playerScreens,
  enemyScreens,
  playerStealthRock = false,
  enemyStealthRock = false,
  playerOverrideMon = null,
  enemyOverrideMon = null,
  berserkEyeActive = false,
  berserkEyePulseKey = 0,
  multiInfo,
}) => {
  const meta = STAGES[stage];
  const arenaClasses = [
    'arena',
    multiInfo ? 'kalos' : meta.arenaClass,
    arenaQuake ? 'quake' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const tagBorderClass = multiInfo
    ? multiInfo.perspectiveSlot === 1
      ? 'border-rose-400 text-rose-200'
      : 'border-sky-400 text-sky-200'
    : stage === 'CYNTHIA'
      ? 'border-yellow-400 text-yellow-200'
      : stage === 'GREEN'
        ? 'border-green-400 text-green-200'
        : stage === 'N'
          ? 'border-emerald-400 text-emerald-200'
          : stage === 'GIOVANNI'
            ? 'border-rose-500 text-rose-200'
            : stage === 'LYSANDRE'
              ? 'border-orange-500 text-amber-200'
              : 'border-red-500 text-white';

  return (
    <div ref={arenaRef} className={arenaClasses}>
      {/* VS Shutter Intro Overlay */}
      <div
        className={`intro-ov ${intro.show ? 'show' : ''} ${intro.open ? 'open' : ''}`}
      >
        <div className="sh-top" />
        <div className="sh-bot" />
        <div className={`in-flash ${intro.flashGo ? 'go' : ''}`} />
        <div
          className={`vs-bar ${multiInfo ? 'vs-cynthia' : meta.vsClass} ${
            intro.barPhase === 'in' ? 'in' : intro.barPhase === 'out' ? 'out' : ''
          }`}
        >
          {multiInfo ? (
            <>
              <div className="relative z-[1] flex items-center gap-2.5">
                <div className="w-[82px] h-[82px] sm:w-[96px] sm:h-[96px] flex items-center justify-center drop-shadow-[0_6px_12px_rgba(0,0,0,0.7)]">
                  <MultiProtagonistSprite
                    character={multiInfo.p1Char}
                    className="w-full h-full"
                  />
                </div>
                <div className="text-right">
                  <div className="text-[10px] font-black text-sky-300">PLAYER 1</div>
                  <div className="text-base sm:text-xl font-black text-white drop-shadow-[2px_2px_0_rgba(0,0,0,0.6)]">
                    {multiInfo.p1Name}
                  </div>
                  <div className="text-[11px] font-bold text-slate-200">
                    {multiInfo.p1Char.genLabel} {multiInfo.p1Char.name}
                  </div>
                </div>
              </div>

              <div className="relative z-[1] text-[30px] sm:text-[42px] font-black italic text-yellow-300 tracking-[-2px] drop-shadow-[3px_3px_0_#0f172a]">
                VS
              </div>

              <div className="relative z-[1] flex items-center gap-2.5">
                <div className="text-left">
                  <div className="text-[10px] font-black text-rose-300">PLAYER 2</div>
                  <div className="text-base sm:text-xl font-black text-white drop-shadow-[2px_2px_0_rgba(0,0,0,0.6)]">
                    {multiInfo.p2Name}
                  </div>
                  <div className="text-[11px] font-bold text-slate-200">
                    {multiInfo.p2Char.genLabel} {multiInfo.p2Char.name}
                  </div>
                </div>
                <div className="w-[82px] h-[82px] sm:w-[96px] sm:h-[96px] flex items-center justify-center drop-shadow-[0_6px_12px_rgba(0,0,0,0.7)]">
                  <MultiProtagonistSprite
                    character={multiInfo.p2Char}
                    className="w-full h-full"
                  />
                </div>
              </div>
            </>
          ) : (
            <>
              <div className="relative z-[1] w-[108px] h-[108px] flex items-center justify-center drop-shadow-[0_6px_12px_rgba(0,0,0,0.7)]">
                <TrainerSprite stage={stage} className="w-full h-full" />
              </div>
              <div className="relative z-[1] text-[32px] sm:text-[44px] font-black italic text-yellow-300 tracking-[-2px] drop-shadow-[3px_3px_0_#0f172a]">
                VS
              </div>
              <div className="relative z-[1] text-left">
                <div className="text-xs font-extrabold tracking-[1.5px] text-slate-200/90">
                  {meta.subLabel}
                </div>
                <div className="text-[20px] sm:text-[26px] font-black text-white drop-shadow-[2px_2px_0_rgba(0,0,0,0.6)] my-0.5">
                  {meta.trainerName}
                </div>
                <div className="text-[13px] font-bold text-yellow-200">{meta.quote}</div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Stage 1: Green (Viridian Gym) */}
      <div className="green-bg">
        <div className="g-pill p1" />
        <div className="g-pill p2" />
        <div className="g-wall" />
        <div className="g-emb" />
      </div>

      {/* Stage 2: Red (Mt. Silver) */}
      <div className="snow-bg">
        <div className="mb" />
        <div className="mm" />
        <div className="pine" />
      </div>

      {/* Stage 3: Cynthia (Kalos League) */}
      <div className="kalos-bg">
        <div className="k-spot s1" />
        <div className="k-spot s2" />
        <div className="k-arch" />
        <div className="k-crowd" />
        <div className="k-court" />
      </div>

      {/* Stage 4: N (N's Castle) */}
      <div className="n-bg">
        <div className="n-pillar p1" />
        <div className="n-pillar p2" />
        <div className="n-win w1" />
        <div className="n-win w2" />
        <div className="n-throne" />
        <div className="n-stairs" />
        <div className="n-crest" />
        <div className="n-floor" />
      </div>

      {/* Stage 5: Giovanni (Team Rocket HQ Top Floor Penthouse) */}
      <div className="rocket-bg">
        <div className="r-window">
          <svg
            className="w-full h-full opacity-70"
            viewBox="0 0 600 180"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <rect x="0" y="110" width="600" height="70" fill="#070510" />
            <rect x="28" y="65" width="44" height="115" fill="#18122b" />
            <rect x="85" y="42" width="54" height="138" fill="#1f1636" />
            <rect x="155" y="78" width="48" height="102" fill="#161028" />
            <rect x="230" y="55" width="60" height="125" fill="#19132e" />
            <rect x="330" y="48" width="56" height="132" fill="#1f1636" />
            <rect x="405" y="72" width="48" height="108" fill="#140f24" />
            <rect x="472" y="34" width="58" height="146" fill="#1c1530" />
            <rect x="542" y="68" width="42" height="112" fill="#151024" />
            {/* City night lights */}
            <rect x="38" y="80" width="6" height="6" fill="#fde047" opacity="0.6" />
            <rect x="52" y="96" width="6" height="6" fill="#38bdf8" opacity="0.5" />
            <rect x="96" y="58" width="8" height="6" fill="#f87171" opacity="0.6" />
            <rect x="116" y="76" width="8" height="6" fill="#fde047" opacity="0.65" />
            <rect x="246" y="70" width="8" height="6" fill="#fde047" opacity="0.55" />
            <rect x="344" y="64" width="8" height="6" fill="#38bdf8" opacity="0.6" />
            <rect x="364" y="88" width="8" height="6" fill="#f87171" opacity="0.55" />
            <rect x="488" y="52" width="8" height="6" fill="#fde047" opacity="0.7" />
            <rect x="506" y="74" width="8" height="6" fill="#f87171" opacity="0.55" />
          </svg>
        </div>
        <div className="r-pillar p1" />
        <div className="r-pillar p2" />
        <div className="r-rail" />
        <div className="r-crest" />
        <div className="r-floor" />
      </div>

      {/* Stage 6: Lysandre (Kalos Tower, Towering Dark City & Volumetric XYZ Giant Tree & Moving Roots) */}
      <div className="flare-bg">
        <div className="f-clouds" />
        {/* Towering Dark Lumiose Skyscrapers flanking Prism Tower */}
        <div className="f-city-wrap">
          <svg
            className="w-full h-full"
            viewBox="0 0 900 220"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            {/* Distant tall background skyline monoliths */}
            <rect x="6" y="42" width="54" height="178" fill="#120408" />
            <rect x="64" y="18" width="66" height="202" fill="#160509" />
            <rect x="136" y="56" width="58" height="164" fill="#130408" />
            <rect x="200" y="28" width="70" height="192" fill="#17050a" />
            <rect x="276" y="64" width="56" height="156" fill="#120408" />
            <rect x="568" y="60" width="56" height="160" fill="#120408" />
            <rect x="630" y="24" width="72" height="196" fill="#17050a" />
            <rect x="708" y="52" width="58" height="168" fill="#130408" />
            <rect x="772" y="16" width="66" height="204" fill="#160509" />
            <rect x="844" y="40" width="52" height="180" fill="#120408" />

            {/* Mid-ground towering skyscrapers & spires */}
            <rect x="26" y="68" width="60" height="152" fill="#1d060b" stroke="#450a0a" strokeWidth="1" />
            <polygon points="34,68 56,34 78,68" fill="#190509" />
            <rect x="104" y="34" width="72" height="186" fill="#21060d" stroke="#5c0b16" strokeWidth="1.2" />
            <line x1="140" y1="8" x2="140" y2="34" stroke="#7f1d1d" strokeWidth="2.5" />
            <rect x="184" y="82" width="64" height="138" fill="#1a050a" stroke="#450a0a" strokeWidth="1" />
            <rect x="256" y="46" width="78" height="174" fill="#23070e" stroke="#6b0f1a" strokeWidth="1.2" />
            <line x1="295" y1="18" x2="295" y2="46" stroke="#991b1b" strokeWidth="2.2" />

            <rect x="566" y="48" width="76" height="172" fill="#23070e" stroke="#6b0f1a" strokeWidth="1.2" />
            <line x1="604" y1="18" x2="604" y2="48" stroke="#991b1b" strokeWidth="2.2" />
            <rect x="652" y="76" width="66" height="144" fill="#1a050a" stroke="#450a0a" strokeWidth="1" />
            <rect x="726" y="30" width="74" height="190" fill="#21060d" stroke="#5c0b16" strokeWidth="1.2" />
            <line x1="763" y1="6" x2="763" y2="30" stroke="#7f1d1d" strokeWidth="2.5" />
            <rect x="810" y="62" width="68" height="158" fill="#1d060b" stroke="#450a0a" strokeWidth="1" />
            <polygon points="820,62 844,28 868,62" fill="#190509" />

            {/* Glowing crimson city windows */}
            <g fill="#dc2626" opacity="0.48">
              <rect x="40" y="88" width="7" height="10" />
              <rect x="58" y="106" width="7" height="10" />
              <rect x="118" y="54" width="9" height="12" />
              <rect x="148" y="76" width="9" height="12" />
              <rect x="118" y="108" width="9" height="12" />
              <rect x="200" y="100" width="8" height="11" />
              <rect x="272" y="68" width="10" height="13" />
              <rect x="304" y="92" width="10" height="13" />
              <rect x="582" y="70" width="10" height="13" />
              <rect x="612" y="96" width="10" height="13" />
              <rect x="670" y="96" width="8" height="11" />
              <rect x="742" y="52" width="9" height="12" />
              <rect x="772" y="84" width="9" height="12" />
              <rect x="742" y="114" width="9" height="12" />
              <rect x="828" y="86" width="8" height="10" />
            </g>
            <g fill="#f97316" opacity="0.34">
              <rect x="134" y="138" width="8" height="11" />
              <rect x="288" y="128" width="9" height="11" />
              <rect x="596" y="126" width="9" height="11" />
              <rect x="758" y="142" width="8" height="11" />
            </g>
          </svg>
        </div>

        {/* Kalos / Prism Tower centerpiece */}
        <div className="f-tower-wrap">
          <svg
            className="w-full h-full"
            viewBox="0 0 360 220"
            preserveAspectRatio="xMidYMax meet"
            aria-hidden="true"
          >
            {/* Kalos / Prism Tower silhouette */}
            <path
              d="M177,6 L183,6 L186,44 L196,96 L214,156 L244,218 L209,218 L195,184 L165,184 L151,218 L116,218 L146,156 L164,96 L174,44 Z"
              fill="#0c0205"
              stroke="#991b1b"
              strokeWidth="2.4"
            />
            {/* Tower observation deck & glowing dark-crimson core rings */}
            <rect x="160" y="92" width="40" height="9" rx="2" fill="#1b050a" stroke="#dc2626" strokeWidth="1.6" />
            <rect x="148" y="148" width="64" height="11" rx="2" fill="#1b050a" stroke="#dc2626" strokeWidth="1.6" />
            <line x1="180" y1="6" x2="180" y2="182" stroke="#b91c1c" strokeWidth="2.2" opacity="0.9" />
            <line x1="162" y1="152" x2="198" y2="96" stroke="#7f1d1d" strokeWidth="1.4" opacity="0.75" />
            <line x1="198" y1="152" x2="162" y2="96" stroke="#7f1d1d" strokeWidth="1.4" opacity="0.75" />
            <circle cx="180" cy="122" r="12" fill="#7f1d1d" opacity="0.58" />
            <circle cx="180" cy="122" r="5" fill="#ef4444" opacity="0.92" />
          </svg>
        </div>

        {/* Colossal XYZ Giant Tree (Megalith-style massive thick wrinkled trunks coiling around Prism Tower) */}
        <div className="f-megalith-tree">
          <svg
            className="w-full h-full"
            viewBox="0 0 900 220"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            {/* Left colossal horizontal-broad root arch wrapping skyline */}
            <path
              d="M-12,222 C35,168 105,112 225,84 C308,64 388,108 422,196 L354,222 C332,148 272,118 214,132 C145,148 92,188 64,222 Z"
              fill="#110307"
              stroke="#040102"
              strokeWidth="4"
            />
            <path
              d="M36,222 C75,172 135,134 222,110 C282,94 342,126 378,204"
              fill="none"
              stroke="#4a0915"
              strokeWidth="18"
              strokeLinecap="round"
              opacity="0.75"
            />
            <path
              d="M42,220 C84,174 142,138 224,114 C278,98 334,128 370,198"
              fill="none"
              stroke="#b91c1c"
              strokeWidth="4.2"
              strokeLinecap="round"
              opacity="0.78"
            />
            {/* XYZ anime transverse curved bark wrinkles across left arch */}
            <g fill="none" stroke="#060103" strokeLinecap="round" opacity="0.88">
              <path d="M58,196 Q90,178 112,208" strokeWidth="4.2" />
              <path d="M108,154 Q138,142 156,176" strokeWidth="4" />
              <path d="M158,120 Q186,112 198,146" strokeWidth="4" />
              <path d="M214,94 Q242,90 250,126" strokeWidth="4" />
              <path d="M268,88 Q298,96 292,132" strokeWidth="4" />
              <path d="M322,110 Q356,126 340,162" strokeWidth="4" />
              <path d="M358,150 Q392,166 376,198" strokeWidth="4" />
            </g>
            <g fill="none" stroke="#dc2626" strokeLinecap="round" opacity="0.48">
              <path d="M112,158 Q138,148 152,174" strokeWidth="1.6" />
              <path d="M216,99 Q240,95 247,123" strokeWidth="1.6" />
              <path d="M324,115 Q352,128 340,158" strokeWidth="1.6" />
            </g>

            {/* Right colossal Giant Tree arch sprawling behind right skyline & tower */}
            <path
              d="M912,222 C860,162 780,104 662,76 C575,56 498,104 468,198 L536,222 C558,148 614,114 676,128 C744,144 800,186 832,222 Z"
              fill="#110307"
              stroke="#040102"
              strokeWidth="4"
            />
            <path
              d="M862,222 C820,170 755,126 668,104 C606,88 548,124 510,204"
              fill="none"
              stroke="#4a0915"
              strokeWidth="18"
              strokeLinecap="round"
              opacity="0.75"
            />
            <path
              d="M854,220 C814,172 752,130 666,108 C608,94 554,126 518,198"
              fill="none"
              stroke="#b91c1c"
              strokeWidth="4.2"
              strokeLinecap="round"
              opacity="0.78"
            />
            <g fill="none" stroke="#060103" strokeLinecap="round" opacity="0.88">
              <path d="M842,194 Q808,176 786,208" strokeWidth="4.2" />
              <path d="M792,152 Q760,138 742,172" strokeWidth="4" />
              <path d="M738,116 Q708,106 696,142" strokeWidth="4" />
              <path d="M680,88 Q650,84 642,122" strokeWidth="4" />
              <path d="M622,82 Q592,90 598,128" strokeWidth="4" />
              <path d="M566,108 Q532,124 548,160" strokeWidth="4" />
              <path d="M528,148 Q496,164 512,196" strokeWidth="4" />
            </g>
            <g fill="none" stroke="#dc2626" strokeLinecap="round" opacity="0.48">
              <path d="M788,156 Q762,144 746,170" strokeWidth="1.6" />
              <path d="M676,94 Q650,90 644,120" strokeWidth="1.6" />
              <path d="M564,114 Q536,126 548,156" strokeWidth="1.6" />
            </g>

            {/* Twin wide gnarled Giant Tree horns rising high around Prism Tower */}
            <path
              d="M338,220 C324,154 342,92 372,44 C382,28 394,26 392,48 C382,92 384,154 402,220 Z"
              fill="#150409"
              stroke="#050102"
              strokeWidth="3.5"
            />
            <path
              d="M562,220 C576,154 558,92 528,44 C518,28 506,26 508,48 C518,92 516,154 498,220 Z"
              fill="#150409"
              stroke="#050102"
              strokeWidth="3.5"
            />
            <path d="M368,214 C356,156 364,104 382,58" fill="none" stroke="#dc2626" strokeWidth="3.2" opacity="0.68" />
            <path d="M532,214 C544,156 536,104 518,58" fill="none" stroke="#dc2626" strokeWidth="3.2" opacity="0.68" />
            <g fill="none" stroke="#050102" strokeWidth="3.5" strokeLinecap="round" opacity="0.88">
              <path d="M342,176 Q366,164 388,176" />
              <path d="M346,136 Q368,124 384,136" />
              <path d="M356,96 Q372,86 384,96" />
              <path d="M558,176 Q534,164 512,176" />
              <path d="M554,136 Q532,124 516,136" />
              <path d="M544,96 Q528,86 516,96" />
            </g>
          </svg>
        </div>

        <div className="f-floor" />

        {/* Broad, Thick, Wrinkled XYZ Giant Tree Roots across the dark scorched ground */}
        <div className="f-roots">
          <svg
            className="w-full h-full"
            viewBox="0 0 900 240"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            {/* Deep ambient drop shadows beneath colossal horizontal roots */}
            <g fill="#020001" opacity="0.9">
              <path d="M904,10 C772,30 618,22 458,82 C312,138 164,138 -18,226 L-18,256 C188,196 346,192 496,136 C652,78 784,88 908,74 Z" />
              <path d="M460,-2 C368,40 314,88 228,142 C148,192 66,204 -14,252 L68,256 C158,214 238,196 312,150 C392,102 456,56 544,8 Z" />
              <path d="M598,2 C562,64 606,120 554,186 C512,236 446,244 374,254 L486,256 C552,238 614,218 652,166 C694,108 660,54 684,2 Z" />
              <path d="M446,84 C526,122 632,128 746,184 C802,212 856,226 912,248 L912,202 C844,174 756,144 654,104 C570,72 512,56 462,64 Z" />
            </g>

            {/* Primary massive wide-tapered Giant Tree Root #1 (sweeping across arena diagonally) */}
            <path
              d="M906,6 C774,24 616,18 456,78 C310,132 162,132 -16,218 L-16,248 C186,186 344,182 492,128 C648,70 784,78 908,64 Z"
              fill="#190409"
              stroke="#050102"
              strokeWidth="4"
            />
            <path
              d="M896,24 C768,42 622,40 472,96 C328,150 182,152 4,228"
              fill="none"
              stroke="#4c0916"
              strokeWidth="22"
              strokeLinecap="round"
              opacity="0.82"
            />
            <path
              d="M896,24 C768,42 622,40 472,96 C328,150 182,152 4,228"
              fill="none"
              stroke="#b91c1c"
              strokeWidth="5.2"
              strokeLinecap="round"
              opacity="0.9"
            />
            <path
              d="M890,26 C766,44 622,42 474,98 C332,150 186,154 12,226"
              fill="none"
              stroke="#ef4444"
              strokeWidth="1.8"
              strokeLinecap="round"
              opacity="0.72"
            />
            {/* Curved XYZ anime bark wrinkles across Root #1 */}
            <g fill="none" stroke="#060103" strokeLinecap="round" opacity="0.9">
              <path d="M842,10 Q818,38 836,64" strokeWidth="4.8" />
              <path d="M770,16 Q744,44 764,70" strokeWidth="4.8" />
              <path d="M694,22 Q668,50 688,78" strokeWidth="4.8" />
              <path d="M618,30 Q594,60 618,88" strokeWidth="4.6" />
              <path d="M544,48 Q522,82 548,108" strokeWidth="4.6" />
              <path d="M472,74 Q454,110 482,134" strokeWidth="4.6" />
              <path d="M400,104 Q386,140 416,162" strokeWidth="4.6" />
              <path d="M326,128 Q312,164 344,186" strokeWidth="4.4" />
              <path d="M248,144 Q238,180 272,202" strokeWidth="4.4" />
              <path d="M168,162 Q160,198 196,218" strokeWidth="4.4" />
              <path d="M86,184 Q80,218 118,236" strokeWidth="4.4" />
            </g>
            <g fill="none" stroke="#dc2626" strokeLinecap="round" opacity="0.5">
              <path d="M766,22 Q746,44 762,64" strokeWidth="1.6" />
              <path d="M616,36 Q598,60 616,82" strokeWidth="1.6" />
              <path d="M470,80 Q456,108 478,128" strokeWidth="1.6" />
              <path d="M324,134 Q314,162 340,180" strokeWidth="1.6" />
              <path d="M166,168 Q162,196 190,212" strokeWidth="1.6" />
            </g>

            {/* Primary massive wide-tapered Giant Tree Root #2 (center-left broad root) */}
            <path
              d="M466,-4 C374,38 318,86 232,140 C152,190 66,204 -14,244 L56,252 C148,208 228,190 304,144 C384,96 448,52 536,4 Z"
              fill="#1b040a"
              stroke="#050102"
              strokeWidth="4"
            />
            <path
              d="M494,6 C410,48 344,96 266,144 C188,192 108,210 18,244"
              fill="none"
              stroke="#520a18"
              strokeWidth="18"
              strokeLinecap="round"
              opacity="0.82"
            />
            <path
              d="M494,6 C410,48 344,96 266,144 C188,192 108,210 18,244"
              fill="none"
              stroke="#b91c1c"
              strokeWidth="4.4"
              strokeLinecap="round"
              opacity="0.88"
            />
            <g fill="none" stroke="#060103" strokeLinecap="round" opacity="0.9">
              <path d="M432,16 Q442,46 472,56" strokeWidth="4.4" />
              <path d="M372,52 Q382,84 414,92" strokeWidth="4.4" />
              <path d="M312,92 Q324,122 356,130" strokeWidth="4.4" />
              <path d="M250,130 Q262,160 294,168" strokeWidth="4.4" />
              <path d="M184,168 Q196,196 230,204" strokeWidth="4.2" />
              <path d="M114,198 Q128,224 162,232" strokeWidth="4.2" />
            </g>

            {/* Primary massive wide-tapered Giant Tree Root #3 (center-right descending trunk) */}
            <path
              d="M602,-2 C568,60 610,118 558,182 C518,232 452,240 382,250 L478,252 C544,234 606,214 644,162 C686,104 654,50 676,-2 Z"
              fill="#190409"
              stroke="#050102"
              strokeWidth="4"
            />
            <path
              d="M638,4 C614,66 644,116 598,176 C562,222 498,234 428,246"
              fill="none"
              stroke="#4c0916"
              strokeWidth="19"
              strokeLinecap="round"
              opacity="0.82"
            />
            <path
              d="M638,4 C614,66 644,116 598,176 C562,222 498,234 428,246"
              fill="none"
              stroke="#dc2626"
              strokeWidth="4.5"
              strokeLinecap="round"
              opacity="0.88"
            />
            <g fill="none" stroke="#060103" strokeLinecap="round" opacity="0.9">
              <path d="M594,28 Q634,42 668,26" strokeWidth="4.4" />
              <path d="M592,76 Q634,90 668,72" strokeWidth="4.4" />
              <path d="M586,126 Q628,142 658,122" strokeWidth="4.4" />
              <path d="M554,178 Q594,196 622,180" strokeWidth="4.4" />
              <path d="M500,214 Q534,234 562,224" strokeWidth="4.2" />
            </g>

            {/* Primary massive wide-tapered Giant Tree Root #4 (right sprawling branch) */}
            <path
              d="M454,82 C530,118 634,126 746,182 C800,210 854,224 908,244 L908,200 C840,172 752,144 652,104 C570,72 512,56 466,64 Z"
              fill="#1b040a"
              stroke="#050102"
              strokeWidth="3.8"
            />
            <path
              d="M472,78 C544,104 646,124 756,174 C810,198 860,212 904,224"
              fill="none"
              stroke="#991b1b"
              strokeWidth="4.2"
              strokeLinecap="round"
              opacity="0.86"
            />
            <g fill="none" stroke="#060103" strokeLinecap="round" opacity="0.9">
              <path d="M532,68 Q526,98 504,114" strokeWidth="4" />
              <path d="M604,90 Q598,124 576,142" strokeWidth="4.2" />
              <path d="M682,118 Q674,154 650,174" strokeWidth="4.2" />
              <path d="M764,152 Q754,188 730,208" strokeWidth="4.2" />
              <path d="M840,182 Q828,216 806,232" strokeWidth="4.2" />
            </g>
          </svg>
        </div>

        {/* Animated Moving XYZ Giant Tree Roots writhing across the battlefield */}
        <div className="f-roots-moving" aria-hidden="true">
          {/* Moving Root 1: Left foreground wide writhing root */}
          <svg className="f-anim-root r1" viewBox="0 0 260 190" preserveAspectRatio="none">
            <path
              d="M-10,174 C44,142 78,94 128,60 C166,34 206,22 246,14 C216,44 186,74 164,108 C132,154 78,176 26,188 Z"
              fill="#190409"
              stroke="#050102"
              strokeWidth="4.5"
            />
            <path d="M8,176 C64,142 104,96 156,60 C186,38 214,28 238,20" fill="none" stroke="#5c0b16" strokeWidth="14" strokeLinecap="round" opacity="0.85" />
            <path d="M10,176 C66,142 106,96 156,60 C186,38 214,28 238,20" fill="none" stroke="#dc2626" strokeWidth="4" strokeLinecap="round" opacity="0.9" />
            <g fill="none" stroke="#060103" strokeWidth="4.2" strokeLinecap="round" opacity="0.92">
              <path d="M46,136 Q66,154 88,168" />
              <path d="M88,98 Q112,116 132,134" />
              <path d="M132,64 Q156,82 172,98" />
              <path d="M174,38 Q194,54 206,66" />
            </g>
            <g fill="none" stroke="#ef4444" strokeWidth="1.6" strokeLinecap="round" opacity="0.62">
              <path d="M50,138 Q68,152 84,164" />
              <path d="M92,102 Q112,116 128,130" />
              <path d="M136,68 Q154,82 168,94" />
            </g>
          </svg>

          {/* Moving Root 2: Center-left undulating wide root */}
          <svg className="f-anim-root r2" viewBox="0 0 220 180" preserveAspectRatio="none">
            <path
              d="M36,178 C52,130 92,98 112,56 C126,28 134,12 146,4 C156,34 156,68 148,104 C138,144 114,166 92,178 Z"
              fill="#1a040a"
              stroke="#050102"
              strokeWidth="4.2"
            />
            <path d="M64,174 C80,130 112,96 132,48 C138,32 142,20 144,10" fill="none" stroke="#520a18" strokeWidth="13" strokeLinecap="round" opacity="0.84" />
            <path d="M64,174 C80,130 112,96 132,48 C138,32 142,20 144,10" fill="none" stroke="#b91c1c" strokeWidth="3.8" strokeLinecap="round" opacity="0.9" />
            <g fill="none" stroke="#060103" strokeWidth="4" strokeLinecap="round" opacity="0.92">
              <path d="M50,144 Q82,134 110,148" />
              <path d="M74,108 Q108,98 136,112" />
              <path d="M100,72 Q128,64 150,76" />
              <path d="M120,38 Q138,32 152,40" />
            </g>
            <g fill="none" stroke="#ef4444" strokeWidth="1.5" strokeLinecap="round" opacity="0.58">
              <path d="M56,144 Q84,136 106,148" />
              <path d="M78,108 Q108,100 132,112" />
            </g>
          </svg>

          {/* Moving Root 3: Center-right coiling wide root */}
          <svg className="f-anim-root r3" viewBox="0 0 240 180" preserveAspectRatio="none">
            <path
              d="M148,178 C134,132 104,102 82,58 C68,30 62,14 52,4 C84,26 118,58 144,98 C170,138 194,160 212,178 Z"
              fill="#190409"
              stroke="#050102"
              strokeWidth="4.2"
            />
            <path d="M180,174 C156,132 126,96 86,48 C72,30 64,18 56,10" fill="none" stroke="#520a18" strokeWidth="14" strokeLinecap="round" opacity="0.84" />
            <path d="M180,174 C156,132 126,96 86,48 C72,30 64,18 56,10" fill="none" stroke="#dc2626" strokeWidth="4" strokeLinecap="round" opacity="0.88" />
            <g fill="none" stroke="#060103" strokeWidth="4" strokeLinecap="round" opacity="0.92">
              <path d="M138,144 Q166,132 192,146" />
              <path d="M112,108 Q138,94 162,108" />
              <path d="M88,74 Q112,60 134,74" />
              <path d="M68,40 Q88,30 104,40" />
            </g>
            <g fill="none" stroke="#ef4444" strokeWidth="1.5" strokeLinecap="round" opacity="0.58">
              <path d="M142,142 Q166,134 188,146" />
              <path d="M116,108 Q138,96 158,108" />
            </g>
          </svg>

          {/* Moving Root 4: Right edge sweeping wide root */}
          <svg className="f-anim-root r4" viewBox="0 0 270 190" preserveAspectRatio="none">
            <path
              d="M278,176 C224,142 186,92 134,56 C94,28 54,18 16,10 C46,42 78,74 102,110 C134,158 188,178 242,188 Z"
              fill="#190409"
              stroke="#050102"
              strokeWidth="4.5"
            />
            <path d="M258,176 C204,140 162,94 108,56 C78,36 48,24 22,16" fill="none" stroke="#5c0b16" strokeWidth="14" strokeLinecap="round" opacity="0.85" />
            <path d="M258,176 C204,140 162,94 108,56 C78,36 48,24 22,16" fill="none" stroke="#dc2626" strokeWidth="4" strokeLinecap="round" opacity="0.9" />
            <g fill="none" stroke="#060103" strokeWidth="4.2" strokeLinecap="round" opacity="0.92">
              <path d="M222,136 Q198,154 176,168" />
              <path d="M178,96 Q154,114 134,132" />
              <path d="M132,62 Q108,80 92,98" />
              <path d="M88,36 Q68,50 56,64" />
            </g>
            <g fill="none" stroke="#ef4444" strokeWidth="1.6" strokeLinecap="round" opacity="0.62">
              <path d="M218,138 Q198,152 180,164" />
              <path d="M174,100 Q154,114 138,128" />
              <path d="M128,66 Q110,80 96,94" />
            </g>
          </svg>
        </div>
      </div>

      {/* Berserk Zygarde Screen Dim / Brighten Pulse */}
      {berserkEyeActive && berserkEyePulseKey > 0 && (
        <div key={berserkEyePulseKey} className="berserk-screen-dim" />
      )}

      {/* Weather Sun Overlay */}
      <div
        className={`sun-overlay ${
          weather?.type === 'SUN' || weather?.type === 'SUN_EX' ? 'on' : ''
        }`}
      />

      {/* Ambient Particles & FX Canvas */}
      <canvas
        ref={snowCanvasRef}
        className="absolute inset-0 w-full h-full pointer-events-none z-[6]"
      />
      <div
        ref={fxOverlayRef}
        className="absolute inset-0 pointer-events-none z-[7] overflow-hidden"
      />
      <canvas
        ref={fxCanvasRef}
        className="absolute inset-0 w-full h-full pointer-events-none z-[8]"
      />

      {/* Trainer Tag */}
      <div
        className={`absolute right-4 top-3 bg-slate-900/85 px-3 py-1 rounded-full text-xs font-bold border z-[5] ${tagBorderClass}`}
      >
        {multiInfo
          ? `P${multiInfo.perspectiveSlot === 1 ? 2 : 1} ${multiInfo.opponentName} · ${multiInfo.opponentChar.name}`
          : meta.tag}
      </div>

      {/* Enemy HUD & Trainer */}
      <BattleHud
        mon={enemyMon}
        team={enemyTeam}
        isPlayer={false}
        hidden={hideEnemyHud}
        screens={enemyScreens}
        stealthRock={enemyStealthRock}
      />
      {multiInfo ? (
        <MultiProtagonistSprite
          character={multiInfo.opponentChar}
          className="absolute right-3 sm:right-10 top-[46px] w-[88px] h-[88px] sm:w-[108px] sm:h-[108px] z-[2]"
        />
      ) : (
        <TrainerSprite
          stage={stage}
          className="absolute right-3 sm:right-10 top-[46px] w-[88px] h-[88px] sm:w-[108px] sm:h-[108px] z-[2]"
        />
      )}

      {/* Enemy Platform & Pokemon */}
      <div className="plat-e" />
      <PokemonSprite
        mon={
          enemyOverrideMon ??
          (enemyMon.illusionTarget
            ? {
                ...enemyMon,
                id: enemyMon.illusionTarget.id,
                sd: enemyMon.illusionTarget.sd,
                em: enemyMon.illusionTarget.em,
                shiny: enemyMon.illusionTarget.shiny,
              }
            : enemyMon)
        }
        isBack={false}
        wrapRef={enemyWrapRef}
        className={enemyAnimClass}
        eyePulseActive={berserkEyeActive}
        eyePulseKey={berserkEyePulseKey}
      />

      {/* Player Platform & Pokemon */}
      <div className="plat-p" />
      <PokemonSprite
        mon={playerOverrideMon ?? playerMon}
        isBack={true}
        wrapRef={playerWrapRef}
        className={playerAnimClass}
      />

      {/* Player HUD */}
      <BattleHud
        mon={playerMon}
        team={playerTeam}
        isPlayer={true}
        hidden={hidePlayerHud}
        screens={playerScreens}
        stealthRock={playerStealthRock}
      />
    </div>
  );
};
