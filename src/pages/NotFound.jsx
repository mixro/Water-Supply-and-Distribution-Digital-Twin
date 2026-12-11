import { Link } from 'react-router-dom';
import { Card } from '../components/ui.jsx';

export default function NotFound() {
  return (
    <Card title="Page not found">
      <div className="empty">
        That page is not part of the twin. <Link to="/">Back to the overview</Link>
      </div>
    </Card>
  );
}
