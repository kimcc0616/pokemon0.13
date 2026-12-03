import React, { useEffect, useMemo, useState } from 'react';
import { TERA_THEME } from '../data/pokemonData';
import type { Pokemon, PokemonType } from '../types/battle';

interface PokemonSpriteProps {
  mon: Pokemon;
  isBack: boolean;
  wrapRef: React.RefObject<HTMLDivElement | null>;
  className?: string;
  eyePulseActive?: boolean;
  eyePulseKey?: number;
}

interface SpriteSource {
  url: string;
  classes: string[];
}

const renderTeraEmblem = (type: PokemonType | 0) => {
  switch (type) {
    case '전기':
      return <polygon points="44,12 31,31 41,31 35,48 50,27 40,27" fill="#fff" />;
    case '불꽃':
      return (
        <path
          d="M40 12 C48 21, 52 30, 46 39 C43 43, 37 43, 34 39 C29 32, 33 23, 38 19 C38 24, 41 25, 42 22 C43 18, 41 14, 40 12 Z"
          fill="#fff"
        />
      );
    case '물':
      return (
        <path
          d="M40 13 C47 24, 51 31, 47 38 C45 42, 35 42, 33 38 C29 31, 33 24, 40 13 Z"
          fill="#fff"
        />
      );
    case '얼음':
      return (
        <g stroke="#fff" strokeWidth="3" strokeLinecap="round">
          <line x1="40" y1="14" x2="40" y2="42" />
          <line x1="28" y1="21" x2="52" y2="35" />
          <line x1="52" y1="21" x2="28" y2="35" />
        </g>
      );
    case '풀':
      return (
        <g>
          <path
            d="M40 13 C50 18, 52 32, 40 41 C28 32, 30 18, 40 13 Z"
            fill="#fff"
          />
          <line x1="40" y1="18" x2="40" y2="39" stroke="rgba(22,163,74,0.75)" strokeWidth="2.2" />
        </g>
      );
    case '강철':
      return (
        <polygon
          points="40,14 51,21 51,34 40,41 29,34 29,21"
          fill="none"
          stroke="#fff"
          strokeWidth="3.2"
        />
      );
    case '고스트':
      return (
        <g>
          <path d="M26 28 Q40 16 54 28 Q40 40 26 28 Z" fill="#fff" />
          <circle cx="40" cy="28" r="4" fill="rgba(91,33,182,0.85)" />
        </g>
      );
    case '악':
      return (
        <path
          d="M44 15 A12 12 0 1 0 44 40 A9.5 9.5 0 1 1 44 15 Z"
          fill="#fff"
        />
      );
    case '페어리':
      return (
        <polygon
          points="40,13 43.5,24.5 55,28 43.5,31.5 40,43 36.5,31.5 25,28 36.5,24.5"
          fill="#fff"
        />
      );
    case '비행':
      return (
        <g fill="none" stroke="#fff" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
          <polyline points="26,28 40,17 54,28" />
          <polyline points="30,36 40,28 50,36" />
        </g>
      );
    case '땅':
      return <polygon points="25,38 35,20 42,31 47,23 55,38" fill="#fff" />;
    default:
      return <polygon points="40,14 52,28 40,42 28,28" fill="#fff" />;
  }
};

export const PokemonSprite: React.FC<PokemonSpriteProps> = ({
  mon,
  isBack,
  wrapRef,
  className = '',
  eyePulseActive = false,
  eyePulseKey = 0,
}) => {
  const sources = useMemo<SpriteSource[]>(() => {
    const bk = isBack;

    const gen5Ani: SpriteSource = {
      url: bk
        ? `https://play.pokemonshowdown.com/sprites/gen5ani-back/${mon.sd}.gif`
        : `https://play.pokemonshowdown.com/sprites/gen5ani/${mon.sd}.gif`,
      classes: [],
    };
    const gen5Static: SpriteSource = {
      url: bk
        ? `https://play.pokemonshowdown.com/sprites/gen5-back/${mon.sd}.png`
        : `https://play.pokemonshowdown.com/sprites/gen5/${mon.sd}.png`,
      classes: [mon.dm],
    };
    const gen5AniFrontFlip: SpriteSource = {
      url: `https://play.pokemonshowdown.com/sprites/gen5ani/${mon.sd}.gif`,
      classes: bk ? ['flip'] : [],
    };
    const gen5Front: SpriteSource = {
      url: `https://play.pokemonshowdown.com/sprites/gen5/${mon.sd}.png`,
      classes: bk ? ['flip', mon.dm] : [mon.dm],
    };
    const pokeApi: SpriteSource = {
      url: bk
        ? `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/back/${mon.id}.png`
        : `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${mon.id}.png`,
      classes: [mon.dm],
    };
    const pokeApiFront: SpriteSource = {
      url: `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${mon.id}.png`,
      classes: bk ? ['flip', mon.dm] : [mon.dm],
    };

    const normalSources = [gen5Ani, gen5Static, gen5AniFrontFlip, gen5Front, pokeApi, pokeApiFront];
    if (!mon.shiny) return normalSources;

    const shinySources: SpriteSource[] = [
      {
        url: bk
          ? `https://play.pokemonshowdown.com/sprites/gen5ani-back-shiny/${mon.sd}.gif`
          : `https://play.pokemonshowdown.com/sprites/gen5ani-shiny/${mon.sd}.gif`,
        classes: [],
      },
      {
        url: bk
          ? `https://play.pokemonshowdown.com/sprites/gen5-back-shiny/${mon.sd}.png`
          : `https://play.pokemonshowdown.com/sprites/gen5-shiny/${mon.sd}.png`,
        classes: [mon.dm],
      },
      {
        url: `https://play.pokemonshowdown.com/sprites/gen5ani-shiny/${mon.sd}.gif`,
        classes: bk ? ['flip'] : [],
      },
      {
        url: `https://play.pokemonshowdown.com/sprites/gen5-shiny/${mon.sd}.png`,
        classes: bk ? ['flip', mon.dm] : [mon.dm],
      },
      {
        url: bk
          ? `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/back/shiny/${mon.id}.png`
          : `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/shiny/${mon.id}.png`,
        classes: [mon.dm],
      },
      {
        url: `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/shiny/${mon.id}.png`,
        classes: bk ? ['flip', mon.dm] : [mon.dm],
      },
    ];

    return [...shinySources, ...normalSources];
  }, [mon.id, mon.sd, mon.dm, mon.shiny, isBack]);

  const [step, setStep] = useState(0);

  useEffect(() => {
    setStep(0);
  }, [mon.id, mon.sd, mon.shiny, isBack]);

  const handleError = () => {
    setStep((prev) => prev + 1);
  };

  const current = sources[step];
  const teraType = mon.tt || mon.tp[0] || '노말';
  const teraTheme = TERA_THEME[teraType];

  const wrapClasses = [
    'sw',
    isBack ? 'sw-p' : 'sw-e',
    mon.tera ? 'tera' : '',
    mon.shadow ? 'shadow-mon' : '',
    mon.berserkZygarde ? 'berserk-zygarde' : '',
    mon.sts === 'FRZ' ? 'frz' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  const isBerserkPerfect =
    mon.berserkPerfect || mon.id === 10120 || mon.sd === 'zygarde-complete';
  const leftEyeUx = isBerserkPerfect ? 0.401 : 0.397;
  const leftEyeUy = isBerserkPerfect ? 0.161 : 0.342;

  return (
    <div
      ref={wrapRef}
      className={wrapClasses}
      style={
        mon.tera
          ? ({
              '--s': mon.sc,
              '--tera-c1': teraTheme.primary,
              '--tera-c2': teraTheme.secondary,
            } as React.CSSProperties)
          : ({
              '--s': mon.sc,
            } as React.CSSProperties)
      }
    >
      {mon.berserkZygarde && (
        <svg
          width="0"
          height="0"
          className="absolute w-0 h-0 overflow-hidden pointer-events-none"
          aria-hidden="true"
        >
          <defs>
            <filter id="berserk-crimson-matrix" colorInterpolationFilters="sRGB">
              <feColorMatrix
                type="matrix"
                values="
                  0.80  0.82 -0.68 0 -0.06
                  0.00 -0.18  0.88 0 -0.02
                  0.00 -0.18  0.84 0 -0.02
                  0     0     0    1  0
                "
              />
            </filter>
          </defs>
        </svg>
      )}
      <div className="absolute bottom-[2px] left-1/2 -translate-x-1/2 w-[82px] h-[16px] bg-slate-900/35 rounded-full z-0" />
      {mon.shadow && (
        <>
          <div className="shadow-wisp" />
          <div className="shadow-wisp" style={{ animationDelay: '0.65s' }} />
        </>
      )}
      {mon.berserkZygarde && eyePulseActive && eyePulseKey > 0 && (
        <svg
          key={`aura-${eyePulseKey}`}
          className="berserk-surge-aura"
          viewBox="0 0 180 180"
          aria-hidden="true"
        >
          <defs>
            <radialGradient id="berserkOuterAura" cx="50%" cy="50%" r="50%">
              <stop offset="36%" stopColor="#7f1d1d" stopOpacity="0" />
              <stop offset="62%" stopColor="#991b1b" stopOpacity="0.6" />
              <stop offset="82%" stopColor="#dc2626" stopOpacity="0.72" />
              <stop offset="100%" stopColor="#09090b" stopOpacity="0" />
            </radialGradient>
          </defs>
          <circle cx="90" cy="90" r="84" fill="url(#berserkOuterAura)" />
          <circle
            cx="90"
            cy="90"
            r="74"
            fill="none"
            stroke="#450a0a"
            strokeWidth="6"
            opacity="0.78"
          />
          <circle
            cx="90"
            cy="90"
            r="64"
            fill="none"
            stroke="#991b1b"
            strokeWidth="4.2"
            opacity="0.92"
          />
          <circle
            cx="90"
            cy="90"
            r="52"
            fill="none"
            stroke="#dc2626"
            strokeWidth="2.8"
            opacity="0.88"
          />
        </svg>
      )}
      {mon.berserkZygarde && !isBack && eyePulseActive && eyePulseKey > 0 && (
        <svg
          key={`eye-${eyePulseKey}`}
          className="berserk-eye-pitch"
          viewBox="0 0 120 120"
          style={{
            left: `calc(50% + ${(leftEyeUx - 0.5) * 100}% * var(--s, 1))`,
            top: `calc(100% - ${(1 - leftEyeUy) * 100}% * var(--s, 1))`,
          }}
          aria-hidden="true"
        >
          <defs>
            <radialGradient id="berserkEyeGlow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#fecaca" stopOpacity="1" />
              <stop offset="22%" stopColor="#dc2626" stopOpacity="0.96" />
              <stop offset="52%" stopColor="#7f1d1d" stopOpacity="0.72" />
              <stop offset="100%" stopColor="#09090b" stopOpacity="0" />
            </radialGradient>
          </defs>
          <circle cx="60" cy="60" r="52" fill="url(#berserkEyeGlow)" />
          <circle
            cx="60"
            cy="60"
            r="26"
            fill="none"
            stroke="#991b1b"
            strokeWidth="3.2"
            opacity="0.9"
          />
          <polygon
            points="60,4 64,54 116,60 64,66 60,116 56,66 4,60 56,54"
            fill="#991b1b"
            opacity="0.95"
          />
          <polygon
            points="60,16 62.5,56 104,60 62.5,64 60,104 57.5,64 16,60 57.5,56"
            fill="#ef4444"
          />
          <circle cx="60" cy="60" r="6" fill="#fef2f2" />
        </svg>
      )}
      <svg className="crown" viewBox="0 0 80 60" aria-hidden="true">
        <polygon
          points="40,2 53,24 76,20 60,44 20,44 4,20 27,24"
          fill={teraTheme.secondary}
          fillOpacity="0.9"
          stroke={teraTheme.primary}
          strokeWidth="2.5"
        />
        <polygon
          points="40,7 50,25 68,22 55,41 25,41 12,22 30,25"
          fill={teraTheme.primary}
          fillOpacity="0.32"
        />
        {renderTeraEmblem(teraType)}
      </svg>
      {current ? (
        <img
          src={current.url}
          alt={mon.nm}
          referrerPolicy="no-referrer"
          onError={handleError}
          className={current.classes.join(' ')}
          style={{ '--s': mon.sc } as React.CSSProperties}
        />
      ) : (
        <div
          className={`text-[64px] leading-none z-[1] ${mon.dm}`}
          role="img"
          aria-label={mon.nm}
        >
          {mon.em}
        </div>
      )}
    </div>
  );
};
