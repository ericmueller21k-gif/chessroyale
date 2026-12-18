# A failure a rerun cleared still shows (Dec 14, 2026)

The starved-runner study (Dec 14) found town-street-render.spec.ts:515 failing both tries twice on Dec 14, each cleared by "Re-run
failed jobs", which replaces the shard's `e2e-summary-N`: main's summary showed green with no record. Now a failed shard also keeps
`e2e-failed-N-aK`, and a rerun's summary lists those failures under their own heading. Reporting only: the result is unchanged
(a stricter rule, a rerun-cleared failure turning main red, would change a quality gate: Eric's call, not made here).
