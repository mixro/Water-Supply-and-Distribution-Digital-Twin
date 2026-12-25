import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, BookOpen, Clock, GraduationCap, FlaskConical } from 'lucide-react';
import { IconTile, PageIntro, Tabs } from '../components/ui.jsx';
import { LESSONS, MODULES, lessonById } from '../learn/lessons.jsx';
import { GLOSSARY } from '../learn/glossary.js';

const TABS = [{ id: 'lessons', label: 'Lessons' }, { id: 'glossary', label: 'Glossary' }];

function LessonCard({ lesson, n }) {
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
      </div>
    </Link>
  );
}

function Lessons() {
  return MODULES.map((m, i) => (
    <section key={m.id} className="col" style={{ gap: 12 }}>
      <div>
        <h2 className="module-title">Part {i + 1}: {m.title}</h2>
        <p className="muted small" style={{ margin: '2px 0 0' }}>{m.text}</p>
      </div>
      <div className="lesson-grid">
        {LESSONS.filter((l) => l.module === m.id).map((l) => <LessonCard key={l.id} lesson={l} n={LESSONS.indexOf(l) + 1} />)}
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
  const total = LESSONS.reduce((a, l) => a + l.minutes, 0);

  return (
    <>
      <PageIntro title="Learning center" icon={GraduationCap}>
        Learn how a city gets its water, using the live digital twin as your classroom. Each lesson explains one idea, lets
        you experiment with it, and then sends you to the matching part of the network to see it working.
      </PageIntro>

      <div className="card learn-hero">
        <div>
          <h2>Start with the journey of water</h2>
          <p>{LESSONS.length} short lessons, about {Math.round(total / 60)} hours in all. No background needed for Part 1.</p>
        </div>
        <div className="row wrap">
          <Link to={`/learn/${LESSONS[0].id}`} className="btn primary"><BookOpen /> Start lesson 1 <ArrowRight /></Link>
          <Link to="/simulation" className="btn"><FlaskConical /> Simulation Center</Link>
        </div>
      </div>

      <Tabs tabs={TABS} value={tab} onChange={(id) => setParams(id === 'lessons' ? {} : { tab: id }, { replace: true })} />
      {tab === 'lessons' ? <Lessons /> : <Glossary />}
    </>
  );
}
