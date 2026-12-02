// A one-off look (Dec 2, the live-window flake): how a process is scheduled in CI's e2e container (Playwright's image, Docker's
// defaults, as e2e.yml's shard job). Its capabilities, cgroup, autogroup, and whether it may raise a priority. Runs on batch.yml.
import { execSync } from "node:child_process";
const sh = (c: string) => { try { return execSync(c, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim(); } catch (e) { return `ERR ${(e as { stderr?: string }).stderr ?? e}`.trim(); } };
const inside = [
  "grep -E 'Cap(Eff|Bnd)' /proc/self/status",
  "cat /proc/self/cgroup",
  "cat /proc/self/autogroup",
  "cat /proc/sys/kernel/sched_autogroup_enabled",
  "cat /sys/fs/cgroup/cgroup.controllers 2>&1; cat /sys/fs/cgroup/cpu.max /sys/fs/cgroup/cpu.weight 2>&1",
  "nproc; uname -r",
  "nice -n -10 sh -c 'echo nice now: $(nice)' 2>&1",
  "setsid sh -c 'cat /proc/self/autogroup; echo -10 > /proc/self/autogroup && echo autogroup set: $(cat /proc/self/autogroup)' 2>&1",
].join("; echo ---; ");
console.log("== host runner ==");
console.log(sh("uname -r; nproc; cat /proc/sys/kernel/sched_autogroup_enabled; cat /proc/self/cgroup; stat -fc %T /sys/fs/cgroup"));
console.log("== Playwright's image, Docker defaults (as e2e.yml's shard) ==");
console.log(sh(`docker run --rm --ipc=host mcr.microsoft.com/playwright:v1.56.1-noble bash -c "${inside.replace(/"/g, '\\"')}"`));
console.log("== with --cap-add=SYS_NICE ==");
console.log(sh(`docker run --rm --ipc=host --cap-add=SYS_NICE mcr.microsoft.com/playwright:v1.56.1-noble bash -c "${inside.replace(/"/g, '\\"')}"`));
