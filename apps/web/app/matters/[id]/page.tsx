"use client";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { GraphAPI, MattersAPI, StatusAPI, TasksAPI } from "../../../lib/api";
import type { MatterDetail, TaskWithDeps } from "../../../lib/types";
import { useMemo, useState, useEffect } from "react";
import toast from "react-hot-toast";
import KpiCards from "../../../components/KpiCards";
import Progress from "../../../components/Progress";
import AddTaskDialog from "../../../components/AddTaskDialog";
import AddDependencyDrawer from "../../../components/AddDependencyDrawer";
import GraphView from "../../../components/GraphView";
import ExportButtons from "../../../components/ExportButtons";
import Donut from "../../../components/Donut";
import ActivityFeed from "../../../components/ActivityFeed";
import TimelineMini from "../../../components/TimelineMini";

// I'll render a simple progress bar for task completion percentage so that
// users can quickly see overall matter progress.
function ProgressBar({ total, complete }: { total: number; complete: number }) {
	const pct = total === 0 ? 0 : Math.round((complete / total) * 100);
	return (
		<div className="w-full h-2 rounded-full bg-white/10">
			<div className="h-full rounded-full bg-green-500" style={{ width: `${pct}%` }} />
		</div>
	);
}

// I'll handle the matter detail page with table/graph/timeline views and task management so that
// legal teams have a complete workspace with shareable URL state.
export default function MatterDetailPage() {
	const { id } = useParams<{ id: string }>();
	const router = useRouter();
	const searchParams = useSearchParams();
	const qc = useQueryClient();
	
	// I'll validate UUID format to prevent 422 errors from malformed matter IDs
	const isValidUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
	
	// I'll redirect to dashboard if the matter ID format is invalid
	useEffect(() => {
		if (!isValidUUID) {
			router.replace("/dashboard");
		}
	}, [id, isValidUUID, router]);
	const matter = useQuery({ queryKey: ["matter", id], queryFn: () => MattersAPI.get(id), enabled: isValidUUID });
	const status = useQuery({ queryKey: ["status", id], queryFn: () => StatusAPI.status(id), enabled: isValidUUID });
	const graph = useQuery({ queryKey: ["graph", id], queryFn: () => GraphAPI.get(id), enabled: isValidUUID });

	// URL state management for shareable links
	const [filter, setFilter] = useState<string>(searchParams.get("filter") || "all");
	const [sort, setSort] = useState<string>(searchParams.get("sort") || "topo");
	const [view, setView] = useState<"table" | "graph" | "timeline">((searchParams.get("view") as any) || "table");
	const [showAddTask, setShowAddTask] = useState(false);
	const [depFor, setDepFor] = useState<TaskWithDeps | null>(null);

	// Update URL when state changes for shareable links
	useEffect(() => {
		const params = new URLSearchParams();
		if (filter !== "all") params.set("filter", filter);
		if (sort !== "topo") params.set("sort", sort);
		if (view !== "table") params.set("view", view);
		const query = params.toString();
		const newUrl = query ? `?${query}` : "";
		router.replace(`/matters/${id}${newUrl}`, { scroll: false });
	}, [filter, sort, view, id, router]);

	const triggerMutation = useMutation({
		mutationFn: (taskId: string) => TasksAPI.trigger(id, taskId),
		onMutate: async (taskId: string) => {
			await qc.cancelQueries({ queryKey: ["matter", id] });
			const prev = qc.getQueryData(["matter", id]) as MatterDetail | undefined;
			if (prev) {
				const next: MatterDetail = {
					...prev,
					tasks: prev.tasks.map((t) => (t.id === taskId ? { ...t, state: "complete", completed_at: new Date().toISOString() } : t)),
				};
				qc.setQueryData(["matter", id], next);
			}
			return { prev };
		},
		onError: (e: any, _taskId, context) => {
			if (context?.prev) qc.setQueryData(["matter", id], context.prev);
			try {
				const j = JSON.parse(e.message);
				const reasons = j?.reasons as string[] | undefined;
				if (reasons?.length) toast.error(reasons.join("; "));
				else toast.error(j?.message ?? "Trigger failed");
			} catch {
				toast.error("Trigger failed");
			}
		},
		onSuccess: (res: any) => {
			if ("message" in res) toast.success(res.message);
			qc.invalidateQueries({ queryKey: ["status", id] });
			qc.invalidateQueries({ queryKey: ["events", "global"] }); // Refresh global events
		},
		onSettled: () => {
			qc.invalidateQueries({ queryKey: ["matter", id] });
		},
	});

	const tasks = matter.data?.tasks ?? [];

	const totals = useMemo(() => {
		const total = tasks.length;
		const complete = tasks.filter((t) => t.state === "complete").length;
		const pending = tasks.filter((t) => t.state === "pending").length;
		const blocked = status.data?.filter((s) => s.state !== "complete" && s.blockers.length > 0).length ?? 0;
		return { total, complete, pending, blocked };
	}, [tasks, status.data]);

	const filtered = useMemo(() => {
		let items = [...tasks];
		if (filter !== "all") items = items.filter((t) => t.state === filter);
		if (sort === "topo" && graph.data) {
			const order = new Map(graph.data.topoOrder.map((id, idx) => [id, idx] as const));
			items.sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0));
		} else if (sort === "created") {
			items.sort((a, b) => a.created_at.localeCompare(b.created_at));
		}
		return items;
	}, [tasks, filter, sort, graph.data]);

	return (
		<div className="p-8 max-w-6xl mx-auto">
			<div className="flex items-center justify-between mb-6">
				<div>
					<h1 className="text-2xl font-semibold">{matter.data?.name ?? "Matter"}</h1>
					<p className="text-sm text-neutral-400">Created {matter.data && new Date(matter.data.created_at).toLocaleString()}</p>
				</div>
				<div className="flex gap-2 items-center">
					<select className="bg-white/10 rounded px-2 py-1" value={filter} onChange={(e) => setFilter(e.target.value)}>
						<option value="all">All</option>
						<option value="pending">Pending</option>
						<option value="complete">Complete</option>
						<option value="failed">Failed</option>
					</select>
					<select className="bg-white/10 rounded px-2 py-1" value={sort} onChange={(e) => setSort(e.target.value)}>
						<option value="topo">Topological</option>
						<option value="created">Created</option>
					</select>
					<div className="ml-2 flex gap-1">
						<button className={`px-2 py-1 rounded ${view === "table" ? "bg-white/20" : "bg-white/10"}`} onClick={() => setView("table")}>Table</button>
						<button className={`px-2 py-1 rounded ${view === "graph" ? "bg-white/20" : "bg-white/10"}`} onClick={() => setView("graph")}>Graph</button>
						<button className={`px-2 py-1 rounded ${view === "timeline" ? "bg-white/20" : "bg-white/10"}`} onClick={() => setView("timeline")}>Timeline</button>
					</div>
					<button 
						className="px-2 py-1 rounded bg-blue-600/20 text-blue-300 text-xs" 
						onClick={() => navigator.clipboard.writeText(window.location.href).then(() => toast.success("Link copied!"))}
						title="Copy shareable link with current filters"
					>
						📋 Share
					</button>
					<button className="px-3 py-1 rounded bg-white/10" onClick={() => setShowAddTask(true)}>Add Task</button>
				</div>
			</div>

			<div className="mb-6">
				<KpiCards total={totals.total} pending={totals.pending} complete={totals.complete} blocked={totals.blocked} />
			</div>

			<div className="mb-6"><Progress total={totals.total} complete={totals.complete} /></div>

			{view === "table" && (
				<div className="rounded-2xl bg-white/5 overflow-hidden mb-6">
					<table className="w-full text-sm">
						<thead className="bg-white/10 text-left">
							<tr>
								<th className="p-3">Task</th>
								<th className="p-3">State</th>
								<th className="p-3">Completed</th>
								<th className="p-3">Blockers</th>
								<th className="p-3 text-right">Actions</th>
							</tr>
						</thead>
						<tbody>
							{filtered.map((t) => {
								const st = status.data?.find((s) => s.id === t.id);
								return (
									<tr key={t.id} className="border-t border-white/10">
										<td className="p-3">{t.name}</td>
										<td className="p-3 capitalize">{t.state}</td>
										<td className="p-3">{t.completed_at ? new Date(t.completed_at).toLocaleString() : "—"}</td>
										<td className="p-3">
											{st?.blockers?.length ? (
												<span className="px-2 py-1 rounded bg-yellow-500/20 text-yellow-200" title={st.blockers.join("; ")}>{st.blockers[0]}{st.blockers.length > 1 ? ` (+${st.blockers.length - 1})` : ""}</span>
											) : (
												<span className="text-neutral-400">—</span>
											)}
										</td>
										<td className="p-3 text-right flex gap-2 justify-end">
											<button className="px-3 py-1 rounded bg-blue-600 disabled:opacity-50" onClick={() => triggerMutation.mutate(t.id)} disabled={t.state === "complete"}>Trigger</button>
											<button className="px-3 py-1 rounded bg-white/10" onClick={() => setDepFor(t)}>Add Dependency</button>
										</td>
									</tr>
								);
							})}
						</tbody>
					</table>
				</div>
			)}
			{view === "graph" && (
				<div className="mb-6"><GraphView graph={graph.data} /></div>
			)}
			{view === "timeline" && (
				<div className="mb-6"><TimelineMini matter={matter.data as MatterDetail | undefined} /></div>
			)}

			<div className="grid grid-cols-1 md:grid-cols-3 gap-4">
				<div className="md:col-span-2 space-y-4">
					<Donut data={[{ name: "Pending", value: totals.pending, color: "#fbbf24" }, { name: "Complete", value: totals.complete, color: "#22c55e" }, { name: "Failed", value: tasks.filter((t) => t.state === "failed").length, color: "#ef4444" }]} />
					{view !== "graph" && <GraphView graph={graph.data} />}
					{view !== "timeline" && <GraphView graph={graph.data} />}
				</div>
				<div className="space-y-4">
					<ExportButtons matter={matter.data} />
					<ActivityFeed matterId={id} />
				</div>
			</div>

			{showAddTask && <AddTaskDialog matterId={id} onClose={() => setShowAddTask(false)} />}
			{depFor && (
				<AddDependencyDrawer
					matterId={id}
					task={depFor}
					tasks={(matter.data?.tasks as TaskWithDeps[]) ?? []}
					onClose={() => setDepFor(null)}
				/>
			)}
		</div>
	);
}


