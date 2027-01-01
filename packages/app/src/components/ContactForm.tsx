import { CONTACT_FORM, type ContactTopic } from "@chessroyale/core";
import { useState } from "preact/hooks";
import { accountUnknown } from "../account.ts";
import { lang, t, type Key } from "../i18n/index.ts";
import { fromServer } from "../i18n/server-line.ts";
import { useAccount } from "../screens/Profile.tsx";
import { Fit } from "./Fit.tsx";
import { FdButton } from "./FrontDoor.tsx";

const TOPIC: Record<ContactTopic, Key> = {
  purchase: "handbook.topicPurchase",
  account: "handbook.topicAccount",
  fairplay: "handbook.topicFairplay",
  privacy: "handbook.topicPrivacy",
  family: "handbook.topicFamily",
  other: "handbook.topicOther",
};

/** Sends a message to us (server contact.ts): null once it's in, else the line that says why it isn't. */
async function send(body: { topic: ContactTopic; message: string; email?: string }): Promise<string | null> {
  try {
    const res = await fetch("/api/contact", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...body, lang: lang() }) });
    if (res.ok) return null;
    const b = (await res.json().catch(() => ({}))) as { message?: string };
    return fromServer(b.message) ?? t("handbook.askNotSent");
  } catch {
    return t("handbook.askOffline");
  }
}

/**
 * The form at /contact (the Handbook's Contact section; docs/decisions/2026-12-31-contact-form.md): a topic, a message and Send, with one line
 * under it. Signed out, or with no confirmed email, it asks for an address too. What was typed stays until it's sent.
 */
export function ContactForm() {
  const user = useAccount().profile?.user;
  const [topic, setTopic] = useState<ContactTopic | null>(null);
  const [message, setMessage] = useState("");
  const [email, setEmail] = useState("");
  const [sending, setSending] = useState(false);
  const [said, setSaid] = useState<{ ok: boolean; line: string } | null>(null);
  const unknown = accountUnknown();
  const asks = !unknown && !user?.email;
  const written = !!message.trim() && (!asks || !!email.trim());
  const line = said ?? (written && !topic ? { ok: false, line: t("handbook.askTopic") } : null);
  const typed = (set: (v: string) => void) => (e: { currentTarget: { value: string } }) => {
    setSaid(null);
    set(e.currentTarget.value);
  };
  return (
    <div class="contact-form">
      <div class="fd-seg" role="radiogroup" aria-label={t("handbook.topic")}>
        {CONTACT_FORM.topics.map(({ id }) => (
          <button
            type="button"
            role="radio"
            key={id}
            aria-checked={id === topic}
            class={id === topic ? "on" : ""}
            onClick={() => {
              setSaid(null);
              setTopic(id);
            }}
          >
            <Fit k={TOPIC[id]} />
          </button>
        ))}
      </div>
      {asks && <input class="fp-appeal" type="email" autocomplete="email" autocapitalize="none" spellcheck={false} maxLength={254} aria-label={t("handbook.askEmail")} placeholder={t("handbook.askEmail")} value={email} onInput={typed(setEmail)} />}
      <textarea class="fp-appeal" rows={5} maxLength={CONTACT_FORM.maxText} aria-label={t("handbook.askMessage")} placeholder={t("handbook.askMessage")} value={message} onInput={typed(setMessage)} />
      <FdButton
        primary
        disabled={sending || unknown || !topic || !written}
        onClick={() => {
          setSending(true);
          void send({ topic: topic!, message, ...(asks ? { email } : {}) }).then((why) => {
            setSending(false);
            setSaid({ ok: !why, line: why ?? t("handbook.askSent") });
            if (!why) setMessage("");
          });
        }}
      >
        {t(sending ? "handbook.askSending" : "handbook.askSend")}
      </FdButton>
      <p class={`fd-sub contact-line${line?.ok ? " ok" : ""}`} role="status">
        {line?.line}
      </p>
    </div>
  );
}
