import React, { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Sparkles, X } from 'lucide-react';
import {
  getEffectiveMoveType,
  getPokemonAbilityDef,
  resolvePokemonAbilityId,
} from '../data/abilities';
import { TC, TERA_THEME } from '../data/pokemonData';
import type { Move, Pokemon, StatKey } from '../types/battle';

interface PokemonDetailModalProps {
  team: Pokemon[];
  initialIndex: number;
  activeIdx: number;
  onClose: () => void;
}

const STAT_META: Array<{ key: StatKey; label: string; color: string }> = [
  { key: 'atk', label: '공격', color: '#f97316' },
  { key: 'def', label: '방어', color: '#eab308' },
  { key: 'spa', label: '특수공격', color: '#38bdf8' },
  { key: 'spd', label: '특수방어', color: '#34d399' },
  { key: 'spe', label: '스피드', color: '#ec4899' },
];

const STATUS_LABEL: Record<string, { text: string; cls: string }> = {
  PAR: { text: '마비', cls: 'bg-amber-500/25 text-amber-200 border-amber-400/60' },
  BRN: { text: '화상', cls: 'bg-orange-500/25 text-orange-200 border-orange-400/60' },
  FRZ: { text: '얼음', cls: 'bg-cyan-500/25 text-cyan-200 border-cyan-400/60' },
  SLP: { text: '잠듦', cls: 'bg-indigo-500/25 text-indigo-200 border-indigo-400/60' },
  PSN: { text: '독', cls: 'bg-purple-500/25 text-purple-200 border-purple-400/60' },
  TOX: { text: '맹독', cls: 'bg-fuchsia-500/25 text-fuchsia-200 border-fuchsia-400/60' },
};

function describeTrait(mon: Pokemon): { abilityTitle: string; abilityDesc: string; extras: string[] } {
  const ab = getPokemonAbilityDef(mon);
  const abId = resolvePokemonAbilityId(mon);
  const parts: string[] = [];
  if (mon.gk === 'PLATE') {
    parts.push(
      mon.plateType
        ? `멀티타입 (${mon.plateType} 플레이트 장착)`
        : '멀티타입 (플레이트 선택으로 타입·심판의뭉치 변환)'
    );
  } else if (mon.gk === 'TERA') {
    parts.push(`테라스탈 (${mon.tt || mon.tp[0]} 타입)`);
  } else if (mon.gk === 'MY') {
    parts.push('메가진화 (리자몽나이트Y)');
  } else if (mon.gk === 'MD') {
    parts.push('메가진화 (망나뇽나이트)');
  } else if (mon.gk === 'MS') {
    parts.push('메가진화 (나무킹나이트)');
  } else if (mon.gk === 'MLOP') {
    parts.push('메가진화 (이어롭나이트)');
  } else if (mon.gk === 'PKYOGRE') {
    parts.push('원시회귀 (쪽빛구슬 · 시작의바다)');
  } else if (mon.gk === 'PGROUDON') {
    parts.push('원시회귀 (주홍구슬 · 끝의대지)');
  } else if (mon.gk === 'MRAY') {
    parts.push('메가진화 (화룡점정 · 델타스트림)');
  } else if (mon.gk === 'BOND' || mon.battleBond) {
    parts.push('유대변화 (1킬 달성 시 지우개굴닌자 각성)');
  }
  if (mon.heroForm === 'ZACIAN') parts.push('1킬 달성 시 검왕 자시안 변신');
  if (mon.heroForm === 'ZAMAZENTA') parts.push('1킬 달성 시 방패왕 자마젠타 변신');
  if (mon.id === 380 || mon.id === 10062 || mon.id === 381 || mon.id === 10063) {
    parts.push('전용기 공명 (미스트볼·라스트퍼지 3회 시 메가진화)');
  }
  if (mon.id === 646 && !mon.kyuremForm) parts.push('유전자쐐기 합체 가능 (레시라무/제크로무)');
  if (mon.copiedAbility) parts.push('트레이스로 복사됨');
  if (abId === 'flash_fire' && mon.flashFireBoosted) parts.push('타오르는불꽃 활성화 (불꽃 1.5배)');
  if (abId === 'disguise' && mon.disguiseBroken) parts.push('탈 벗겨짐');
  if (mon.shadow) parts.push('다크 오라 (전 공격 1.25배)');
  return { abilityTitle: ab.name, abilityDesc: ab.desc, extras: parts };
}

function describeMoveEffects(m: Move): string[] {
  const tags: string[] = [];
  if (m.pr) tags.push(`우선도 +${m.pr}`);
  if (m.protect === 'PROTECT') tags.push('이번 턴 상대 공격 방어');
  if (m.protect === 'KINGS_SHIELD') tags.push('공격 방어 · 접촉 시 상대 공-2');
  if (m.protect === 'BANEFUL_BUNKER') tags.push('공격 방어 · 접촉 시 상대 독');
  if (m.fakeOut) tags.push('첫 턴 풀죽음 100%');
  if (m.suckerPunch) tags.push('상대 공격 시 선공');
  if (m.sound) tags.push('소리 기술');
  if (m.punch) tags.push('펀치 기술');
  if (m.ct) tags.push('직접 접촉');
  if (m.hc) tags.push('급소율↑');
  if (m.h2) tags.push('2회 연속 공격');
  if (m.h3) tags.push('3회 연속 공격');
  if (m.mh) tags.push(m.ash ? '3회 고정' : '2~4회 연속');
  if (m.dr) tags.push(`피해 ${Math.round(m.dr * 100)}% 흡수`);
  if (m.rc) tags.push(`반동 ${Math.round(m.rc * 100)}%`);
  if (m.hl) tags.push(`HP ${Math.round(m.hl * 100)}% 회복`);
  if (m.healStatus) tags.push('상태이상 회복');
  if (m.ou) tags.push('2~3턴 연속 난동');
  if (m.solar) tags.push('1턴 충전 (쾌청 시 즉시)');
  if (m.knockOff) tags.push('아이템 무력화 위력↑');
  if (m.freezeDry) tags.push('물 타입 2배 효과');
  if (m.hex) tags.push('상태이상 시 위력 2배');
  if (m.bodyPress) tags.push('방어 수치로 데미지 계산');
  if (m.useDef) tags.push('상대 방어 기준으로 계산');
  if (m.hitFly) tags.push('비행 타입에게도 명중');
  if (m.hpScale) tags.push('남은 HP 비례 위력');
  if (m.halveHp) tags.push('남은 HP 절반 감소');
  if (m.inf) {
    const map: Record<string, string> = {
      PAR: '마비',
      BRN: '화상',
      FRZ: '얼음',
      SLP: '잠듦',
      PSN: '독',
      TOX: '맹독',
    };
    tags.push(`상대 ${map[m.inf] ?? m.inf}`);
  }
  if (m.cf) tags.push('상대 혼란');
  if (m.seed) tags.push('씨뿌리기');
  if (m.taunt) tags.push('3턴 도발');
  if (m.curse) tags.push('공/방↑·스피드↓ (고스트 저주)');
  if (m.haze) tags.push('양측 랭크 초기화');
  if (m.sr) tags.push('스텔스록 설치');
  if (m.scr === 'LS') tags.push('5턴 특수피해 반감');
  if (m.scr === 'RF') tags.push('5턴 물리피해 반감');
  if (m.aurora) tags.push('5턴 물리/특수 피해 경감');
  if (m.roost) tags.push('HP 50% 회복');
  if (m.w === 'SUN') tags.push('쾌청 날씨');
  if (m.w === 'HAIL') tags.push('싸라기눈 날씨');
  const formatStatMap = (obj?: Partial<Record<StatKey, number>>) => {
    if (!obj) return '';
    const labels: Record<StatKey, string> = {
      atk: '공',
      def: '방',
      spa: '특공',
      spd: '특방',
      spe: '스피드',
    };
    return Object.entries(obj)
      .map(([k, v]) => `${labels[k as StatKey]}${(v ?? 0) > 0 ? `+${v}` : v}`)
      .join(' ');
  };
  if (m.up) tags.push(`자신 ${formatStatMap(m.up)}`);
  if (m.evaUp) tags.push(`자신 회피율 +${m.evaUp}`);
  if (m.selfUp) tags.push(`사용 후 자신 ${formatStatMap(m.selfUp)}`);
  if (m.sd) tags.push(`자신 ${formatStatMap(m.sd)}`);
  if (m.dn) tags.push(`상대 ${formatStatMap(m.dn)}`);
  if (m.ef) {
    const c = Math.round(m.ef.c * 100);
    if (m.ef.t === 'fl') tags.push(`${c}% 풀죽음`);
    else if (m.ef.t === 'cf') tags.push(`${c}% 혼란`);
    else if (m.ef.t === 'st') {
      const map: Record<string, string> = {
        PAR: '마비',
        BRN: '화상',
        FRZ: '얼음',
        PSN: '독',
        TOX: '맹독',
      };
      tags.push(`${c}% ${map[String(m.ef.s)] ?? m.ef.s}`);
    } else if (m.ef.t === 'dn') {
      const labels: Record<string, string> = {
        atk: '공',
        def: '방',
        spa: '특공',
        spd: '특방',
        spe: '스피드',
      };
      tags.push(`${c}% 상대 ${labels[String(m.ef.s)] ?? m.ef.s}${m.ef.v ?? -1}`);
    }
  }
  return tags;
}

export const PokemonDetailModal: React.FC<PokemonDetailModalProps> = ({
  team,
  initialIndex,
  activeIdx,
  onClose,
}) => {
  const [idx, setIdx] = useState(() =>
    Math.max(0, Math.min(team.length - 1, initialIndex))
  );
  const mon = team[idx] ?? team[0];

  const spriteUrls = useMemo(() => {
    if (!mon) return [];
    const normals = [
      `https://play.pokemonshowdown.com/sprites/gen5ani/${mon.sd}.gif`,
      `https://play.pokemonshowdown.com/sprites/gen5/${mon.sd}.png`,
      `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${mon.id}.png`,
    ];
    if (!mon.shiny) return normals;
    return [
      `https://play.pokemonshowdown.com/sprites/gen5ani-shiny/${mon.sd}.gif`,
      `https://play.pokemonshowdown.com/sprites/gen5-shiny/${mon.sd}.png`,
      `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/shiny/${mon.id}.png`,
      ...normals,
    ];
  }, [mon]);

  const [imgStep, setImgStep] = useState(0);
  useEffect(() => {
    setImgStep(0);
  }, [mon?.id, mon?.sd, mon?.shiny]);

  if (!mon) return null;

  const hpPct = Math.max(0, Math.min(100, Math.round((mon.hp / mon.maxHp) * 100)));
  const hpColor = hpPct > 50 ? '#3ddc84' : hpPct > 20 ? '#ffd166' : '#ff5964';
  const statTotal =
    mon.maxHp + mon.st.atk + mon.st.def + mon.st.spa + mon.st.spd + mon.st.spe;
  const maxStatScale = Math.max(
    420,
    mon.maxHp,
    mon.st.atk,
    mon.st.def,
    mon.st.spa,
    mon.st.spd,
    mon.st.spe
  );
  const statusInfo = mon.sts ? STATUS_LABEL[String(mon.sts)] : null;
  const teraTheme = mon.tt ? TERA_THEME[mon.tt] : null;

  return (
    <div
      className="fixed inset-0 z-[130] bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[680px] max-h-[92vh] bg-[#0f1628] border-[3px] border-sky-400/70 rounded-2xl shadow-[0_24px_64px_rgba(0,0,0,0.85)] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top bar + Party Quick Tabs */}
        <div className="px-4 py-3 bg-[#151e34] border-b border-slate-700/80 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="px-2 py-0.5 rounded bg-sky-500/20 border border-sky-400/50 text-sky-200 text-[11px] font-black shrink-0">
              포켓몬 상세정보
            </span>
            <span className="text-xs text-slate-400 font-bold truncate">
              {idx + 1} / {team.length}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setIdx((i) => (i - 1 + team.length) % team.length)}
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-200 cursor-pointer"
              aria-label="이전 포켓몬"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setIdx((i) => (i + 1) % team.length)}
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-200 cursor-pointer"
              aria-label="다음 포켓몬"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg bg-rose-600/25 hover:bg-rose-600/45 border border-rose-400/50 text-rose-200 cursor-pointer ml-1"
              aria-label="닫기"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Party switcher chips */}
        <div className="px-3 py-2 bg-[#0c1220] border-b border-slate-800 flex gap-1.5 overflow-x-auto no-scrollbar">
          {team.map((m, i) => (
            <button
              key={`${m.id}-${i}`}
              type="button"
              onClick={() => setIdx(i)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold border shrink-0 cursor-pointer transition-all ${
                i === idx
                  ? 'bg-sky-600/35 border-sky-300 text-white'
                  : 'bg-slate-800/80 border-slate-700 text-slate-300 hover:border-slate-500'
              } ${m.hp <= 0 ? 'opacity-50' : ''}`}
            >
              {m.nm}
              {i === activeIdx ? ' ★' : m.hp <= 0 ? ' (기절)' : ''}
            </button>
          ))}
        </div>

        {/* Scrollable Content */}
        <div className="p-4 overflow-y-auto space-y-4">
          {/* Header Card: Sprite + Identity + HP + Trait */}
          <div className="bg-[#141d33] border border-slate-700/80 rounded-xl p-3.5 flex flex-col sm:flex-row gap-3.5 items-center sm:items-stretch">
            <div className="w-[106px] h-[106px] rounded-xl bg-slate-950/80 border border-slate-700/80 flex items-center justify-center shrink-0 relative">
              {imgStep < spriteUrls.length ? (
                <img
                  src={spriteUrls[imgStep]}
                  alt={mon.nm}
                  referrerPolicy="no-referrer"
                  onError={() => setImgStep((s) => s + 1)}
                  className="w-[88px] h-[88px] object-contain [image-rendering:pixelated]"
                />
              ) : (
                <span className="text-4xl">{mon.em}</span>
              )}
              {mon.shiny && (
                <span className="absolute top-1 right-1 px-1.5 py-0.5 rounded bg-amber-500/25 border border-amber-300/60 text-amber-200 text-[10px] font-black flex items-center gap-0.5">
                  <Sparkles className="w-2.5 h-2.5" />
                  이로치
                </span>
              )}
            </div>

            <div className="flex-1 w-full min-w-0 flex flex-col justify-between gap-2">
              <div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <h3 className="text-lg font-black text-white truncate">{mon.nm}</h3>
                  {idx === activeIdx && (
                    <span className="px-2 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/60 text-emerald-200 text-[10px] font-black">
                      출전 중
                    </span>
                  )}
                  {mon.hp <= 0 && (
                    <span className="px-2 py-0.5 rounded bg-rose-500/20 border border-rose-400/60 text-rose-200 text-[10px] font-black">
                      기절
                    </span>
                  )}
                  {statusInfo && (
                    <span className={`px-2 py-0.5 rounded border text-[10px] font-black ${statusInfo.cls}`}>
                      {statusInfo.text}
                    </span>
                  )}
                </div>
                {mon.formLabel && (
                  <div className="text-[11px] font-bold text-amber-300 mt-0.5">
                    {mon.formLabel}
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                  {mon.tp.map((t) => (
                    <span
                      key={t}
                      className="px-2 py-0.5 rounded text-[11px] font-black text-white shadow-sm"
                      style={{ backgroundColor: TC[t] }}
                    >
                      {t}
                    </span>
                  ))}
                  {mon.tt !== 0 && teraTheme && (
                    <span
                      className="px-2 py-0.5 rounded text-[10px] font-black border"
                      style={{
                        borderColor: teraTheme.primary,
                        backgroundColor: teraTheme.darkBg,
                        color: '#f8fafc',
                      }}
                    >
                      💎 테라: {mon.tt}
                    </span>
                  )}
                </div>
              </div>

              {/* HP Bar */}
              <div>
                <div className="flex justify-between text-[11px] font-extrabold text-slate-300 mb-1">
                  <span>체력 (HP)</span>
                  <span className="font-num">
                    {mon.hp} / {mon.maxHp} ({hpPct}%)
                  </span>
                </div>
                <div className="h-2.5 rounded-full bg-slate-900 border border-slate-700 overflow-hidden">
                  <div
                    className="h-full transition-all duration-300"
                    style={{ width: `${hpPct}%`, backgroundColor: hpColor }}
                  />
                </div>
              </div>

              {/* Ability & Gimmick summary */}
              {(() => {
                const trait = describeTrait(mon);
                return (
                  <div className="text-[11px] bg-sky-950/45 border border-sky-500/35 rounded-lg px-2.5 py-1.5 space-y-0.5">
                    <div className="font-black text-sky-200">
                      특성: {trait.abilityTitle}
                      <span className="font-semibold text-slate-200/90 ml-1.5">
                        — {trait.abilityDesc}
                      </span>
                    </div>
                    {trait.extras.length > 0 && (
                      <div className="text-[10px] font-bold text-amber-200/90">
                        기믹/상태: {trait.extras.join(' · ')}
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>
          </div>

          {/* Stats Breakdown */}
          <div className="bg-[#141d33] border border-slate-700/80 rounded-xl p-3.5">
            <div className="flex items-center justify-between mb-2.5">
              <span className="text-xs font-black text-slate-200">능력치 (실수치)</span>
              <span className="font-num text-[11px] font-bold text-slate-400">
                실수치 합계 {statTotal}
              </span>
            </div>
            <div className="space-y-2">
              <div className="grid grid-cols-[64px_1fr_76px] items-center gap-2 text-xs">
                <span className="font-bold text-emerald-300">HP</span>
                <div className="h-2.5 rounded-full bg-slate-900 overflow-hidden">
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${Math.min(100, Math.round((mon.maxHp / maxStatScale) * 100))}%`,
                      backgroundColor: '#22c55e',
                    }}
                  />
                </div>
                <span className="font-num text-right font-extrabold text-white">
                  {mon.maxHp}
                </span>
              </div>

              {STAT_META.map((s) => {
                const val = mon.st[s.key];
                const stage = mon.stg[s.key] ?? 0;
                const pct = Math.min(100, Math.round((val / maxStatScale) * 100));
                return (
                  <div
                    key={s.key}
                    className="grid grid-cols-[64px_1fr_76px] items-center gap-2 text-xs"
                  >
                    <span className="font-bold text-slate-300">{s.label}</span>
                    <div className="h-2.5 rounded-full bg-slate-900 overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{ width: `${pct}%`, backgroundColor: s.color }}
                      />
                    </div>
                    <div className="font-num text-right font-extrabold text-white flex items-center justify-end gap-1">
                      <span>{val}</span>
                      {stage !== 0 && (
                        <span
                          className={`text-[10px] px-1 rounded ${
                            stage > 0
                              ? 'bg-sky-500/25 text-sky-300'
                              : 'bg-rose-500/25 text-rose-300'
                          }`}
                        >
                          {stage > 0 ? `+${stage}` : stage}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
              {(mon.eva ?? 0) > 0 && (
                <div className="flex items-center justify-end pt-1">
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-violet-500/20 border border-violet-400/40 text-violet-200">
                    회피율 +{mon.eva}랭크
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Moveset Breakdown */}
          <div className="bg-[#141d33] border border-slate-700/80 rounded-xl p-3.5">
            <div className="flex items-center justify-between mb-2.5">
              <span className="text-xs font-black text-slate-200">
                기술배치 ({mon.mv.length}개)
              </span>
              <span className="text-[11px] font-bold text-slate-400">
                타입 · 분류 · 위력 · 명중 · PP
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {mon.mv.map((m, i) => {
                const effTags = describeMoveEffects(m);
                const effType = getEffectiveMoveType(m, mon);
                return (
                  <div
                    key={`${m.name}-${i}`}
                    className="bg-[#0e1526] border border-slate-700/90 rounded-xl p-2.5 flex flex-col justify-between gap-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-black text-white truncate">
                        {m.name}
                      </span>
                      <span
                        className="px-2 py-0.5 rounded text-[10px] font-black text-white shrink-0"
                        style={{ backgroundColor: TC[effType] }}
                      >
                        {effType} · {m.cat}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-[11px] font-bold text-slate-300 font-num">
                      <span>위력 {m.power > 0 ? m.power : '-'}</span>
                      <span>명중 {m.acc >= 999 ? '필중' : `${m.acc}%`}</span>
                      <span>
                        PP {m.cp}/{m.pp}
                      </span>
                    </div>
                    {effTags.length > 0 && (
                      <div className="flex flex-wrap gap-1 pt-0.5">
                        {effTags.map((tag, tidx) => (
                          <span
                            key={tidx}
                            className="px-1.5 py-0.5 rounded bg-slate-800 border border-slate-700 text-[10px] font-bold text-slate-300"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
