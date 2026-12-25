import { useState } from 'react';
import { Check, CircleHelp, RotateCcw, X } from 'lucide-react';
import { Card } from '../components/ui.jsx';
import { QUIZZES } from './quizzes.js';
import { PASS, recordQuiz, useProgress } from './progress.js';

export default function Quiz({ lessonId }) {
  const questions = QUIZZES[lessonId];
  const [answers, setAnswers] = useState({});
  const { best, lessonDone } = useProgress();
  const n = questions.length;
  const answered = Object.keys(answers).length;
  const right = questions.filter((q, i) => answers[i] === q.a).length;
  const finished = answered === n;
  const passed = right / n >= PASS;

  const choose = (i, k) => {
    if (answers[i] != null) return;
    const next = { ...answers, [i]: k };
    setAnswers(next);
    if (Object.keys(next).length === n) recordQuiz(lessonId, questions.filter((q, j) => next[j] === q.a).length / n);
  };

  return (
    <Card icon={CircleHelp} tone="energy" id="quiz" title="Check your understanding"
      sub={`${Math.ceil(n * PASS)} of ${n} right completes the lesson${best(lessonId) != null ? ` · your best: ${Math.round(best(lessonId) * n)} of ${n}` : ''}`}>
      <ol className="quiz">
        {questions.map((q, i) => {
          const picked = answers[i];
          const done = picked != null;
          return (
            <li key={q.q}>
              <fieldset>
                <legend>{q.q}</legend>
                <div className="quiz-options">
                  {q.o.map((o, k) => {
                    const state = !done ? '' : k === q.a ? 'right' : k === picked ? 'wrong' : 'other';
                    return (
                      <button key={o} type="button" className={`quiz-option ${state}`} aria-disabled={done} aria-pressed={picked === k} onClick={() => choose(i, k)}>
                        {state === 'right' ? <Check aria-label="Right answer" /> : state === 'wrong' ? <X aria-label="Your answer, not right" /> : <span className="quiz-letter">{'ABCD'[k]}</span>}
                        <span>{o}</span>
                      </button>
                    );
                  })}
                </div>
                <div aria-live="polite">
                  {done && <p className={`quiz-why ${picked === q.a ? 'right' : 'wrong'}`}><strong>{picked === q.a ? 'Right.' : 'Not quite.'}</strong> {q.why}</p>}
                </div>
              </fieldset>
            </li>
          );
        })}
      </ol>
      <div className="row wrap quiz-foot" aria-live="polite">
        {finished ? (
          <strong>{right} of {n} right. {passed ? 'Lesson complete.' : lessonDone(lessonId) ? 'This lesson stays complete.' : 'Look back over the lesson and try again.'}</strong>
        ) : (
          <span className="small muted">{answered} of {n} answered</span>
        )}
        {finished && <button className="btn" onClick={() => setAnswers({})}><RotateCcw /> Try again</button>}
      </div>
    </Card>
  );
}
