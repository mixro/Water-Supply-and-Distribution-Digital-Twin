import { useAssetParam, useScrollToDetail, AssetBar, MapLink } from '../components/assetLinks.jsx';
import { useSim } from '../sim/SimulationContext.jsx';
import { pipelines, byId } from '../sim/network.js';
import { Card, PageIntro, Status } from '../components/ui.jsx';
import { TimeChart } from '../components/charts.jsx';
import Inspector from '../components/network/Inspector.jsx';
import AssetIcon from '../components/icons/AssetIcon.jsx';
import { ShieldAlert, Activity } from 'lucide-react';
import { f0, f1, f2 } from '../utils/format.js';

const MATERIAL_RISK = {
  'Asbestos cement': 1.0,
  'Cast iron': 0.85,
  Steel: 0.55,
  'Steel (cement-lined)': 0.35,
  'Ductile iron': 0.35,
  uPVC: 0.4,
  'HDPE PE100': 0.2,
};

/**
 * Indicative likelihood-of-failure (1–5) from age, material, operating velocity and leak history,
 * and consequence-of-failure (1–5) from the pipe's role and diameter.
 */
export function pipeRisk(sim, p) {
  const year = new Date(sim.time).getUTCFullYear();
  const age = year - p.year;
  const ps = sim.pipelines[p.id];
  const leaks = sim.leaks.filter((l) => l.target === p.id).length;
  const lof = 1 + Math.min(4, (age / 60) * 2 + (MATERIAL_RISK[p.material] ?? 0.5) * 1.5 + Math.max(0, (ps.velocity ?? 0) - 1.5) + leaks * 0.6);
  const roleC = { Transmission: 3, 'Rising main': 2.2, Distribution: 1.6, Suction: 1.8 }[p.role] ?? 2;
  const cof = Math.min(5, roleC + p.diameter / 1200);
  return { age, lof, cof, score: lof * cof };
}

function riskKind(score) {
  if (score >= 15) return ['crit', 'High'];
  if (score >= 9) return ['serious', 'Medium-high'];
  if (score >= 5) return ['warn', 'Medium'];
  return ['good', 'Low'];
}

function RiskMatrix({ rows, selected, onSelect }) {
  const cell = 46;
  const color = (l, c) => {
    const s = l * c;
    if (s >= 15) return 'rgba(220,60,61,0.28)';
    if (s >= 9) return 'rgba(241,138,89,0.22)';
    if (s >= 5) return 'rgba(251,179,21,0.16)';
    return 'rgba(10,172,35,0.14)';
  };
  return (
    <svg viewBox={`0 0 ${cell * 5 + 50} ${cell * 5 + 40}`} style={{ width: '100%', maxWidth: 340 }} role="img" aria-label="Risk matrix of pipelines">
      {[1, 2, 3, 4, 5].map((l) =>
        [1, 2, 3, 4, 5].map((c) => (
          <rect key={`${l}-${c}`} x={40 + (c - 1) * cell} y={(5 - l) * cell} width={cell - 2} height={cell - 2} rx="4" fill={color(l, c)} />
        )),
      )}
      {rows.map(({ p, r }) => {
        const x = 40 + (r.cof - 1) * cell + cell / 2 - 1;
        const y = (5 - r.lof) * cell + cell / 2 - 1;
        return (
          <g key={p.id} onClick={() => onSelect(p.id)} style={{ cursor: 'pointer' }}>
            <title>{`${p.name}: likelihood ${r.lof.toFixed(1)}, consequence ${r.cof.toFixed(1)}`}</title>
            <circle cx={x} cy={y} r={selected === p.id ? 8 : 6} fill={selected === p.id ? 'var(--water)' : 'var(--text)'} stroke="var(--panel)" strokeWidth="2" />
          </g>
        );
      })}
      <text x={40 + (cell * 5) / 2} y={cell * 5 + 30} textAnchor="middle" fill="var(--muted)" fontSize="11">Consequence of failure →</text>
      <text x="12" y={(cell * 5) / 2} textAnchor="middle" fill="var(--muted)" fontSize="11" transform={`rotate(-90 12 ${(cell * 5) / 2})`}>Likelihood →</text>
    </svg>
  );
}

export default function Pipelines() {
  const { sim } = useSim();
  const [selected, setSelected, raw] = useAssetParam(pipelines, 'PL-01');
  useScrollToDetail(raw);
  const rows = pipelines.map((p) => ({ p, r: pipeRisk(sim, p) })).sort((a, b) => b.r.score - a.r.score);
  const totalKm = pipelines.reduce((a, p) => a + p.length, 0);
  const sel = byId[selected];

  return (
    <>
      <PageIntro title="Pipeline network" icon="pipe">
        Asset register of the trunk and feeder mains ({f0(totalKm)} km modelled) with live hydraulics and an indicative
        risk ranking to prioritise renewal. Transmission mains are metered at both ends for flow-balance leak detection.
      </PageIntro>

      <Card flush>
        <div className="table-wrap">
          <table className="t">
            <thead>
              <tr>
                <th>ID</th><th>Name</th><th>Role</th><th className="num">DN</th><th className="num">km</th><th>Material</th><th className="num">Age</th>
                <th className="num">Flow m³/h</th><th className="num">Velocity m/s</th><th className="num">Loss m/km</th><th>Risk</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ p, r }) => {
                const ps = sim.pipelines[p.id];
                const [k, label] = riskKind(r.score);
                const leak = sim.leaks.some((l) => l.target === p.id && (l.status === 'detected' || l.status === 'repairing'));
                return (
                  <tr key={p.id} className={`clickable ${selected === p.id ? 'selected' : ''}`} onClick={() => setSelected(p.id)}>
                    <td className="mono">{p.id}</td>
                    <td><span className="cell-icon"><AssetIcon id={p.id} size={16} />{p.name}</span></td>
                    <td className="muted">{p.role}</td>
                    <td className="num">{p.diameter}</td>
                    <td className="num">{f1(p.length)}</td>
                    <td className="muted">{p.material}</td>
                    <td className="num">{r.age}</td>
                    <td className="num">{f0(ps.flow)}</td>
                    <td className="num" style={{ color: ps.velocity > 2 ? 'var(--warn)' : undefined }}>{f2(ps.velocity)}</td>
                    <td className="num">{f2(ps.headloss / p.length)}</td>
                    <td>{leak ? <Status kind="crit">Leak</Status> : <Status kind={k}>{label} {r.score.toFixed(0)}</Status>}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      <div id="asset-detail" className="grid g3">
        <Card icon={ShieldAlert} tone="warn" title="Risk matrix" sub="Likelihood × consequence (1–5 each). Click a dot.">
          <RiskMatrix rows={rows} selected={selected} onSelect={setSelected} />
        </Card>
        <Card icon="pipe" title="Selected main">
          <Inspector id={selected} links="map" />
        </Card>
        <Card icon={Activity} title="Flow" sub={`${sel.name}, m³/h`}>
          <TimeChart
            data={sim.history}
            unit="m³/h"
            height={240}
            series={
              sel.role === 'Distribution'
                ? [{ key: `${sel.to}:q`, name: 'Flow', color: 'var(--s1)', type: 'area' }]
                : sel.role === 'Suction'
                ? [{ key: 'PS-KM:q', name: 'Flow', color: 'var(--s1)', type: 'area' }]
                : [{ key: `${sel.from}:q`, name: 'Inlet flow', color: 'var(--s1)', type: 'area' }]
            }
          />
          {sel.role !== 'Distribution' && sel.role !== 'Suction' && (
            <>
              <div className="small" style={{ margin: '8px 0 4px' }}>Inlet − outlet meter imbalance (m³/h)</div>
              <TimeChart data={sim.history} unit="m³/h" height={120} legend={false} series={[{ key: `${sel.id}:imb`, name: 'Imbalance', color: 'var(--s5)', type: 'line' }]} />
            </>
          )}
        </Card>
      </div>
      <div className="disclaimer">
        Risk scores are indicative and computed by the twin from age, material, velocity and leak history; they are not a
        condition assessment.
      </div>
    </>
  );
}
