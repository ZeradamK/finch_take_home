// Server-side proxy to backend API to avoid CORS in the browser.
// Calls to /api/* from the app router are forwarded to the FastAPI backend.

import { NextRequest } from "next/server";

const TARGET = process.env.API_PROXY_TARGET || "http://localhost:8000";

async function forward(req: NextRequest, { params }: { params: { path: string[] } }) {
	const pathname = params.path?.join("/") || "";
	const url = new URL(req.url);
	const search = url.search ? url.search : "";
	const targetUrl = `${TARGET}/api/${pathname}${search}`.replace(/\/+$/, "");
	
	console.log(`[PROXY] ${req.method} ${req.url} -> ${targetUrl}`);

	const headers = new Headers();
	req.headers.forEach((value, key) => {
		if (["host", "connection"].includes(key.toLowerCase())) return;
		headers.set(key, value);
	});

	const init: RequestInit = {
		method: req.method,
		headers,
		cache: "no-store",
		redirect: "manual",
	};

	if (!["GET", "HEAD"].includes(req.method)) {
		init.body = await req.arrayBuffer();
	}

	try {
		const resp = await fetch(targetUrl, init);
		console.log(`[PROXY] Response: ${resp.status} ${resp.statusText}`);
		
		const respHeaders = new Headers();
		resp.headers.forEach((value, key) => {
			respHeaders.set(key, value);
		});
		// Ensure same-origin; drop CORS headers from upstream
		respHeaders.delete("access-control-allow-origin");
		respHeaders.delete("access-control-allow-credentials");

		return new Response(resp.body, { status: resp.status, headers: respHeaders });
	} catch (error) {
		console.error(`[PROXY] Error: ${error}`);
		return new Response(JSON.stringify({ error: "Proxy failed", details: String(error) }), {
			status: 502,
			headers: { "Content-Type": "application/json" }
		});
	}
}

export const GET = forward;
export const POST = forward;
export const PUT = forward;
export const PATCH = forward;
export const DELETE = forward;
export const OPTIONS = forward;


