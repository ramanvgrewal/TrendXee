import { createFileRoute, redirect } from "@tanstack/react-router";

/** No separate lanes page: the lanes live in the menus, the search box and the home page's lanes section. */
export const Route = createFileRoute("/lanes")({
  beforeLoad: () => {
    throw redirect({ to: "/", hash: "lanes", statusCode: 301 });
  },
});
