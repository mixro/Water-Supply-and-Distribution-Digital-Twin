import { useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, ArrowUpRight, Check, Clock, Radio, Target } from 'lucide-react';
import { useSim } from '../sim/SimulationContext.jsx';
import { Card, PageIntro } from '../components/ui.jsx';
import { Readouts } from '../learn/parts.jsx';
import { LESSONS, MODULES, lessonById } from '../learn/lessons.jsx';
import Quiz from '../learn/Quiz.jsx';
import { ExerciseGrid } from '../learn/ExercisePanel.jsx';
import { exercisesForLesson } from '../learn/exercises.js';
import { useProgress } from '../learn/progress.js';
import NotFound from './NotFound.jsx';

function LivePanel({ lesson }) {
  const { sim, running } = useSim();
  return (
    <Card icon={Radio} title="See it in the live twin" sub={running ? 'Readings from the simulation, right now' : 'The simulation is paused'}>
      <Readouts items={lesson.live(sim).map(([label, value, unit]) => ({ label, value, unit }))} />
      <p className="small" style={{ margin: '12px 0' }}>{lesson.look}</p>
      <Link to={lesson.page} className="btn"><ArrowUpRight /> Open {lesson.pageLabel}</Link>
    </Card>
  );
}

function LessonBody({ lesson }) {
  const { lessonDone } = useProgress();
  const i = LESSONS.indexOf(lesson);
  const practice = exercisesForLesson(lesson.id);
  const prev = LESSONS[i - 1];
  const next = LESSONS[i + 1];
  const part = MODULES.findIndex((m) => m.id === lesson.module);
  return (
    <>
      <div className="row wrap small lesson-crumbs">
        <Link to="/learn"><ArrowLeft /> All lessons</Link>
        <span className="muted">Part {part + 1}: {MODULES[part].title}</span>
        <span className="muted"><Clock /> {lesson.minutes} min · {lesson.level}</span>
      </div>
      <PageIntro title={`${i + 1}. ${lesson.title}`} icon={lesson.icon}>{lesson.summary}</PageIntro>

      <div className="grid g-main-side lesson-layout">
        <div className="col" style={{ gap: 18, minWidth: 0 }}>
          <Card icon={Target} title="After this lesson you can">
            <ul className="ticks">{lesson.objectives.map((o) => <li key={o}><Check /> {o}</li>)}</ul>
          </Card>
          {lesson.sections.map((s) => (
            <article key={s.title} className="card lesson-section">
              <h2>{s.title}</h2>
              {s.body}
            </article>
          ))}
          <LivePanel lesson={lesson} />
          <Card icon={Check} tone="good" title="Remember">
            <ul className="ticks">{lesson.takeaways.map((o) => <li key={o}><Check /> {o}</li>)}</ul>
          </Card>
          <Quiz lessonId={lesson.id} />
          {practice.length > 0 && (
            <section className="col" style={{ gap: 12 }}>
              <h2 className="module-title">Put it into practice</h2>
              <ExerciseGrid items={practice} />
            </section>
          )}
          <nav className="lesson-nav" aria-label="Lesson navigation">
            {prev ? <Link to={`/learn/${prev.id}`} className="btn"><ArrowLeft /> {prev.title}</Link> : <span />}
            {next ? <Link to={`/learn/${next.id}`} className="btn primary">{next.title} <ArrowRight /></Link> : <Link to="/simulation" className="btn primary">Simulation Center <ArrowRight /></Link>}
            <Link to="/learn" className="btn ghost only-phone">All lessons</Link>
          </nav>
        </div>

        <Card title="Lessons" className="sticky-card lesson-list-card" flush>
          <ol className="lesson-list">
            {LESSONS.map((l, k) => (
              <li key={l.id}>
                <Link to={`/learn/${l.id}`} className={l === lesson ? 'on' : ''} aria-current={l === lesson ? 'page' : undefined}>
                  <span className={`lesson-num ${lessonDone(l.id) ? 'done' : ''}`}>{lessonDone(l.id) ? <Check aria-label="Completed" /> : k + 1}</span> {l.title}
                </Link>
              </li>
            ))}
          </ol>
        </Card>
      </div>
    </>
  );
}

export default function Lesson() {
  const { lessonId } = useParams();
  const lesson = lessonById[lessonId];
  // braces matter: newer browsers return a promise from scrollTo, which React would take for a clean-up function
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [lessonId]);
  useEffect(() => {
    if (lesson) document.title = `${lesson.title} · AquaTwin`;
  }, [lesson]);
  if (!lesson) return <NotFound />;
  return <LessonBody key={lesson.id} lesson={lesson} />;
}
