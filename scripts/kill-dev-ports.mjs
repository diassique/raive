// Cross-platform "kill anything listening on dev ports" helper.
// Runs from `pnpm kill:dev`.
import { execSync } from "node:child_process";

const PORTS = [3000, 4000];
const isWindows = process.platform === "win32";

let killed = 0;

for (const port of PORTS) {
  const pids = findListenerPids(port);
  if (pids.length === 0) {
    console.log(`:${port} — clear`);
    continue;
  }
  for (const pid of pids) {
    try {
      if (isWindows) {
        execSync(`taskkill /F /PID ${pid}`, { stdio: "ignore" });
      } else {
        execSync(`kill -9 ${pid}`, { stdio: "ignore" });
      }
      console.log(`:${port} — killed PID ${pid}`);
      killed++;
    } catch (err) {
      console.error(`:${port} — failed to kill PID ${pid}: ${(err).message ?? err}`);
    }
  }
}

console.log(killed === 0 ? "nothing to do" : `done (${killed} process${killed > 1 ? "es" : ""})`);

function findListenerPids(port) {
  try {
    if (isWindows) {
      const out = execSync(`netstat -ano -p tcp`, { encoding: "utf8" });
      const pids = new Set();
      for (const line of out.split(/\r?\n/)) {
        if (!line.includes("LISTENING")) continue;
        if (!line.includes(`:${port} `)) continue;
        const parts = line.trim().split(/\s+/);
        const pid = parts[parts.length - 1];
        if (/^\d+$/.test(pid)) pids.add(pid);
      }
      return [...pids];
    }
    const out = execSync(`lsof -ti tcp:${port}`, { encoding: "utf8" });
    return out
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean);
  } catch {
    // No listeners → command exits non-zero on some shells; treat as empty.
    return [];
  }
}
