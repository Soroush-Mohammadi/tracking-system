type Event = {
    id: string;
    status: string;
    occurredAt: string;
    station: { province: string; city: string };
};

export default function Timeline({ events }: { events: Event[] }) {
    return (
        <ol className="relative border-s border-gray-300 ms-3">
            {events.map((e) => (
                <li key={e.id} className="mb-6 ms-6">
                    <span className="absolute flex items-center justify-center w-4 h-4 bg-blue-500 rounded-full -start-2 ring-4 ring-white" />
                    <h3 className="font-semibold text-gray-900">
                        {e.station.province} — {e.station.city}
                    </h3>
                    <p className="text-sm text-gray-600">{e.status}</p>
                    <time className="text-xs text-gray-500">
                        {new Date(e.occurredAt).toLocaleString()}
                    </time>
                </li>
            ))}
        </ol>
    );
}