import { useState } from 'react';
import { getBattleSpriteUrl } from '../utils/sprites';
import { PokemonSprite } from './PokemonSprite';

interface BattlePokemonSpriteProps {
  speciesId: number;
  slug: string;
  name: string;
  isShiny?: boolean;
  /** Escala entera sobre el frame base de 80×80 (2 => 160×160 px nítidos). */
  scale?: 1 | 2;
  /** Activa el ciclo de 2 frames estilo combate HGSS/ChirlGold. */
  animate?: boolean;
  className?: string;
}

export function BattlePokemonSprite({
  speciesId,
  slug,
  name,
  isShiny = false,
  scale = 2,
  animate = true,
  className = '',
}: BattlePokemonSpriteProps) {
  const spriteKey = `${speciesId}:${isShiny ? 'shiny' : 'normal'}`;
  const [failedKey, setFailedKey] = useState<string | null>(null);
  const frameSize = 80 * scale;

  if (failedKey === spriteKey) {
    return (
      <PokemonSprite
        slug={slug}
        name={name}
        isShiny={isShiny}
        size={frameSize}
        className={className}
      />
    );
  }

  return (
    <div
      style={{ width: frameSize, height: frameSize }}
      className={`relative overflow-hidden select-none ${className}`}
    >
      <img
        src={getBattleSpriteUrl(speciesId, isShiny)}
        alt={name}
        width={frameSize * 2}
        height={frameSize}
        decoding="async"
        onError={() => setFailedKey(spriteKey)}
        style={{
          width: frameSize * 2,
          height: frameSize,
          maxWidth: 'none',
        }}
        className={`pixel-sprite block ${animate ? 'hgss-battle-sheet-animate' : ''}`}
      />
    </div>
  );
}
