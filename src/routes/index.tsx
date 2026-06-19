import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [{ title: "NARL Data Portal" }],
    scripts: [{ children: `window.location.replace("/login.html");` }],
  }),
  component: () => null,
});
