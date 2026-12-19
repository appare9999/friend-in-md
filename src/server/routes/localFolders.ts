import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { openDirectoryInFileManager, resolveExistingDirectory } from "../lib/localFolder.js";
import { log } from "../lib/log.js";
import type { LocalFolderCheckResponse } from "../../shared/types.js";

const MAX_CHECK_PATHS = 200;
const LOCAL_HOSTNAMES = new Set(["127.0.0.1", "localhost", "[::1]"]);

// These routes reach outside the vault and launch a program, so any web page
// the user has open must not be able to trigger them. Requiring a JSON body
// forces a CORS preflight for cross-origin fetches (a plain form or no-cors
// fetch can only send text/plain or form bodies), and the Origin check stops
// both cross-site requests and DNS-rebinding pages posing as 127.0.0.1.
function rejectUnlessLocalPage(req: FastifyRequest, reply: FastifyReply): boolean {
  if (!(req.headers["content-type"] ?? "").startsWith("application/json")) {
    reply.code(415).send({ error: "Content-Type must be application/json" });
    return true;
  }
  if (req.headers["sec-fetch-site"] === "cross-site") {
    reply.code(403).send({ error: "Cross-site requests are not allowed" });
    return true;
  }
  const origin = req.headers.origin;
  if (origin !== undefined) {
    let hostname: string;
    try {
      hostname = new URL(origin).hostname;
    } catch {
      hostname = "";
    }
    if (!LOCAL_HOSTNAMES.has(hostname)) {
      reply.code(403).send({ error: "Requests must come from the friend-in-md page" });
      return true;
    }
  }
  return false;
}

export function registerLocalFolderRoutes(app: FastifyInstance): void {
  app.post<{ Body: { paths?: unknown } }>("/api/local-folders/check", async (req, reply) => {
    if (rejectUnlessLocalPage(req, reply)) return;
    const paths = req.body?.paths;
    if (!Array.isArray(paths) || paths.length > MAX_CHECK_PATHS || !paths.every((p) => typeof p === "string")) {
      return reply.code(400).send({ error: `paths must be an array of at most ${MAX_CHECK_PATHS} strings` });
    }

    const resolved = await Promise.all(paths.map((p: string) => resolveExistingDirectory(p)));
    return { existing: paths.filter((_p, i) => resolved[i] !== null) } satisfies LocalFolderCheckResponse;
  });

  app.post<{ Body: { path?: unknown } }>("/api/local-folders/open", async (req, reply) => {
    if (rejectUnlessLocalPage(req, reply)) return;
    const raw = req.body?.path;
    if (typeof raw !== "string") return reply.code(400).send({ error: "path must be a string" });

    const dir = await resolveExistingDirectory(raw);
    if (!dir) return reply.code(404).send({ error: "Folder not found" });

    try {
      await openDirectoryInFileManager(dir);
    } catch (err) {
      return reply.code(500).send({ error: `Could not open folder: ${(err as Error).message}` });
    }
    log(`📂 Opened folder ${dir}`);
    return reply.code(204).send();
  });
}
