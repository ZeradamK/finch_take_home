"use client";
import type { MatterDetail } from "../lib/types";
import { useMemo } from "react";

// I'll render a compact timeline view of task progress over time so that
// we show creation and completion spans for visual project tracking.
export default function TimelineMini({ matter }: { matter: MatterDetail | undefined }) {
	if (!matter) return null;
	
	const timelineData = useMemo(() => {
		if (!matter.tasks.length) return { tasks: [], startDate: new Date(), endDate: new Date(), totalDays: 0 };
		
		const sortedTasks = [...matter.tasks].sort((a, b) => a.created_at.localeCompare(b.created_at));
		const startDate = new Date(sortedTasks[0].created_at);
		const now = new Date();
		
		// Calculate end date based on latest completion or creation
		const latestDate = sortedTasks.reduce((latest, task) => {
			const taskDate = task.completed_at ? new Date(task.completed_at) : new Date(task.created_at);
			return taskDate > latest ? taskDate : latest;
		}, startDate);
		
		const endDate = latestDate > now ? latestDate : now;
		const totalDays = Math.max(1, Math.ceil((endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24)));
		
		return { tasks: sortedTasks, startDate, endDate, totalDays };
	}, [matter.tasks]);

	const getTaskPosition = (taskDate: Date) => {
		const dayOffset = Math.floor((taskDate.getTime() - timelineData.startDate.getTime()) / (1000 * 60 * 60 * 24));
		return Math.max(0, Math.min(100, (dayOffset / timelineData.totalDays) * 100));
	};

	const getTaskDuration = (task: any) => {
		if (!task.completed_at) return 10; // Default width for incomplete tasks
		const start = new Date(task.created_at);
		const end = new Date(task.completed_at);
		const durationDays = Math.max(1, Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)));
		return Math.max(5, (durationDays / timelineData.totalDays) * 100);
	};

	return (
		<div className="rounded-2xl bg-white/5 p-4">
			<div className="text-sm text-neutral-300 mb-4">Timeline (Gantt-style)</div>
			
			{/* Time axis */}
			<div className="mb-3 text-xs text-neutral-400">
				<div className="flex justify-between">
					<span>{timelineData.startDate.toLocaleDateString()}</span>
					<span>Now</span>
					<span>{timelineData.endDate.toLocaleDateString()}</span>
				</div>
				<div className="mt-1 h-px bg-white/20" />
			</div>

			{/* Task bars */}
			<div className="space-y-3">
				{timelineData.tasks.map((task) => {
					const startPos = getTaskPosition(new Date(task.created_at));
					const width = getTaskDuration(task);
					const isComplete = task.state === "complete";
					const isPending = task.state === "pending";
					const isFailed = task.state === "failed";
					
					return (
						<div key={task.id} className="relative">
							{/* Task name */}
							<div className="text-xs text-neutral-300 mb-1 truncate">
								{task.name}
							</div>
							
							{/* Timeline track */}
							<div className="relative h-4 bg-white/10 rounded">
								{/* Task bar */}
								<div 
									className={`absolute h-full rounded transition-all ${
										isComplete ? 'bg-green-500' : 
										isFailed ? 'bg-red-500' : 
										'bg-yellow-500'
									}`}
									style={{ 
										left: `${startPos}%`, 
										width: `${width}%`,
										minWidth: '20px'
									}}
								/>
								
								{/* Dependencies indicator */}
								{task.dependencies.length > 0 && (
									<div 
										className="absolute top-0 w-1 h-full bg-blue-400 rounded-l"
										style={{ left: `${startPos}%` }}
										title={`${task.dependencies.length} dependencies`}
									/>
								)}
								
								{/* Blockers indicator */}
								{task.blockers?.length > 0 && (
									<div 
										className="absolute top-0 right-0 w-1 h-full bg-red-400 rounded-r"
										style={{ left: `${startPos + width - 1}%` }}
										title={`${task.blockers.length} blockers`}
									/>
								)}
							</div>
							
							{/* Status and timing info */}
							<div className="flex justify-between text-xs text-neutral-400 mt-1">
								<span className={`${
									isComplete ? 'text-green-400' : 
									isFailed ? 'text-red-400' : 
									'text-yellow-400'
								}`}>
									{task.state}
								</span>
								{task.completed_at && (
									<span>{new Date(task.completed_at).toLocaleDateString()}</span>
								)}
							</div>
						</div>
					);
				})}
			</div>

			{/* Legend */}
			<div className="mt-4 pt-3 border-t border-white/10">
				<div className="flex flex-wrap gap-4 text-xs text-neutral-400">
					<div className="flex items-center gap-1">
						<div className="w-3 h-2 bg-green-500 rounded" />
						<span>Complete</span>
					</div>
					<div className="flex items-center gap-1">
						<div className="w-3 h-2 bg-yellow-500 rounded" />
						<span>Pending</span>
					</div>
					<div className="flex items-center gap-1">
						<div className="w-3 h-2 bg-red-500 rounded" />
						<span>Failed</span>
					</div>
					<div className="flex items-center gap-1">
						<div className="w-1 h-2 bg-blue-400 rounded" />
						<span>Has deps</span>
					</div>
				</div>
			</div>
		</div>
	);
}



