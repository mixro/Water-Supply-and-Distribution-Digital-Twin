import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, BookOpen, Check, Circle, CircleCheck, FlaskConical, Lightbulb, Loader2, MessagesSquare, Play, X } from 'lucide-react';
import { Card, IconTile, Status } from '../components/ui.jsx';
import { lessonById } from './lessons.jsx';
import { EXERCISES } from './exercises.js';
import { useProgress } from './progress.js';

export const typeLabel = (ex) => (ex.type === 'predict' ? 'Predict, then run' : 'Challenge');

/** All exercises as cards. */
export function ExerciseGrid({ items = EXERCISES }) {
  const { exerciseDone } = useProgress();
  return (
    <div className="lesson-grid">
      {items.map((ex) => (
        <Link key={ex.id} to={`/simulation?exercise=${ex.id}`} className="card lesson-card">
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <IconTile icon={ex.icon} size={38} tone={ex.type === 'predict' ? 'water' : 'energy'} />
            <span className="tiny muted">{typeLabel(ex)}</span>
          </div>
          <h3>{ex.title}</h3>
          <p>Goes with the lesson “{lessonById[ex.lesson].title}”.</p>
          <div className="lesson-meta">
            <span>{ex.level}</span>
            {exerciseDone(ex.id) && <span className="done"><CircleCheck /> Done</span>}
          </div>
        </Link>
      ))}
    </div>
  );
}

function Predictions({ ex, picks, onPick, result }) {
  return (
    <ol className="quiz">
      {ex.questions.map((q, i) => {
        const answer = result ? q.answer(result) : null;
        return (
          <li key={q.q}>
            <fieldset>
              <legend>{q.q}</legend>
              <div className="quiz-options">
                {q.o.map((o, k) => {
                  const mine = picks[i] === k;
                  const state = !result ? (mine ? 'picked' : '') : k === answer ? 'right' : mine ? 'wrong' : 'other';
                  return (
                    <button key={o} type="button" className={`quiz-option ${state}`} aria-pressed={mine} aria-disabled={Boolean(result)} onClick={() => !result && onPick(i, k)}>
                      {state === 'right' ? <Check aria-label="What happened" /> : state === 'wrong' ? <X aria-label="Your prediction, not what happened" /> : <span className="quiz-letter">{'ABCD'[k]}</span>}
                      <span>{o}</span>
                    </button>
                  );
                })}
              </div>
              {result && (
                <p className={`quiz-why ${picks[i] === answer ? 'right' : 'wrong'}`}>
                  <strong>{picks[i] === answer ? 'You predicted it.' : 'Not what you expected.'}</strong> {q.got(result)}. {q.why}
                </p>
              )}
            </fieldset>
          </li>
        );
      })}
    </ol>
  );
}

function Goals({ ex, result }) {
  return (
    <ul className="goals">
      {ex.goals.map((g) => {
        const ok = result ? g.test(result) : null;
        return (
          <li key={g.label} className={ok == null ? '' : ok ? 'ok' : 'no'}>
            {ok == null ? <Circle /> : ok ? <Check aria-label="Met" /> : <X aria-label="Not met" />}
            <span>{g.label}</span>
            {result && <span className="mono small">{g.show(result)}</span>}
          </li>
        );
      })}
    </ul>
  );
}

export default function ExercisePanel({ ex, picks, onPick, result, running, error, onRun, onExperiment }) {
  const predict = ex.type === 'predict';
  const ready = !predict || ex.questions.every((_, i) => picks[i] != null);
  const solved = !predict && result && ex.goals.every((g) => g.test(result));
  const next = EXERCISES[EXERCISES.indexOf(ex) + 1];
  const finished = predict ? Boolean(result) : solved;
  const lesson = lessonById[ex.lesson];
  return (
    <Card id="exercise" icon={ex.icon} title={ex.title} sub={`${typeLabel(ex)} · ${ex.level}`} className="exercise-panel"
      right={<Link to="/simulation?tab=exercises" className="btn sm"><ArrowLeft /> All exercises</Link>}>
      <p className="exercise-brief">{ex.brief}</p>
      {predict ? <Predictions ex={ex} picks={picks} onPick={onPick} result={result} /> : <Goals ex={ex} result={result} />}

      <div aria-live="polite">
        {!predict && result && !solved && <p className="quiz-why"><Status kind="warn">Not there yet</Status> {ex.hint}</p>}
        {solved && <p className="quiz-why"><Status kind="good">All goals met</Status> {ex.why}</p>}
        {predict && result && <p className="exercise-discuss"><MessagesSquare /> <span><strong>Discuss:</strong> {ex.discuss}</span></p>}
        {error && <p className="small" style={{ color: 'var(--crit-text)' }}>{error}</p>}
      </div>

      <div className="row wrap exercise-actions">
        {!(predict && result) && (
          <button className={`btn ${solved ? '' : 'primary'}`} disabled={!ready || running} onClick={onRun}>
            {running ? <Loader2 className="spin" /> : <Play />} {running ? 'Simulating…' : `Run the simulation (${ex.hours} h)`}
          </button>
        )}
        {!ready && <span className="small muted">Make your predictions first.</span>}
        {!predict && !result && <span className="small muted"><Lightbulb style={{ width: 13, height: 13, verticalAlign: -2 }} /> Adjust the settings below, then run.</span>}
        {finished && next && <Link to={`/simulation?exercise=${next.id}`} className="btn primary">Next exercise <ArrowRight /></Link>}
        {result && <button className="btn" onClick={onExperiment}><FlaskConical /> Experiment freely with this</button>}
        <Link to={`/learn/${lesson.id}`} className="btn ghost"><BookOpen /> Lesson: {lesson.title}</Link>
      </div>
    </Card>
  );
}
