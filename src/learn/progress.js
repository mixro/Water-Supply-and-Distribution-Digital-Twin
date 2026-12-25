// Learning progress, kept in this browser only (no accounts, nothing is sent anywhere).
import { useSyncExternalStore } from 'react';

const KEY = 'aquatwin-learning';
const EMPTY = { quiz: {}, exercises: {} };
/** Share of quiz questions that must be right to complete a lesson. */
export const PASS = 0.75;

const isRecord = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);

function read() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY));
    return { quiz: isRecord(raw?.quiz) ? raw.quiz : {}, exercises: isRecord(raw?.exercises) ? raw.exercises : {} };
  } catch {
    return EMPTY;
  }
}

let state = read();
const listeners = new Set();
const notify = () => listeners.forEach((fn) => fn());

function save(next) {
  state = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // storage blocked or full: progress still works until the page is closed
  }
  notify();
}

// keep several open tabs in step
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === KEY || e.key === null) {
      state = read();
      notify();
    }
  });
}

/** Records a quiz result (share of right answers, 0 to 1), keeping the best attempt. */
export function recordQuiz(lessonId, share) {
  save({ ...state, quiz: { ...state.quiz, [lessonId]: Math.max(state.quiz[lessonId] ?? 0, share) } });
}

export function recordExercise(id) {
  if (!state.exercises[id]) save({ ...state, exercises: { ...state.exercises, [id]: true } });
}

export const resetProgress = () => save(EMPTY);

const subscribe = (fn) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};

export function useProgress() {
  const s = useSyncExternalStore(subscribe, () => state);
  return {
    best: (id) => s.quiz[id] ?? null,
    lessonDone: (id) => (s.quiz[id] ?? 0) >= PASS,
    exerciseDone: (id) => Boolean(s.exercises[id]),
    any: Object.keys(s.quiz).length + Object.keys(s.exercises).length > 0,
  };
}
