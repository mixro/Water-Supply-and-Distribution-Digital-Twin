import { ICON_SVG, iconForAsset } from './assetIcons.js';

/** Infrastructure icon. Pass `name` (plant, pump, reservoir, zone, pipe, borehole, leak, sensor, energy) or an asset `id`. */
export default function AssetIcon({ name, id, size = 18, spin = false, className = '', style }) {
  const key = name ?? iconForAsset(id ?? '');
  return (
    <span
      className={`asset-icon ${spin ? 'spinning' : ''} ${className}`}
      style={{ width: size, height: size, ...style }}
      dangerouslySetInnerHTML={{ __html: ICON_SVG[key] ?? ICON_SVG.sensor }}
    />
  );
}

/** Icon in a tinted rounded tile, used in headers and tables. */
export function IconTile({ name, id, tone = 'water', size = 34, spin }) {
  return (
    <span className={`icon-tile tone-${tone}`} style={{ width: size, height: size }}>
      <AssetIcon name={name} id={id} size={Math.round(size * 0.56)} spin={spin} />
    </span>
  );
}
