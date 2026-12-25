import { GraduationCap } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Card, PageIntro } from '../components/ui.jsx';

export default function Learn() {
  return (
    <>
      <PageIntro title="Learning center" icon={GraduationCap}>
        Learn how a city gets its water, using the live digital twin as your classroom.
      </PageIntro>
      <Card title="Start by experimenting">
        <p className="small muted" style={{ marginTop: 0 }}>Try a pump failure, a burst main or a heat wave and see how the network responds.</p>
        <Link to="/simulation" className="btn primary">Open the simulation center</Link>
      </Card>
    </>
  );
}
