import { SUPPORT_CODE_LINE } from "@chessroyale/core";

/** The support code under a closed or banned account's line, selectable to copy (support-code.ts). Nothing without one. */
export function SupportCode({ code }: { code: string | null }) {
  return code ? (
    <p class="support-code">
      {SUPPORT_CODE_LINE} <strong>{code}</strong>
    </p>
  ) : null;
}
