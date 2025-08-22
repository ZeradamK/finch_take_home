"use client";
import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { TasksAPI } from "../lib/api";
import toast from "react-hot-toast";

// I'll show a modal to create new tasks within a matter so that
// we validate uniqueness and refresh the UI on successful creation.
export default function AddTaskDialog({ matterId, onClose }: { matterId: string; onClose: () => void }) {
	const [name, setName] = useState("");
	const qc = useQueryClient();
	const create = useMutation({
		mutationFn: () => TasksAPI.create(matterId, name),
		onSuccess: () => {
			toast.success("Task added");
			qc.invalidateQueries({ queryKey: ["matter", matterId] });
			qc.invalidateQueries({ queryKey: ["events", "global"] }); // Refresh global events
			onClose();
		},
		onError: (e: any) => toast.error(e?.message ?? "Failed to add task"),
	});
	return (
		<div className="fixed inset-0 bg-black/60 flex items-center justify-center">
			<div className="bg-neutral-900 rounded-2xl p-6 w-full max-w-md">
				<h2 className="text-lg font-semibold mb-4">Add Task</h2>
				<input className="w-full bg-neutral-800 rounded px-3 py-2 mb-4" placeholder="Task name" value={name} onChange={(e) => setName(e.target.value)} />
				<div className="flex justify-end gap-2">
					<button className="px-3 py-2 rounded bg-white/10" onClick={onClose}>Cancel</button>
					<button className="px-3 py-2 rounded bg-blue-600" disabled={!name.trim()} onClick={() => create.mutate()}>Add</button>
				</div>
			</div>
		</div>
	);
}




