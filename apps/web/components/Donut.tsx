"use client";
import { Pie, PieChart, Cell, Tooltip, ResponsiveContainer } from "recharts";

// I'll render a donut chart showing task state distribution using Recharts so that
// we provide visual analytics for workflow composition.
export default function Donut({ data }: { data: { name: string; value: number; color: string }[] }) {
	return (
		<div className="rounded-2xl bg-white/5 p-4">
			<div className="text-sm text-neutral-300 mb-2">Task Distribution</div>
			<div className="w-full h-56">
				<ResponsiveContainer>
					<PieChart>
						<Pie data={data} dataKey="value" nameKey="name" innerRadius={50} outerRadius={70} paddingAngle={2}>
							{data.map((entry, index) => (
								<Cell key={`cell-${index}`} fill={entry.color} />
							))}
						</Pie>
						<Tooltip />
					</PieChart>
				</ResponsiveContainer>
			</div>
		</div>
	);
}




