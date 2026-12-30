import { PAYMENTS } from "@chessroyale/core";
import { deviceNow } from "./device-time.ts";

/**
 * Stripe's payment form in a window over the game (Eric, Dec 30: "Ideally, it doesn't close out of their game"; screens/Coins.tsx
 * StripeCheckout): Stripe's embedded Checkout, all of it in Stripe's own frames, so no card number ever touches this page.
 * The script loads when a checkout opens, never before. It's v3 and `initEmbeddedCheckout` because the server speaks the API version of
 * that time (stripe.ts STRIPE_VERSION; docs.stripe.com/sdks/stripejs-versioning): move the two together. A script that doesn't load, or a
 * form that doesn't open, in PAYMENTS.stripeWaitMs: the checkout is Stripe's own page, as with no publishable key.
 */
export interface StripeForm {
  mount(el: HTMLElement): void;
  destroy(): void;
}
type StripeJs = (key: string) => { initEmbeddedCheckout(o: { fetchClientSecret: () => Promise<string>; onComplete: () => void }): Promise<StripeForm> };

const SRC = "https://js.stripe.com/v3/";
const stripeJs = () => (window as unknown as { Stripe?: StripeJs }).Stripe;
const waited = () => new Promise<null>((ok) => setTimeout(() => ok(null), PAYMENTS.stripeWaitMs));

/** Since when the form has been open (`deviceNow`), or null: the town's away clock holds meanwhile (town/here-net.ts). */
let openSince: number | null = null;
export const stripeFormSince = () => openSince;

let script: Promise<boolean> | null = null;
/** Is Stripe's script here, in time? One that failed is asked for again by the next checkout; a slow one goes on loading for it. */
export async function loadStripe(): Promise<boolean> {
  if (stripeJs()) return true;
  script ??= new Promise((ok) => {
    const s = document.createElement("script");
    s.src = SRC;
    s.async = true;
    s.onload = () => ok(!!stripeJs());
    s.onerror = () => {
      script = null;
      s.remove();
      ok(false);
    };
    document.head.appendChild(s);
  });
  return !!(await Promise.race([script, waited()]));
}

/** The form for a session the server just made (`secret`), ready to be put on the page; null when it doesn't open in time. */
export async function openStripeForm(key: string, secret: string, onComplete: () => void): Promise<StripeForm | null> {
  try {
    const made = stripeJs()!(key).initEmbeddedCheckout({ fetchClientSecret: async () => secret, onComplete });
    const form = await Promise.race([made, waited()]);
    // (Stripe allows one at a time: one that comes too late goes.)
    if (!form) return void made.then((late) => late.destroy(), () => undefined), null;
    openSince = deviceNow();
    return { mount: (el) => form.mount(el), destroy: () => ((openSince = null), form.destroy()) };
  } catch {
    return null;
  }
}
