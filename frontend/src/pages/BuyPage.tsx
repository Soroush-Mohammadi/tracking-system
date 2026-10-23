import { useState } from 'react';
import { ordersApi } from '../api/client';

export default function BuyPage() {
    const [customerName, setCustomerName] = useState('');
    const [destination, setDestination] = useState('');
    const [trackingCode, setTrackingCode] = useState<string | null>(null);
    const [loading, setLoading] = useState(false);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        try {
            const { data } = await ordersApi.post('/orders', {
                customerName,
                destination,
            });
            setTrackingCode(data.trackingCode);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="bg-white p-6 rounded-xl shadow">
            <h1 className="text-2xl font-bold mb-4">Buy a Product</h1>
            {!trackingCode ? (
                <form onSubmit={handleSubmit} className="space-y-3">
                    <input
                        required
                        placeholder="Your name"
                        className="w-full border p-2 rounded"
                        value={customerName}
                        onChange={(e) => setCustomerName(e.target.value)}
                    />
                    <input
                        required
                        placeholder="Destination city (e.g. Shiraz)"
                        className="w-full border p-2 rounded"
                        value={destination}
                        onChange={(e) => setDestination(e.target.value)}
                    />
                    <button
                        disabled={loading}
                        className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700 disabled:opacity-50"
                    >
                        {loading ? 'Processing...' : 'Buy'}
                    </button>
                </form>
            ) : (
                <div className="bg-green-50 border border-green-200 p-4 rounded">
                    <p className="text-green-800 font-medium">Purchase successful!</p>
                    <p className="mt-2">
                        Your tracking code:{' '}
                        <span className="font-mono text-xl font-bold text-green-900">
                            {trackingCode}
                        </span>
                    </p>
                    <p className="text-sm text-gray-600 mt-2">
                        Keep this code to track your parcel.
                    </p>
                </div>
            )}
        </div>
    );
}