"use client";
import type { MatterDetail } from "../lib/types";

// I'll provide CSV and JSON export functionality for matter data so that
// legal teams can handle compliance and external reporting requirements.
export default function ExportButtons({ matter }: { matter: MatterDetail | undefined }) {
	// I'll trigger browser downloads by creating temporary blob URLs so that
	// we can export data without server-side file handling.
	function download(content: string, filename: string, type: string) {
		const blob = new Blob([content], { type });
		const url = URL.createObjectURL(blob);
		const a = document.createElement("a");
		a.href = url;
		a.download = filename;
		a.click();
		URL.revokeObjectURL(url);
	}

	// I'll export the complete matter structure as formatted JSON so that
	// we preserve all data relationships for external analysis.
	function exportJSON() {
		if (!matter) return;
		download(JSON.stringify(matter, null, 2), `${matter.name}-export.json`, "application/json");
	}

	// I'll flatten task and dependency data into CSV format so that
	// we enable spreadsheet analysis and external reporting.
	function exportCSV() {
		if (!matter) return;
		const rows: string[] = ["task_id,task_name,state,completed_at,dep_kind,depends_on,base_task,wait_seconds"]; 
		for (const t of matter.tasks) {
			if (t.dependencies.length === 0) rows.push(`${t.id},"${t.name}",${t.state},${t.completed_at ?? ""},,,,`);
			for (const d of t.dependencies) {
				rows.push(`${t.id},"${t.name}",${t.state},${t.completed_at ?? ""},${d.kind},${d.depends_on_task_id ?? ""},${d.base_task_id ?? ""},${d.wait_seconds ?? ""}`);
			}
		}
		download(rows.join("\n"), `${matter.name}-export.csv`, "text/csv");
	}

	return (
		<div className="flex gap-2">
			<button className="px-3 py-1 rounded bg-white/10" onClick={exportCSV}>Export CSV</button>
			<button className="px-3 py-1 rounded bg-white/10" onClick={exportJSON}>Export JSON</button>
		</div>
	);
}




