"use client";
import { useQuery } from "@tanstack/react-query";
import { EventsAPI } from "../lib/api";

// I'll display recent events for a matter so that
// legal teams stay informed about workflow activity and progress.
export default function ActivityFeed({ matterId }: { matterId: string }) {
	const q = useQuery({ queryKey: ["events", matterId], queryFn: () => EventsAPI.list(matterId) });
	const events = q.data ?? [];
	return (
		<div className="rounded-2xl bg-white/5 p-4 h-full">
			<div className="text-sm text-neutral-300 mb-2">Activity</div>
			<div className="space-y-2 text-sm">
				{events.length === 0 && <div className="text-neutral-400">No recent activity</div>}
				{events.map((e) => (
					<div key={e.id} className="flex items-start gap-2">
						<div className="w-2 h-2 rounded-full bg-white/40 mt-1" />
						<div>
							<div>{e.message}</div>
							<div className="text-xs text-neutral-400">{new Date(e.ts).toLocaleString()}</div>
						</div>
					</div>
				))}
			</div>
		</div>
	);
}


