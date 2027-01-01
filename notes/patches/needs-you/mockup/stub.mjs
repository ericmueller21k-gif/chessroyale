import { registerHooks } from "node:module";
registerHooks({ resolve(s, c, n) { return s.startsWith("cloudflare:") ? { url: "data:text/javascript,export class DurableObject{};export class WorkerEntrypoint{};export const env={};export const connect=()=>{}", shortCircuit: true } : n(s, c); } });
