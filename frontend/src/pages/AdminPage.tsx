import { useEffect, useState } from 'react';
import { trackingApi } from '../api/client';

type Station = { id: string; province: string; city: string };

const STATUSES = [
    'Registered',
    'Departed from origin',
    'In transit',
    'Arrived at sorting center',
    'Out for delivery',
    'Delivered',
];

export default function AdminPage() {
    const [stations, setStations] = useState<Station[]>([]);
    const [form, setForm] = useState({
        trackingCode: '',
        stationId: '',
        status: STATUSES[0],
    });
    const [message, setMessage] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        trackingApi.get<Station[]>('/stations').then((r) => setStations(r.data));
    }, []);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setMessage(null);
        setError(null);
        const station = stations.find((s) => s.id === form.stationId);
        if (!station) return;

        try {
            await trackingApi.post('/events', {
                trackingCode: form.trackingCode,
                province: station.province,
                city: station.city,
                status: form.status,
            });
            setMessage('Event recorded successfully.');
            setForm({ ...form, trackingCode: '' });
        } catch (err: any) {
            setError(err?.response?.data?.message || 'Failed to record event.');
        }
    };

    return (
        <div className="bg-white p-6 rounded-xl shadow">
            <h1 className="text-2xl font-bold mb-4">Record Tracking Event</h1>
            <form onSubmit={handleSubmit} className="space-y-3">
                <input
                    required
                    placeholder="Tracking code"
                    className="w-full border p-2 rounded font-mono"
                    value={form.trackingCode}
                    onChange={(e) => setForm({ ...form, trackingCode: e.target.value })}
                />

                <select
                    required
                    className="w-full border p-2 rounded"
                    value={form.stationId}
                    onChange={(e) => setForm({ ...form, stationId: e.target.value })}
                >
                    <option value="">Select station...</option>
                    {stations.map((s) => (
                        <option key={s.id} value={s.id}>
                            {s.province} — {s.city}
                        </option>
                    ))}
                </select>

                <select
                    className="w-full border p-2 rounded"
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value })}
                >
                    {STATUSES.map((s) => (
                        <option key={s}>{s}</option>
                    ))}
                </select>

                <button className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700">
                    Record Event
                </button>
            </form>

            {message && <p className="text-green-600 mt-4">{message}</p>}
            {error && <p className="text-red-600 mt-4">{error}</p>}
        </div>
    );
}