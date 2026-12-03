import React, { useEffect, useMemo, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { TC } from '../data/pokemonData';
import type { Pokemon } from '../types/battle';
import { battleSound } from '../utils/sound';

export interface ArceusCreationEventData {
  existingTrio: Pokemon[];
  addedThird: Pokemon;
  originTrio: Pokemon[];
  removedOthers: Pokemon[];
  arceus: Pokemon;
}

interface ArceusCreationOverlayProps {
  event: ArceusCreationEventData;
  onComplete: () => void;
}

const EventMonSprite: React.FC<{ mon: Pokemon; size?: number; className?: string }> = ({
  mon,
  size = 86,
  className = '',
}) => {
  const urls = useMemo(() => {
    const normalUrls = [
      `https://play.pokemonshowdown.com/sprites/gen5ani/${mon.sd}.gif`,
      `https://play.pokemonshowdown.com/sprites/gen5/${mon.sd}.png`,
      `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${mon.id}.png`,
    ];
    if (!mon.shiny) return normalUrls;
    return [
      `https://play.pokemonshowdown.com/sprites/gen5ani-shiny/${mon.sd}.gif`,
      `https://play.pokemonshowdown.com/sprites/gen5-shiny/${mon.sd}.png`,
      `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/shiny/${mon.id}.png`,
      ...normalUrls,
    ];
  }, [mon.id, mon.sd, mon.shiny]);

  const [step, setStep] = useState(0);
  useEffect(() => {
    setStep(0);
  }, [mon.id, mon.sd, mon.shiny]);

  if (step >= urls.length) {
    return (
      <div
        className={`flex items-center justify-center text-4xl ${className}`}
        style={{ width: size, height: size }}
      >
        {mon.em}
      </div>
    );
  }

  return (
    <img
      src={urls[step]}
      alt={mon.nm}
      referrerPolicy="no-referrer"
      onError={() => setStep((s) => s + 1)}
      style={{ width: size, height: size }}
      className={`object-contain [image-rendering:pixelated] drop-shadow-[0_0_16px_rgba(255,255,255,0.45)] ${className}`}
    />
  );
};

export const ArceusCreationOverlay: React.FC<ArceusCreationOverlayProps> = ({
  event,
  onComplete,
}) => {
  // Phase 0: 3rd Creation Trio arrives automatically
  // Phase 1: Other non-trio Pokemon vanish into light
  // Phase 2: Golden pillar & Arceus descends into the party
  // Phase 3: Ready to continue
  const [phase, setPhase] = useState<0 | 1 | 2 | 3>(0);

  useEffect(() => {
    battleSound.powerUp();

    const t1 = window.setTimeout(() => {
      setPhase(1);
      battleSound.uiMenu('GIMMICK', true);
    }, 1550);

    const t2 = window.setTimeout(() => {
      setPhase(2);
      battleSound.playGimmickSfx('MEGA', 493);
      battleSound.shinySparkle();
    }, 3200);

    const t3 = window.setTimeout(() => {
      setPhase(3);
      battleSound.powerUp();
    }, 4800);

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
    };
  }, []);

  const titleText =
    phase === 0
      ? `시공의 삼신이 공명한다! ${event.addedThird.nm} 자동 합류!`
      : phase === 1
        ? '나머지 포켓몬이 창세의 빛 속으로 사라진다...'
        : '창세의 빛과 함께 아르세우스가 파티에 강림했다!';

  const subText =
    phase === 0
      ? '디아루가 · 펄기아 · 기라티나의 기운이 하나가 되려 합니다.'
      : phase === 1
        ? '신화의 계약을 위해 삼신을 제외한 모든 포켓몬이 시공 너머로 물러납니다.'
        : `시공의 삼신이 오리진폼으로 각성하고, 창조신 아르세우스 (HP ${event.arceus.maxHp})가 합류했습니다!`;

  return (
    <div
      className="fixed inset-0 z-[65] flex items-center justify-center bg-[#03050c]/95 backdrop-blur-md p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="창조신 아르세우스 강림 연출"
    >
      {/* Background divine aura */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden flex items-center justify-center">
        <div
          className={`w-[560px] h-[560px] rounded-full blur-3xl transition-all duration-1000 ${
            phase >= 2
              ? 'bg-amber-300/25 scale-125'
              : phase === 1
                ? 'bg-cyan-400/20 scale-105'
                : 'bg-indigo-500/20 scale-95'
          }`}
        />
        <div
          className="leg-rays absolute w-[740px] h-[740px] opacity-40"
          style={{
            background:
              phase >= 2
                ? 'conic-gradient(from 0deg, transparent 0deg 18deg, rgba(250,204,21,0.5) 22deg 34deg, transparent 38deg 65deg, rgba(255,255,255,0.45) 70deg 84deg, transparent 88deg 180deg, rgba(250,204,21,0.45) 184deg 196deg, transparent 200deg 360deg)'
                : 'conic-gradient(from 0deg, transparent 0deg 22deg, rgba(56,189,248,0.42) 26deg 36deg, transparent 40deg 180deg, rgba(168,85,247,0.4) 186deg 198deg, transparent 202deg 360deg)',
          }}
        />
      </div>

      <div className="relative z-10 w-full max-w-[780px] rounded-2xl border-2 border-amber-300/70 bg-[#0d1324]/95 p-5 sm:p-6 text-center shadow-[0_0_80px_rgba(250,204,21,0.3)]">
        {/* Top Tag */}
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/20 border border-amber-300/60 text-amber-200 text-xs font-black tracking-wider">
          <Sparkles className="w-3.5 h-3.5" />
          창세의 공명 이벤트 · MYTHIC RESONANCE
        </div>

        <h2 className="text-xl sm:text-2xl font-black text-white mt-3 drop-shadow-[0_2px_10px_rgba(250,204,21,0.45)]">
          {titleText}
        </h2>
        <p className="text-xs sm:text-sm text-slate-300 mt-1">{subText}</p>

        {/* Creation Trio Row */}
        <div className="mt-5 grid grid-cols-3 gap-3 max-w-[560px] mx-auto">
          {phase >= 2
            ? event.originTrio.map((mon) => (
                <div
                  key={`origin-${mon.id}`}
                  className="rounded-xl border-2 border-amber-300 bg-[radial-gradient(circle_at_center,rgba(250,204,21,0.18),rgba(15,23,42,0.85))] p-2.5 flex flex-col items-center shadow-[0_0_26px_rgba(250,204,21,0.32)] transition-all duration-700"
                >
                  <span className="px-2 py-[1px] rounded-full bg-amber-400 text-slate-950 text-[9px] font-black mb-1">
                    ✨ 오리진폼 각성!
                  </span>
                  <EventMonSprite mon={mon} size={74} />
                  <span className="text-xs font-black text-amber-200 mt-1">
                    {mon.shiny ? '✨ ' : ''}
                    {mon.nm}
                  </span>
                </div>
              ))
            : (
              <>
                {event.existingTrio.map((mon) => (
                  <div
                    key={mon.id}
                    className="rounded-xl border-2 border-cyan-400/70 bg-cyan-950/35 p-2.5 flex flex-col items-center shadow-[0_0_20px_rgba(34,211,238,0.22)]"
                  >
                    <span className="text-[10px] font-black text-cyan-200 mb-1">보유 삼신</span>
                    <EventMonSprite mon={mon} size={74} />
                    <span className="text-xs font-black text-white mt-1">
                      {mon.shiny ? '✨ ' : ''}
                      {mon.nm}
                    </span>
                  </div>
                ))}

                <div
                  className={`rounded-xl border-2 p-2.5 flex flex-col items-center transition-all duration-700 ${
                    phase >= 0
                      ? 'border-fuchsia-400 bg-fuchsia-950/40 scale-100 opacity-100 shadow-[0_0_28px_rgba(232,121,249,0.45)]'
                      : 'scale-50 opacity-0'
                  }`}
                >
                  <span className="px-2 py-[1px] rounded-full bg-fuchsia-500 text-white text-[9px] font-black mb-1">
                    자동 추가!
                  </span>
                  <EventMonSprite mon={event.addedThird} size={74} />
                  <span className="text-xs font-black text-white mt-1">
                    {event.addedThird.shiny ? '✨ ' : ''}
                    {event.addedThird.nm}
                  </span>
                </div>
              </>
            )}
        </div>

        {/* Vanishing Non-Trio Pokemon Section */}
        {event.removedOthers.length > 0 && (
          <div className="mt-4 rounded-xl border border-slate-700/70 bg-slate-950/60 px-3 py-2.5">
            <div className="text-[11px] font-bold text-slate-400 mb-2">
              {phase >= 1
                ? '파티에서 사라진 포켓몬'
                : '공명 직전 파티 대기 중인 나머지 포켓몬'}
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              {event.removedOthers.map((mon, idx) => (
                <div
                  key={`${mon.id}-${idx}`}
                  className={`flex flex-col items-center px-2.5 py-1.5 rounded-lg border border-slate-700 bg-slate-900/80 transition-all duration-1000 ${
                    phase >= 1
                      ? 'opacity-15 scale-75 grayscale blur-[1px]'
                      : 'opacity-100 scale-100'
                  }`}
                >
                  <EventMonSprite mon={mon} size={42} />
                  <span className="text-[10px] font-bold text-slate-300 mt-0.5 line-through decoration-rose-400/70">
                    {mon.nm}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Arceus Descent Showcase */}
        <div
          className={`mt-5 rounded-2xl border-2 p-4 transition-all duration-700 ${
            phase >= 2
              ? 'border-amber-300 bg-[radial-gradient(circle_at_center,rgba(250,204,21,0.22),rgba(15,23,42,0.9))] opacity-100 translate-y-0 scale-100 shadow-[0_0_40px_rgba(250,204,21,0.45)]'
              : 'border-slate-800 bg-slate-900/40 opacity-35 translate-y-3 scale-95'
          }`}
        >
          {phase >= 2 ? (
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              <div className="relative flex items-center justify-center">
                <div className="leg-pulse w-28 h-28 rounded-full border-2 border-amber-300/80 bg-amber-400/10 flex items-center justify-center">
                  <EventMonSprite mon={event.arceus} size={96} />
                </div>
              </div>
              <div className="text-center sm:text-left">
                <div className="inline-block px-2.5 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[10px] font-black">
                  창조신 강림 · 파티 합류
                </div>
                <div className="text-xl font-black text-white mt-1">
                  {event.arceus.shiny ? '✨ ' : ''}
                  {event.arceus.nm}
                </div>
                <div className="flex items-center justify-center sm:justify-start gap-1.5 mt-1">
                  {event.arceus.tp.map((t) => (
                    <span
                      key={t}
                      className="px-2 py-0.5 rounded text-[10px] font-extrabold text-white"
                      style={{ backgroundColor: TC[t] }}
                    >
                      {t}
                    </span>
                  ))}
                  <span className="text-xs font-num font-black text-emerald-300 ml-1">
                    HP {event.arceus.maxHp} (+150 강화!)
                  </span>
                </div>
                <div className="flex flex-wrap justify-center sm:justify-start gap-1 mt-1.5">
                  {event.arceus.mv.map((mv) => (
                    <span
                      key={mv.name}
                      className="px-2 py-0.5 rounded bg-slate-900/90 border border-amber-400/40 text-[10px] font-bold text-amber-100"
                    >
                      {mv.name}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="py-5 text-sm font-black text-amber-200/70 animate-pulse">
              ✨ 창세의 빛이 모이고 있습니다...
            </div>
          )}
        </div>

        {/* Continue Button */}
        <div className="mt-5">
          <button
            type="button"
            disabled={phase < 3}
            onClick={() => {
              battleSound.uiMenu('CONFIRM');
              onComplete();
            }}
            className="w-full py-3 rounded-xl border-2 border-amber-300 bg-[linear-gradient(90deg,#d97706,#f59e0b)] hover:brightness-110 disabled:opacity-40 disabled:cursor-not-allowed text-slate-950 text-sm sm:text-base font-black cursor-pointer transition-all shadow-[0_0_20px_rgba(250,204,21,0.35)]"
          >
            {phase >= 3
              ? '✨ 오리진폼 삼신 · 아르세우스 파티로 계속하기!'
              : '창조신 강림 연출 진행 중...'}
          </button>
        </div>
      </div>
    </div>
  );
};
