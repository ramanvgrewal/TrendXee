import { createFileRoute, redirect } from "@tanstack/react-router";

/** Lanes gave way to brands. The server answers /lanes with a 301; this covers links followed inside the app. */
export const Route = createFileRoute("/lanes")({
  beforeLoad: () => {
    throw redirect({ to: "/brands", statusCode: 301 });
  },
});
