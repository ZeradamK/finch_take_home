"use client";
import "./almeria.css";
import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { EventsAPI, MattersAPI } from "../../lib/api";
import type { EventRead, EventWithMatter, MatterDetail, MatterListItem } from "../../lib/types";
import toast from "react-hot-toast";

// I'll render the main dashboard with matter overview, creation form, and activity feed so that
// legal teams get a polished interface using the Almeria design system.
export default function Dashboard() {
	const qc = useQueryClient();
	const router = useRouter();
	const [search, setSearch] = useState("");
	const [scope, setScope] = useState("All");

	const matters = useQuery({ queryKey: ["matters"], queryFn: MattersAPI.list });
	const items = matters.data ?? [];
	
	// I'll prevent hydration mismatches by ensuring client and server render the same initial state
	const [isHydrated, setIsHydrated] = useState(false);
	useEffect(() => {
		setIsHydrated(true);
	}, []);

	const [activeMatterId, setActiveMatterId] = useState<string | null>(null);
	useEffect(() => {
		if (!activeMatterId && items.length > 0) setActiveMatterId(items[0].id);
	}, [items, activeMatterId]);

	// I'll fetch global events and enrich them with matter names so that
	// the dashboard shows comprehensive activity across all matters.
	const allEvents = useQuery({
		queryKey: ["events", "global"],
		queryFn: EventsAPI.listAll,
		refetchInterval: 5000, // Auto-refresh every 5 seconds
	});

	// I'll combine events with matter names for better context display
	const enrichedEvents = useMemo((): EventWithMatter[] => {
		if (!allEvents.data || !matters.data) return [];
		
		const matterMap = new Map(matters.data.map(m => [m.id, m.name]));
		
		return allEvents.data.map(event => ({
			...event,
			matter_name: matterMap.get(event.matter_id) || "Unknown Matter"
		}));
	}, [allEvents.data, matters.data]);

	const createMatter = useMutation<MatterDetail, any, string>({
		mutationFn: (n: string) => MattersAPI.create(n),
		onSuccess: (m) => {
			qc.invalidateQueries({ queryKey: ["matters"] });
			qc.invalidateQueries({ queryKey: ["events", "global"] }); // Refresh global events
			toast.success("Matter created");
			setActiveMatterId(m.id);
			router.push(`/matters/${m.id}`);
		},
		onError: (e: any) => {
			try {
				const j = JSON.parse(e?.message ?? "{}");
				toast.error(j?.message ?? "Failed to create matter");
			} catch {
				toast.error(e?.message ?? "Failed to create matter");
			}
		},
	});

	const filtered = useMemo(() => {
		const q = search.trim().toLowerCase();
		return q ? items.filter((m) => m.name.toLowerCase().includes(q)) : items;
	}, [items, search]);

	// I'll create a scroll function to navigate to recent activities section
	const scrollToActivities = () => {
		const activitiesSection = document.getElementById('recent-activities');
		if (activitiesSection) {
			activitiesSection.scrollIntoView({ behavior: 'smooth' });
		}
	};

	return (
		<div className="app responsive-wrapper">
			<header className="app-header">
				<div className="app-header-logo">
					<div className="logo">
						<span className="logo-icon">
							<img src="https://assets.codepen.io/285131/almeria-logo.svg" />
						</span>
						<h1 className="logo-title">
							<span>Finch</span>
							<span>Task Controller</span>
						</h1>
					</div>
				</div>
				<div className="app-header-navigation">
					<div className="tabs">
						<Link href="/">Overview</Link>
						<a className="active">Matters</a>
						<Link href="/matters/[id]" as={activeMatterId ? `/matters/${activeMatterId}` : "#"}>Detail</Link>
						<a>Graph</a>
						<a onClick={scrollToActivities} style={{ cursor: 'pointer' }}>Timeline</a>
						<a>Activity</a>
					</div>
				</div>
				<div className="app-header-actions">
					<button className="user-profile">
						<span>Profile</span>
						<span>
							<i className="fa fa-user-circle"></i>
						</span>
					</button>
					<div className="app-header-actions-buttons">
						<button className="icon-button large">
							<i className="ph-magnifying-glass"></i>
						</button>
						<button className="icon-button large">
							<i className="ph-bell"></i>
						</button>
					</div>
				</div>
				<div className="app-header-mobile">
					<button className="icon-button large">
						<i className="ph-list"></i>
					</button>
				</div>
			</header>

			<div className="app-body">
				<div className="app-body-navigation">
					<nav className="navigation">
						<a>
							<i className="ph-browsers"></i>
							<span>Dashboard</span>
						</a>
						<a>
							<i className="ph-check-square"></i>
							<span>Matters</span>
						</a>
						<a>
							<i className="ph-swap"></i>
							<span>Tasks</span>
						</a>
						<a>
							<i className="ph-file-text"></i>
							<span>Exports</span>
						</a>
					</nav>
					<footer className="footer">
						<h1>Finch<small>©</small></h1>
						<div>
							Finch ©<br />
							All Rights Reserved
						</div>
					</footer>
				</div>

				<div className="app-body-main-content">
					<section className="service-section">
						<h2>Matters</h2>
						<div className="service-section-header">
							<div className="search-field">
								<i className="ph-magnifying-glass"></i>
								<input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search matter name" />
							</div>
							<div className="dropdown-field">
								<select value={scope} onChange={(e) => setScope(e.target.value)}>
									<option>All</option>
									<option>Recent</option>
								</select>
								<i className="ph-caret-down"></i>
							</div>
							<button className="flat-button" onClick={() => {
								matters.refetch();
								allEvents.refetch();
							}}>Refresh</button>
						</div>
						<div className="mobile-only"><button className="flat-button">Toggle search</button></div>

						<div className="tiles">
							{isHydrated && filtered.slice(0, 3).map((m, idx) => (
								<article key={m.id} className="tile">
									<div className="tile-header">
										<i className={idx === 0 ? "ph-lightning-light" : idx === 1 ? "ph-fire-simple-light" : "ph-file-light"}></i>
										<h3>
											<span>{m.name}</span>
											<span>{new Date(m.created_at).toLocaleDateString()}</span>
										</h3>
									</div>
									<Link href={`/matters/${m.id}`}>
										<span>Open matter</span>
										<span className="icon-button"><i className="ph-caret-right-bold"></i></span>
									</Link>
								</article>
							))}
						</div>
						<div className="service-section-footer">
							<p>Manage matters, tasks, and dependencies in one place.</p>
						</div>
					</section>

					<section id="recent-activities" className="transfer-section">
						<div className="transfer-section-header">
							<h2>Latest activity</h2>
							<div className="filter-options">
								<p>Recent Activity</p>
							</div>
						</div>
						<div className="transfers">
							{isHydrated && enrichedEvents.slice(0, 10).map((e) => {
								// I'll create activity icons based on event type for visual clarity
								const getActivityIcon = (kind: string) => {
									switch (kind) {
										case 'matter_created': return 'fa fa-plus-circle';
										case 'task_created': return 'fa fa-tasks';
										case 'task_completed': return 'fa fa-check-circle';
										case 'dependency_added': return 'fa fa-link';
										case 'task_triggered': return 'fa fa-play-circle';
										default: return 'fa fa-info-circle';
									}
								};

								// I'll format relative time for better UX
								const getRelativeTime = (timestamp: string) => {
									const now = new Date();
									const eventTime = new Date(timestamp);
									const diff = now.getTime() - eventTime.getTime();
									const minutes = Math.floor(diff / 60000);
									const hours = Math.floor(diff / 3600000);
									const days = Math.floor(diff / 86400000);
									
									if (days > 0) return `${days}d ago`;
									if (hours > 0) return `${hours}h ago`;
									if (minutes > 0) return `${minutes}m ago`;
									return 'Just now';
								};

								return (
									<div key={e.id} className="transfer">
										<div className="transfer-logo">
											<i className={getActivityIcon(e.kind)} style={{ fontSize: '24px', color: '#4F46E5' }}></i>
										</div>
										<dl className="transfer-details">
											<div>
												<dt>{e.matter_name}</dt>
												<dd>Matter</dd>
											</div>
											<div>
												<dt>{e.message}</dt>
												<dd>{e.kind.replace('_', ' ').toUpperCase()}</dd>
											</div>
											<div>
												<dt>{getRelativeTime(e.ts)}</dt>
												<dd>Activity</dd>
											</div>
										</dl>
										<div className="transfer-number">
											<Link href={`/matters/${e.matter_id}`}>
												<i className="fa fa-external-link-alt" style={{ fontSize: '14px', opacity: 0.7 }}></i>
											</Link>
										</div>
									</div>
								);
							})}
							{isHydrated && enrichedEvents.length === 0 && <div className="transfer">No recent activity</div>}
						</div>
					</section>
				</div>

				<div className="app-body-sidebar">
					<section className="payment-section">
						<h2>New Matter</h2>
						<div className="payment-section-header">
							<p>Enter a name and create</p>
						</div>
						<div className="faq">
							<p>Matter name</p>
							<div>
								<label>Name</label>
								<input type="text" placeholder="Type here" value={search} onChange={(e) => setSearch(e.target.value)} />
							</div>
						</div>
						<div className="payment-section-footer">
							<button className="save-button" onClick={() => { if (search.trim()) createMatter.mutate(search.trim()); }}>Save</button>
							<button className="settings-button"><i className="ph-gear"></i><span>More settings</span></button>
						</div>

						<h2 style={{ marginTop: "2rem" }}>Matters</h2>
						<div className="payments">
							{items.slice(0, 3).map((m, idx) => (
								<div key={m.id} className="payment">
									<div className={`card ${idx === 0 ? "green" : idx === 1 ? "olive" : "gray"}`}>
										<span>{new Date(m.created_at).toLocaleDateString()}</span>
										<span>•••• {m.id.slice(0,4)}</span>
									</div>
									<div className="payment-details">
										<h3>{m.name}</h3>
										<div>
											<span>{m.complete}/{m.pending + m.complete + m.failed}</span>
											<button className="icon-button" onClick={() => router.push(`/matters/${m.id}`)}><i className="ph-caret-right-bold"></i></button>
										</div>
									</div>
								</div>
							))}
						</div>
					</section>
				</div>
			</div>
		</div>
	);
}



