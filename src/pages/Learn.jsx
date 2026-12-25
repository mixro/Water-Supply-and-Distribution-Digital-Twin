import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, BookOpen, CircleCheck, Clock, RotateCcw, GraduationCap, FlaskConical } from 'lucide-react';
import { IconTile, Meter, PageIntro, Tabs } from '../components/ui.jsx';
import { LESSONS, MODULES, lessonById } from '../learn/lessons.jsx';
import { GLOSSARY } from '../learn/glossary.js';
import { ExerciseGrid } from '../learn/ExercisePanel.jsx';
import { EXERCISES } from '../learn/exercises.js';
import { resetProgress, useProgress } from '../learn/progress.js';

const TABS = [{ id: 'lessons', label: 'Lessons' }, { id: 'exercises', label: 'Exercises' }, { id: 'glossary', label: 'Glossary' }];

function LessonCard({ lesson, n, done }) {
  return (
    <Link to={`/learn/${lesson.id}`} className="card lesson-card">
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <IconTile icon={lesson.icon} size={38} />
        <span className="tiny muted">Lesson {n}</span>
      </div>
      <h3>{lesson.title}</h3>
      <p>{lesson.summary}</p>
      <div className="lesson-meta">
        <span><Clock /> {lesson.minutes} min</span>
        <span>{lesson.level}</span>
        {done && <span className="done"><CircleCheck /> Complete</span>}
      </div>
    </Link>
  );
}

function Lessons() {
  const { lessonDone } = useProgress();
  return MODULES.map((m, i) => (
    <section key={m.id} className="col" style={{ gap: 12 }}>
      <div>
        <h2 className="module-title">Part {i + 1}: {m.title}</h2>
        <p className="muted small" style={{ margin: '2px 0 0' }}>{m.text}</p>
      </div>
      <div className="lesson-grid">
        {LESSONS.filter((l) => l.module === m.id).map((l) => <LessonCard key={l.id} lesson={l} n={LESSONS.indexOf(l) + 1} done={lessonDone(l.id)} />)}
      </div>
    </section>
  ));
}

function Glossary() {
  const [q, setQ] = useState('');
  const needle = q.trim().toLowerCase();
  const list = GLOSSARY.filter((g) => !needle || `${g.term} ${g.text}`.toLowerCase().includes(needle));
  return (
    <div className="col" style={{ gap: 14 }}>
      <label className="field" style={{ maxWidth: 360 }}>
        Search {GLOSSARY.length} terms
        <input type="text" value={q} onChange={(e) => setQ(e.target.value)} placeholder="For example: pressure" />
      </label>
      {list.length === 0 && <div className="empty">No term matches “{q}”.</div>}
      <dl className="glossary">
        {list.map((g) => (
          <div key={g.term} className="card">
            <dt>{g.term}</dt>
            <dd>{g.text} <Link to={`/learn/${g.lesson}`}>{lessonById[g.lesson].title}</Link></dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

export default function Learn() {
  const [params, setParams] = useSearchParams();
  const tab = TABS.some((t) => t.id === params.get('tab')) ? params.get('tab') : 'lessons';
  const { lessonDone, exerciseDone, any } = useProgress();
  const [confirming, setConfirming] = useState(false);
  const total = LESSONS.reduce((a, l) => a + l.minutes, 0);
  const done = LESSONS.filter((l) => lessonDone(l.id)).length;
  const next = LESSONS.find((l) => !lessonDone(l.id));
  const n = next ? LESSONS.indexOf(next) + 1 : 0;

  return (
    <>
      <PageIntro title="Learning center" icon={GraduationCap}>
        Learn how a city gets its water, using the live digital twin as your classroom. Each lesson explains one idea, lets
        you experiment with it, and then sends you to the matching part of the network to see it working.
      </PageIntro>

      <div className="card learn-hero">
        <div>
          <h2>{!next ? 'You have completed every lesson' : done ? `Next: ${next.title}` : 'Start with the journey of water'}</h2>
          <p>
            {done
              ? next ? next.summary : 'Put it to work in the Simulation Center.'
              : `${LESSONS.length} short lessons, about ${Math.round(total / 60)} hours in all. No background needed for Part 1.`}
          </p>
          <div className="learn-progress">
            <Meter value={done} max={LESSONS.length} />
            <span className="small">{done} of {LESSONS.length} lessons · {EXERCISES.filter((e) => exerciseDone(e.id)).length} of {EXERCISES.length} exercises</span>
          </div>
        </div>
        <div className="row wrap">
          {next && <Link to={`/learn/${next.id}`} className="btn primary"><BookOpen /> {done ? 'Continue with' : 'Start'} lesson {n} <ArrowRight /></Link>}
          <Link to="/simulation" className="btn"><FlaskConical /> Simulation Center</Link>
        </div>
      </div>

      <Tabs tabs={TABS} value={tab} onChange={(id) => setParams(id === 'lessons' ? {} : { tab: id }, { replace: true })} />
      {tab === 'lessons' ? <Lessons /> : tab === 'exercises' ? <ExerciseGrid /> : <Glossary />}

      <div className="row wrap small muted">
        <span>Progress is saved in this browser only.</span>
        {any && !confirming && <button className="btn sm ghost" onClick={() => setConfirming(true)}><RotateCcw /> Reset progress</button>}
        {any && confirming && (
          <>
            <span>Clear all progress on this device?</span>
            <button className="btn sm danger" onClick={() => { resetProgress(); setConfirming(false); }}>Clear it</button>
            <button className="btn sm" onClick={() => setConfirming(false)}>Keep it</button>
          </>
        )}
      </div>
    </>
  );
}
