import { ENV } from "@/env.server";

/** Accepts and drops a file, so the upload screens work in development until #20 adds storage. */
export async function PUT(request: Request) {
  if (ENV.NODE_ENV !== "development") return new Response("Not found", { status: 404 });
  await request.arrayBuffer();
  return new Response(null, { status: 200 });
}
