import { createFileRoute } from "@tanstack/react-router";
import { useEffect } from "react";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "NARL Data Portal" },
      { name: "description", content: "NARL Data Portal — search, filter and visualize research records." },
      { property: "og:title", content: "NARL Data Portal" },
      { property: "og:description", content: "NARL Data Portal — search, filter and visualize research records." },
    ],
  }),
  component: Index,
});

function Index() {
  useEffect(() => {
    window.location.replace("/login.html");
  }, []);
  return (
    <div className="flex min-h-screen items-center justify-center bg-background">
      <p className="text-muted-foreground">Loading NARL Data Portal…</p>
    </div>
  );
}
