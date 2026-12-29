import { t } from "../i18n/index.ts";

/** The support code under a closed or banned account's line, selectable to copy (support-code.ts). Nothing without one. */
export function SupportCode({ code }: { code: string | null }) {
  return code ? (
    <p class="support-code">
      {t("signin.closed.code")} <strong>{code}</strong>
    </p>
  ) : null;
}
