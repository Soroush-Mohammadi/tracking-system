import { useState } from 'react';
import { trackingApi } from '../api/client';
import Timeline from '../components/Timeline';

type Event = {
    id: string;
    status: string;
    occurredAt: string;
    station: { province: string; city: string };
};

export default function TrackPage() {
    const [code, setCode] = useState('');
    const [events, setEvents] = useState<Event[] | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [loading, setLoading] = useState(false);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);
        setEvents(null);
        setLoading(true);
        try {
            const { data } = await trackingApi.get(`/events/${code}`);
            setEvents(data);
        } catch (err: any) {
            setError('No tracking information found for this code.');
        } finally {
            setLoading(false);
        }
    };

    const latest = events?.[0];

    return (
        <div className="bg-white p-6 rounded-xl shadow">
            <h1 className="text-2xl font-bold mb-4">Track Your Parcel</h1>
            <form onSubmit={handleSubmit} className="flex gap-2 mb-6">
                <input
                    required
                    placeholder="Enter 10-digit tracking code"
                    className="flex-1 border p-2 rounded font-mono"
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                />
                <button className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700">
                    Track
                </button>
            </form>

            {loading && <p>Loading...</p>}
            {error && <p className="text-red-600">{error}</p>}

            {latest && (
                <div className="bg-blue-50 border border-blue-200 p-4 rounded mb-6">
                    <p className="text-sm text-blue-700">Latest location</p>
                    <p className="text-xl font-bold text-blue-900">
                        {latest.station.province} — {latest.station.city}
                    </p>
                    <p className="text-sm text-gray-600 mt-1">
                        {latest.status} · {new Date(latest.occurredAt).toLocaleString()}
                    </p>
                </div>
            )}

            {events && <Timeline events={events} />}
        </div>
    );
}