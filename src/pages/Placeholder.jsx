import { Card } from '../components/ui.jsx';

export default function Placeholder({ title }) {
  return (
    <Card title={title}>
      <div className="empty">This module is being built in the next phase.</div>
    </Card>
  );
}
