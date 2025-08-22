"use client";
// I'll show overall completion progress as a visual progress bar so that
// users can quickly assess matter status at a glance.
export default function Progress({ total, complete }: { total: number; complete: number }) {
	const pct = total === 0 ? 0 : Math.round((complete / total) * 100);
	return (
		<div className="w-full h-2 rounded-full bg-white/10">
			<div className="h-full rounded-full bg-green-500" style={{ width: `${pct}%` }} />
		</div>
	);
}




