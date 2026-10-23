import { Link, Route, Routes } from 'react-router-dom';
import BuyPage from './pages/BuyPage';
import TrackPage from './pages/TrackPage';
import AdminPage from './pages/AdminPage';

export default function App() {
    return (
        <div className="min-h-screen">
            <nav className="bg-white shadow mb-6">
                <div className="max-w-4xl mx-auto px-4 py-3 flex gap-6">
                    <Link to="/" className="font-semibold text-blue-600">
                        🛒 Buy
                    </Link>
                    <Link to="/track" className="font-semibold text-blue-600">
                        📦 Track
                    </Link>
                    <Link to="/admin" className="font-semibold text-blue-600">
                        ⚙️ Admin
                    </Link>
                </div>
            </nav>
            <main className="max-w-4xl mx-auto px-4">
                <Routes>
                    <Route path="/" element={<BuyPage />} />
                    <Route path="/track" element={<TrackPage />} />
                    <Route path="/admin" element={<AdminPage />} />
                </Routes>
            </main>
        </div>
    );
}