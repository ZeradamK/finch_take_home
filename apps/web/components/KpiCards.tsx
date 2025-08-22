"use client";
// I'll display key performance indicators for matter progress so that
// legal teams can track workflow efficiency with clear metrics.
export default function KpiCards({ total, pending, complete, blocked }: { total: number; pending: number; complete: number; blocked: number }) {
	return (
		<div className="grid grid-cols-2 md:grid-cols-4 gap-3">
			<div className="rounded-2xl bg-white/5 p-4"><div className="text-xs text-neutral-400">Total</div><div className="text-xl font-semibold">{total}</div></div>
			<div className="rounded-2xl bg-white/5 p-4"><div className="text-xs text-neutral-400">Pending</div><div className="text-xl font-semibold">{pending}</div></div>
			<div className="rounded-2xl bg-white/5 p-4"><div className="text-xs text-neutral-400">Completed</div><div className="text-xl font-semibold">{complete}</div></div>
			<div className="rounded-2xl bg-white/5 p-4"><div className="text-xs text-neutral-400">Blocked</div><div className="text-xl font-semibold">{blocked}</div></div>
		</div>
	);
}




