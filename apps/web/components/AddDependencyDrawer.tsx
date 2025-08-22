"use client";
import { useMemo, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { TasksAPI } from "../lib/api";
import type { TaskWithDeps } from "../lib/types";
import toast from "react-hot-toast";

// I'll handle adding task or time dependencies via a side drawer so that
// we can show cycle errors and validate wait times for legal workflows.
export default function AddDependencyDrawer({ matterId, task, tasks, onClose }: { matterId: string; task: TaskWithDeps; tasks: TaskWithDeps[]; onClose: () => void }) {
	const [tab, setTab] = useState<"task" | "time">("task");
	const [selectedTask, setSelectedTask] = useState<string>("");
	const [baseTask, setBaseTask] = useState<string>("");
	const [days, setDays] = useState<number>(14);
	const [unit, setUnit] = useState<"days" | "weeks">("days");
	const qc = useQueryClient();

	const options = useMemo(() => tasks.filter((t) => t.id !== task.id), [tasks, task.id]);

	const addTaskDep = useMutation({
		mutationFn: () => TasksAPI.addTaskDep(matterId, task.id, selectedTask),
		onSuccess: () => {
			toast.success("Dependency added");
			qc.invalidateQueries({ queryKey: ["matter", matterId] });
			qc.invalidateQueries({ queryKey: ["events", "global"] }); // Refresh global events
			onClose();
		},
		onError: async (e: any) => {
			let msg = e?.message ?? "Failed to add dependency";
			try {
				const j = JSON.parse(msg);
				if (j?.error === "CYCLE" && j.details?.path) {
					const idToName = new Map(tasks.map((t) => [t.id, t.name] as const));
					const names = (j.details.path as string[]).map((id) => idToName.get(id) ?? id);
					msg = `This would create a loop: ${names.join(" → ")}`;
				}
			} catch {}
			toast.error(msg);
		},
	});

	const addTimeDep = useMutation({
		mutationFn: () => {
			const amtDays = unit === "weeks" ? days * 7 : days;
			return TasksAPI.addTimeDep(matterId, task.id, baseTask, amtDays * 24 * 3600);
		},
		onSuccess: () => {
			toast.success("Time dependency added");
			qc.invalidateQueries({ queryKey: ["matter", matterId] });
			qc.invalidateQueries({ queryKey: ["events", "global"] }); // Refresh global events
			onClose();
		},
		onError: (e: any) => toast.error(e?.message ?? "Failed to add time dependency"),
	});

	return (
		<div className="fixed inset-0 bg-black/60 flex">
			<div className="ml-auto h-full w-full max-w-md bg-neutral-900 p-6 overflow-y-auto">
				<div className="flex items-center justify-between mb-4">
					<h2 className="text-lg font-semibold">Add Dependency for “{task.name}”</h2>
					<button className="px-2 py-1 bg-white/10 rounded" onClick={onClose}>Close</button>
				</div>
				<div className="flex gap-2 mb-4">
					<button className={`px-3 py-1 rounded ${tab === "task" ? "bg-white/20" : "bg-white/10"}`} onClick={() => setTab("task")}>Task</button>
					<button className={`px-3 py-1 rounded ${tab === "time" ? "bg-white/20" : "bg-white/10"}`} onClick={() => setTab("time")}>Time</button>
				</div>

				{tab === "task" ? (
					<div>
						<label className="text-sm block mb-2">Depends on task</label>
						<select className="w-full bg-neutral-800 rounded px-3 py-2 mb-4" value={selectedTask} onChange={(e) => setSelectedTask(e.target.value)}>
							<option value="">Select task</option>
							{options.map((t) => (
								<option key={t.id} value={t.id}>{t.name}</option>
							))}
						</select>
						<div className="flex justify-end">
							<button className="px-3 py-2 rounded bg-blue-600 disabled:opacity-50" disabled={!selectedTask} onClick={() => addTaskDep.mutate()}>Add</button>
						</div>
					</div>
				) : (
					<div>
						<label className="text-sm block mb-2">Base task</label>
						<select className="w-full bg-neutral-800 rounded px-3 py-2 mb-4" value={baseTask} onChange={(e) => setBaseTask(e.target.value)}>
							<option value="">Select task</option>
							{options.map((t) => (
								<option key={t.id} value={t.id}>{t.name}</option>
							))}
						</select>
						<label className="text-sm block mb-2">Wait</label>
						<div className="flex gap-2 mb-4">
							<input type="number" min={0} className="flex-1 bg-neutral-800 rounded px-3 py-2" value={days} onChange={(e) => setDays(Number(e.target.value))} />
							<select className="bg-neutral-800 rounded px-3 py-2" value={unit} onChange={(e) => setUnit(e.target.value as any)}>
								<option value="days">days</option>
								<option value="weeks">weeks</option>
							</select>
						</div>
						<div className="flex justify-end">
							<button className="px-3 py-2 rounded bg-blue-600 disabled:opacity-50" disabled={!baseTask} onClick={() => addTimeDep.mutate()}>Add</button>
						</div>
					</div>
				)}
			</div>
		</div>
	);
}


