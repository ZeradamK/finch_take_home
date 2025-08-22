"""
I keep cycle detection and topo sort here. Edges are prerequisite→dependent.
I only consider task edges for topo and cycle checks per spec.
"""
from __future__ import annotations

from collections import defaultdict, deque
from typing import Dict, List, Set, Tuple

from sqlmodel import Session, select

# Support both relative and absolute imports
try:
    from ..models import Dependency, DependencyKind, Task
except ImportError:
    from models import Dependency, DependencyKind, Task  # type: ignore


# I'll load all tasks for a matter so that
# I can build the complete dependency graph.
def _load_tasks(session: Session, matter_id) -> List[Task]:
	return list(session.exec(select(Task).where(Task.matter_id == matter_id)))


# I'll load all dependencies for tasks in a matter via join so that
# I have the complete edge set for cycle detection and ordering.
def _load_dependencies(session: Session, matter_id) -> List[Dependency]:
	# join via tasks by matter
	task_ids = [t.id for t in _load_tasks(session, matter_id)]
	if not task_ids:
		return []
	return list(session.exec(select(Dependency).where(Dependency.task_id.in_(task_ids))))


# I'll build the graph adjacency list from dependencies so that
# I can perform cycle detection and topological sorting efficiently.
def build_adjacency(session: Session, matter_id, include_time_edges: bool = True) -> Dict:
	"""Build adjacency for dependencies as edges from prerequisite -> dependent task.

	If include_time_edges is False, only include DependencyKind.task edges.
	"""
	edges = defaultdict(list)
	for dep in _load_dependencies(session, matter_id):
		if dep.kind == DependencyKind.task and dep.depends_on_task_id:
			edges[dep.depends_on_task_id].append(dep.task_id)
		elif include_time_edges and dep.kind == DependencyKind.time and dep.base_task_id:
			edges[dep.base_task_id].append(dep.task_id)
	return edges


# I'll check if adding a new edge would create a cycle using DFS so that
# I can prevent workflow deadlocks and return the cycle path for user feedback.
def detect_cycle_with_edge(session: Session, matter_id, from_task_id, to_task_id, include_time_edges: bool = True) -> Tuple[bool, List]:
	"""Return (has_cycle, path) if adding edge from->to would introduce a cycle."""
	adj = build_adjacency(session, matter_id, include_time_edges=include_time_edges)
	adj[from_task_id].append(to_task_id)

	# Detect cycle using DFS
	visited: Set = set()
	stack: Set = set()
	path: List = []

	def dfs(node) -> bool:
		visited.add(node)
		stack.add(node)
		path.append(node)
		for nbr in adj.get(node, []):
			if nbr not in visited:
				if dfs(nbr):
					return True
			elif nbr in stack:
				path.append(nbr)
				return True
		path.pop()
		stack.remove(node)
		return False

	for node in list(adj.keys()) + [to_task_id, from_task_id]:
		if node not in visited:
			if dfs(node):
				# Build cycle subpath from first occurrence of repeated node
				cycle_start = path[-1]
				# Find first index of cycle_start in path
				try:
					idx = path.index(cycle_start)
				except ValueError:
					idx = 0
				return True, path[idx:]
	return False, []


# I'll compute topological order using only task edges so that
# the graph visualization shows logical workflow sequence without time complexity.
def topo_order_task_only(session: Session, matter_id) -> List:
	"""Return topological order considering only task dependencies.
	If multiple orders valid, returns a stable order based on insertion.
	"""
	tasks = _load_tasks(session, matter_id)
	id_list = [t.id for t in tasks]
	indegree = {tid: 0 for tid in id_list}
	adj = build_adjacency(session, matter_id, include_time_edges=False)
	for u, nbrs in adj.items():
		for v in nbrs:
			indegree[v] = indegree.get(v, 0) + 1

	q = deque([tid for tid in id_list if indegree.get(tid, 0) == 0])
	order = []
	while q:
		u = q.popleft()
		order.append(u)
		for v in adj.get(u, []):
			indegree[v] -= 1
			if indegree[v] == 0:
				q.append(v)

	# If not all nodes are in order, there is a cycle (in task edges); return partial anyway
	return order


