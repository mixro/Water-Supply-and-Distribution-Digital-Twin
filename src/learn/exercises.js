// Guided exercises for the Simulation Center.
//   predict:   the student commits to answers, runs a fixed scenario, then compares.
//              `answer(r)` works out the right option from the result, so it can never disagree with the simulation.
//   challenge: the student tunes a scenario until every goal is met.
// All runs share one start time and seed, so a whole class sees the same numbers.
import { PRESETS, defaultParams } from '../sim/scenarios.js';
import { HOUR } from '../sim/time.js';
import { f0, f1, f2, f3, compact, tzs } from '../utils/format.js';

/** Monday 14 December 2026, 06:00 East Africa Time: just before the morning peak. */
export const EXERCISE_START = Date.UTC(2026, 11, 14, 3);

const item = (id, params = {}) => ({ id, params: { ...defaultParams(PRESETS.find((p) => p.id === id)), ...params } });
const change = (r, key) => (r.scenario[key] - r.baseline[key]) / r.baseline[key];
const signed = (x) => `${x >= 0 ? '+' : '−'}${f1(Math.abs(x) * 100)} %`;
/** Hours until customers first go short, or null if they never do. */
const shortAfter = (r) => {
  const first = r.merged.find((m) => m.sUnserved > 50);
  return first ? (first.t - EXERCISE_START) / HOUR : null;
};
const shortText = (r) => (shortAfter(r) == null ? 'Nobody went short' : `Customers went short after ${f1(shortAfter(r))} hours`);
const bucket = (h) => (h == null ? 3 : h < 1 ? 0 : h < 8 ? 1 : 2);
const WHEN = ['Within the first hour', 'Between 1 and 8 hours', 'After more than 8 hours', 'Never, in these 48 hours'];
const direction = (x, tol) => (x > tol ? 0 : x < -tol ? 1 : 2);
const RISE_FALL = ['It rises', 'It falls', 'It hardly changes'];

const served = { label: 'Every customer is served', test: (r) => r.scenario.unserved < 1, show: (r) => `${f0(r.scenario.unserved)} m³ unserved` };
const pressureOk = { label: 'Pressure never drops below 10 m', test: (r) => r.scenario.minPressure >= 10, show: (r) => `lowest ${f2(r.scenario.minPressure)} m` };

export const EXERCISES = [
  {
    id: 'pump-trip', type: 'predict', lesson: 'storage', level: 'Beginner', icon: 'pump', title: 'A pumping station fails',
    brief: 'At 06:00 the Ruvu Juu high-lift station trips and stays off for 12 hours. It feeds Kimara Reservoir, which holds up to 40,000 m³ and is a little over half full. The morning peak is about to begin.',
    stack: [item('pump-failure', { station: 'PS-RJ', hours: 12 })], hours: 48,
    questions: [
      { q: 'When will customers first go short of water?', o: WHEN, answer: (r) => bucket(shortAfter(r)), got: shortText, why: 'Storage covers the gap at first. Once Kimara Reservoir runs down, the districts it feeds lose supply, long before the station is repaired.' },
      { q: 'What happens to the total energy used over the 48 hours?', o: RISE_FALL, answer: (r) => direction(change(r, 'energy'), 0.01), got: (r) => `Energy used changed by ${signed(change(r, 'energy'))}`, why: 'Less water was pumped, so less electricity was used. That is not a saving: customers went without.' },
    ],
    discuss: 'What could the operators do in the first four hours to protect customers?',
  },
  {
    id: 'ride-through', type: 'challenge', lesson: 'water-journey', level: 'Beginner', icon: 'energy', title: 'How long can storage carry the city?',
    brief: 'The grid supply to the river works fails at 06:00 and both high-lift stations stop. Change the length of the outage and find the longest whole number of hours the reservoirs can cover without anyone going short.',
    stack: [item('power-outage', { hours: 8 })], locked: [], allowed: ['power-outage'], hours: 48,
    goals: [served, { label: 'The outage lasts at least 3 hours', test: (r) => r.stack.some((s) => s.id === 'power-outage' && s.params.hours >= 3), show: (r) => `${r.stack.find((s) => s.id === 'power-outage')?.params.hours ?? 0} hours` }],
    hint: 'Try 8 hours, then 4. Halving the gap each time gets you there quickly.',
    why: 'The answer depends on how full the tanks are and on the time of day. An outage that is harmless at midnight can empty a reservoir during the morning peak.',
  },
  {
    id: 'drought', type: 'predict', lesson: 'treatment', level: 'Beginner', icon: 'plant', title: 'The river runs low',
    brief: 'A dry season cuts the output of the two big river works to 65 % of normal. Nothing has broken. There is simply less water to treat.',
    stack: [item('drought', { availability: 65 })], hours: 48,
    questions: [
      { q: 'When will customers first go short of water?', o: WHEN, answer: (r) => bucket(shortAfter(r)), got: shortText, why: 'The shortfall is partial, so the reservoirs drain more slowly than in a complete failure. They still run out.' },
      { q: 'What happens to energy per m³ delivered?', o: RISE_FALL, answer: (r) => direction(change(r, 'kwhPerM3'), 0.02), got: (r) => `It went from ${f2(r.baseline.kwhPerM3)} to ${f2(r.scenario.kwhPerM3)} kWh/m³`, why: 'Throttled pumps run away from their best efficiency point, so each cubic metre costs more energy to move.' },
    ],
    discuss: 'If water must be rationed, which customers should be protected first, and how would you do it with the valves in this network?',
  },
  {
    id: 'pump-refurb', type: 'predict', lesson: 'pumps', level: 'Intermediate', icon: 'pump', title: 'New impellers for every pump',
    brief: 'A refurbishment programme raises the efficiency of every pump by 6 percentage points. Demand and leakage stay as they are.',
    stack: [item('pump-upgrade', { gain: 6 })], hours: 48,
    questions: [
      { q: 'How much less energy will the system use?', o: ['Less than 2 %', 'Between 2 % and 10 %', 'More than 10 %', 'None. It will use more'], answer: (r) => { const s = -change(r, 'energy'); return s < 0 ? 3 : s < 0.02 ? 0 : s <= 0.1 ? 1 : 2; }, got: (r) => `Energy used changed by ${signed(change(r, 'energy'))}`, why: 'Going from about 80 % to 86 % efficient saves roughly 6/86, or 7 %, of the pumping energy. Treatment and intake energy do not change.' },
      { q: 'What happens to the water lost through leaks?', o: RISE_FALL, answer: (r) => direction(change(r, 'lost'), 0.01), got: (r) => `Water lost changed by ${signed(change(r, 'lost'))}`, why: 'Better pumps move the same water with less electricity. Pressure in the districts is the same, so leakage is too.' },
    ],
    discuss: 'The energy saving is worth money every day. What else would you need to know before paying for the work?',
  },
  {
    id: 'pressure-control', type: 'challenge', lesson: 'pressure', level: 'Intermediate', icon: 'sensor', title: 'Turn the pressure down, carefully',
    brief: 'Pressure-reducing valves at the entrance to each district can hold the pressure down and so reduce leakage. Set them too low and customers suffer. Find a setting that meets every goal.',
    stack: [item('prv', { cap: 35 })], locked: [], allowed: ['prv'], hours: 48,
    goals: [{ label: 'Non-revenue water is 15 % or less', test: (r) => r.scenario.nrwPct <= 15, show: (r) => `${f1(r.scenario.nrwPct)} %` }, served, pressureOk],
    hint: 'Lower the maximum pressure a few metres at a time and watch non-revenue water in the results.',
    why: 'Leakage falls almost in step with pressure. No pipe was replaced, which is why pressure management is often the first thing a utility tries.',
  },
  {
    id: 'cheap-power', type: 'predict', lesson: 'energy', level: 'Intermediate', icon: 'energy', title: 'Pump when power is cheap',
    brief: 'The tariff stays the same, but the pumps now follow it: they fill the reservoirs off-peak and hold back during the evening peak from 18:00 to 22:00.',
    stack: [item('tariff', { increase: 0, shift: true })], hours: 48,
    questions: [
      { q: 'What happens to the electricity bill?', o: RISE_FALL, answer: (r) => direction(change(r, 'cost'), 0.01), got: (r) => `The bill changed by ${signed(change(r, 'cost'))}, from ${tzs(r.baseline.cost)} to ${tzs(r.scenario.cost)}`, why: 'More of the pumping happens at the lower rate.' },
      { q: 'What happens to the energy used?', o: ['It rises by more than 5 %', 'It falls by more than 5 %', 'It stays within 5 %'], answer: (r) => direction(change(r, 'energy'), 0.05), got: (r) => `Energy used changed by ${signed(change(r, 'energy'))}`, why: 'The same water still has to climb the same hill. Shifting the time saves money, not energy.' },
    ],
    discuss: 'Look at the storage chart. What risk does this plan carry in the late evening?',
  },
  {
    id: 'hidden-burst', type: 'predict', lesson: 'leakage', level: 'Intermediate', icon: 'leak', title: 'A burst nobody can see',
    brief: 'A 900 m³/h burst opens on the Ruvu Chini trunk main, 40 % of the way along its 56 km. It is in open country, so nobody reports it.',
    stack: [item('main-burst', { main: 'PL-01', rate: 900, position: 40 })], hours: 48,
    questions: [
      { q: 'How much demand goes unserved in the 48 hours?', o: ['None or almost none', 'About 5 %', 'About 20 %', 'More than half'], answer: (r) => { const s = r.scenario.unserved / (r.scenario.delivered + r.scenario.unserved); return s < 0.01 ? 0 : s < 0.12 ? 1 : s < 0.5 ? 2 : 3; }, got: (r) => `${f0(r.scenario.unserved)} m³ went unserved, while ${compact(r.scenario.lost - r.baseline.lost)} m³ more was lost`, why: 'Storage and spare pumping hide the burst from customers. That is why utilities cannot rely on complaints to find leaks.' },
      { q: 'What happens to the twin’s NRW figure, which is measured at the district meters?', o: ['It rises by more than 2 points', 'It falls by more than 2 points', 'It stays within 2 points'], answer: (r) => direction(r.scenario.nrwPct - r.baseline.nrwPct, 2), got: (r) => `NRW went from ${f1(r.baseline.nrwPct)} % to ${f1(r.scenario.nrwPct)} %`, why: 'The burst is upstream of the district meters, so this figure never sees it. Always ask where a figure is measured.' },
    ],
    discuss: 'The burst was found by comparing two meters. Where would you put them, and what would they show?',
  },
  {
    id: 'heat-wave', type: 'predict', lesson: 'demand', level: 'Intermediate', icon: 'sensor', title: 'The heat wave paradox',
    brief: 'Hot weather pushes demand up by 15 % in every district. Think carefully about the second question, because the figures can mislead you.',
    stack: [item('heatwave', { increase: 15 })], hours: 48,
    questions: [
      { q: 'How much of the demand goes unserved?', o: ['None at all', 'A little, less than 2 %', 'Between 2 % and 10 %', 'More than 10 %'], answer: (r) => { const s = r.scenario.unserved / (r.scenario.delivered + r.scenario.unserved); return s < 0.0001 ? 0 : s < 0.02 ? 1 : s < 0.1 ? 2 : 3; }, got: (r) => `${f0(r.scenario.unserved)} m³ went unserved, ${f1((r.scenario.unserved / (r.scenario.delivered + r.scenario.unserved)) * 100)} % of demand`, why: 'The network nearly copes, but there is no margin left at the peaks.' },
      { q: 'What happens to energy per m³ delivered?', o: RISE_FALL, answer: (r) => direction(change(r, 'kwhPerM3'), 0.02), got: (r) => `It went from ${f3(r.baseline.kwhPerM3)} to ${f3(r.scenario.kwhPerM3)} kWh/m³`, why: 'It looks like good news, but it is not. High flow lowers pressure, so less leaks, and some of the water came out of storage that still has to be refilled.' },
    ],
    discuss: 'Which figures in the table show the real condition of the network during the heat wave?',
  },
  {
    id: 'growing-city', type: 'challenge', lesson: 'demand', level: 'Advanced', icon: 'zone', title: 'Five years of growth, no new plant',
    brief: 'In five years demand is about 25 % higher, and there is no money for a new treatment works. Keep the city supplied using only leakage reduction and pressure management.',
    stack: [item('growth', { years: 5, rate: 4.5 })], locked: ['growth'], allowed: ['growth', 'nrw', 'prv'], hours: 48,
    goals: [served, { label: 'Storage never falls below 30 %', test: (r) => r.scenario.minStorage >= 30, show: (r) => `lowest ${f0(r.scenario.minStorage)} %` }],
    hint: 'Neither measure is enough alone. Start with a 40 % cut in leakage, then add pressure management.',
    why: 'Water that no longer leaks is new supply that is already treated and pumped. But look at the lowest pressure. The twin counts customers as served while their reservoir holds water, even when pressure is almost zero, so some districts would still have dry taps at the peak. They need bigger feeder pipes too.',
  },
  {
    id: 'master-plan', type: 'challenge', lesson: 'digital-twins', level: 'Advanced', icon: 'energy', title: 'Write the improvement plan',
    brief: 'You run the utility. Combine leakage reduction, pressure management and pump refurbishment into one realistic plan. Pushing any measure to its limit is not realistic, so leave some room.',
    stack: [item('nrw', { cut: 20 }), item('prv', { cap: 45 }), item('pump-upgrade', { gain: 3 })], locked: [], allowed: ['nrw', 'prv', 'pump-upgrade'], hours: 48,
    goals: [
      { label: 'Energy is 0.60 kWh/m³ or less', test: (r) => r.scenario.kwhPerM3 <= 0.6, show: (r) => `${f3(r.scenario.kwhPerM3)} kWh/m³` },
      { label: 'Non-revenue water is 12 % or less', test: (r) => r.scenario.nrwPct <= 12, show: (r) => `${f1(r.scenario.nrwPct)} %` },
      served, pressureOk,
      { label: 'No measure is at its limit', test: (r) => r.stack.every((s) => (s.id === 'nrw' ? s.params.cut < 70 : s.id === 'prv' ? s.params.cap > 20 : s.params.gain < 12)), show: (r) => `${r.stack.length} measures used` },
    ],
    hint: 'Change one measure at a time and note how much each one moves energy and NRW.',
    why: 'There is more than one good answer. Compare plans with a classmate and argue for the one you would pay for.',
  },
];

export const exerciseById = Object.fromEntries(EXERCISES.map((e) => [e.id, e]));
export const exercisesForLesson = (lessonId) => EXERCISES.filter((e) => e.lesson === lessonId);
