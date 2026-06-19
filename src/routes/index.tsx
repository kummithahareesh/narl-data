import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/")({
  beforeLoad: () => {
    throw new Response(null, {
      status: 302,
      headers: { Location: "/login.html" },
    });
  },
});
