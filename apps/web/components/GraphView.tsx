"use client";
import type { GraphResponse } from "../lib/types";
import { useMemo } from "react";

// I'll visualize the task dependency graph as layered DAG nodes so that
// legal teams can understand workflow structure and dependencies clearly.
export default function GraphView({ graph }: { graph: GraphResponse | undefined }) {
	if (!graph) return null;

	// Create a more visual DAG layout
	const layout = useMemo(() => {
		if (!graph.nodes.length) return { layers: [], maxWidth: 0 };

		// Basic topological sort to create layers
		const inDegree = new Map<string, number>();
		const adj = new Map<string, string[]>();
		
		// Initialize
		graph.nodes.forEach(n => {
			inDegree.set(n.id, 0);
			adj.set(n.id, []);
		});

		// Build adjacency and calculate in-degrees
		graph.edges.forEach(e => {
			adj.get(e.from)?.push(e.to);
			inDegree.set(e.to, (inDegree.get(e.to) || 0) + 1);
		});

		// Layer by layer processing
		const layers: string[][] = [];
		const processed = new Set<string>();
		
		while (processed.size < graph.nodes.length) {
			const currentLayer = [];
			for (const [nodeId, degree] of inDegree.entries()) {
				if (degree === 0 && !processed.has(nodeId)) {
					currentLayer.push(nodeId);
				}
			}
			
			if (currentLayer.length === 0) {
				// Handle cycles - just add remaining nodes
				const remaining = graph.nodes.filter(n => !processed.has(n.id));
				if (remaining.length > 0) {
					currentLayer.push(...remaining.map(n => n.id));
				}
			}

			layers.push(currentLayer);
			
			// Remove processed nodes and update degrees
			currentLayer.forEach(nodeId => {
				processed.add(nodeId);
				inDegree.delete(nodeId);
				adj.get(nodeId)?.forEach(neighbor => {
					inDegree.set(neighbor, (inDegree.get(neighbor) || 1) - 1);
				});
			});
		}

		return { layers, maxWidth: Math.max(...layers.map(l => l.length)) };
	}, [graph]);

	const nodeById = useMemo(() => {
		const map = new Map();
		graph.nodes.forEach(n => map.set(n.id, n));
		return map;
	}, [graph.nodes]);

	return (
		<div className="rounded-2xl bg-white/5 p-4">
			<div className="text-sm text-neutral-300 mb-4">Dependency Graph</div>
			
			{/* Layered DAG visualization */}
			<div className="space-y-6">
				{layout.layers.map((layer, layerIdx) => (
					<div key={layerIdx} className="flex justify-center">
						<div className="flex flex-wrap gap-3 justify-center max-w-full">
							{layer.map(nodeId => {
								const node = nodeById.get(nodeId);
								const hasOutgoing = graph.edges.some(e => e.from === nodeId);
								return (
									<div 
										key={nodeId}
										className={`px-3 py-2 rounded-lg text-center min-w-[120px] ${
											hasOutgoing ? 'bg-blue-600/20 border-blue-400/30' : 'bg-white/10'
										} border`}
									>
										<div className="text-sm font-medium">{short(node?.name)}</div>
									</div>
								);
							})}
						</div>
					</div>
				))}
			</div>

			{/* Arrows between layers */}
			{layout.layers.length > 1 && (
				<div className="mt-4 text-center text-neutral-400 text-sm">
					<div className="flex justify-center items-center gap-2">
						<span>Flow:</span>
						{layout.layers.map((_, idx) => (
							<span key={idx} className="flex items-center gap-1">
								Layer {idx + 1}
								{idx < layout.layers.length - 1 && <span className="text-lg">→</span>}
							</span>
						))}
					</div>
				</div>
			)}

			{/* Edge list for reference */}
			{graph.edges.length > 0 && (
				<details className="mt-4">
					<summary className="text-xs text-neutral-400 cursor-pointer">Dependencies ({graph.edges.length})</summary>
					<div className="mt-2 space-y-1 text-xs">
						{graph.edges.map((e, idx) => (
							<div key={idx} className="text-neutral-300">
								↳ {short(nodeById.get(e.from)?.name)} → {short(nodeById.get(e.to)?.name)}
							</div>
						))}
					</div>
				</details>
			)}
		</div>
	);
}

// I'll truncate long task names for compact display so that
// graph nodes remain readable in the visual layout.
function short(s?: string) {
	if (!s) return "?";
	return s.length > 20 ? s.slice(0, 20) + "…" : s;
}



