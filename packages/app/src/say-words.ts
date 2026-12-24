import { CHAT_GROUPS, type ChatPack, type ChatSay } from "@chessroyale/core";
import { t, type Key } from "./i18n/index.ts";

/**
 * Quick chat's words in the language shown. A line travels as its id, so each reader sees it in their own language, whoever sent it. The
 * English is core's (core/chat.ts), and the i18n test holds the two to the same words. An emoji's text is its `:name:` code, never translated.
 */
export const sayWords = (s: Pick<ChatSay, "id" | "text" | "kind">): string => (s.kind === "emoji" ? s.text : t(`chat.say.${s.id}` as Key));
/** One of our pixel emoji by its name, as a sent line is called ("happypawn": "happy pawn"). */
export const emojiWords = (name: string): string => t(`chat.emoji.${name}` as Key);
/** The same on its own button in the picker and as its picture's title ("Happy pawn", "Brilliant move"). */
export const emojiTitle = (name: string): string => t(`chat.emojiLabel.${name}` as Key);
export const packWords = (p: Pick<ChatPack, "id">): string => t(`chat.pack.${p.id}` as Key);
/** A line's group ("Hello"), or "" for an emoji. */
export const groupWords = (s: Pick<ChatSay, "group">): string => (CHAT_GROUPS.some((g) => g.id === s.group) ? t(`chat.group.${s.group}` as Key) : "");
