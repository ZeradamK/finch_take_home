"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function Home() {
	const router = useRouter();
	
	useEffect(() => {
		router.replace("/dashboard");
	}, [router]);

	return (
		<div className="flex items-center justify-center min-h-screen">
			<div className="text-center">
				<h1 className="text-xl mb-4">Finch Task Controller</h1>
				<p>Redirecting to dashboard...</p>
			</div>
		</div>
	);
}
