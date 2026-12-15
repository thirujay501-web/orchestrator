import { createAuth } from "@orchestrator/backend/auth";

export const runtime = "nodejs";

const handler = (request: Request) => createAuth().handler(request);

export { handler as GET, handler as POST };
