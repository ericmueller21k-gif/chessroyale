import base from "./playwright.config.ts";
const put = (u: any) => ({ ...u, launchOptions: { ...(u?.launchOptions ?? {}), executablePath: "/opt/pw-browsers/chromium" } });
export default { ...base, use: put(base.use), projects: base.projects!.map((p) => ({ ...p, ...(p.use?.launchOptions ? { use: put(p.use) } : {}) })) };
