/**
 * SharePoint sync adapter.
 *
 * On this static host there is no Power Apps / Entra connector by default.
 * The client stays in offline mode unless `window.__DWP_SHAREPOINT__` is
 * injected with list CRUD helpers (see Porting notes §16).
 */
import type { AppDocument, Session } from "./types";
import { settingsPayload, validateDocument } from "./storage";

export type SharePointMode = "online" | "offline" | "error" | "loading";

export interface SharePointListItem {
  Id: number;
  Title: string;
  [key: string]: unknown;
}

export interface SharePointConnector {
  getSessions: (opts: {
    pageSize: number;
    maxPages: number;
  }) => Promise<SharePointListItem[]>;
  getSettings: () => Promise<SharePointListItem | null>;
  upsertSession: (session: Session) => Promise<SharePointListItem>;
  deleteSession: (title: string) => Promise<void>;
  upsertSettings: (data: Record<string, unknown>) => Promise<SharePointListItem>;
}

declare global {
  interface Window {
    __DWP_SHAREPOINT__?: SharePointConnector;
  }
}

export function getConnector(): SharePointConnector | null {
  if (typeof window === "undefined") return null;
  return window.__DWP_SHAREPOINT__ ?? null;
}

/** Strip SharePoint rich-text HTML to plain text. */
export function stripHtml(value: unknown): string {
  if (value == null) return "";
  const s = String(value);
  if (!s.includes("<")) return s;
  return s
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/p>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .trim();
}

function parseJsonField<T>(value: unknown): T | null {
  const text = stripHtml(value);
  if (!text) return null;
  try {
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}

export function sessionFromListItem(item: SharePointListItem): Session | null {
  const id = String(item.Title ?? "").trim();
  if (!id) return null;
  const date = stripHtml(item.WorkoutDate);
  const bodyPart = stripHtml(item.BodyPart);
  const exercises = parseJsonField<Session["exercises"]>(item.Exercises);
  if (!date || !bodyPart || !exercises) return null;
  const session: Session = {
    id,
    date,
    bodyPart: bodyPart === "Rest" ? "Recovery" : bodyPart,
    exercises,
  };
  if (typeof item.DurationMin === "number") {
    session.durationMin = item.DurationMin;
  }
  const wod = parseJsonField<Session["wod"]>(item.WodResult);
  if (wod) session.wod = wod;
  return session;
}

export type LoadResult =
  | {
      ok: true;
      sessions: Session[];
      settings: Partial<AppDocument> | null;
      remoteIds: Set<string>;
    }
  | { ok: false; error: string };

export async function loadFromSharePoint(): Promise<LoadResult> {
  const conn = getConnector();
  if (!conn) {
    return { ok: false, error: "SharePoint is not configured on this host." };
  }
  try {
    const items = await conn.getSessions({ pageSize: 500, maxPages: 100 });
    const seen = new Set<string>();
    const sessions: Session[] = [];
    for (const item of items) {
      const title = String(item.Title ?? "");
      if (!title || seen.has(title)) continue;
      const session = sessionFromListItem(item);
      if (!session) continue;
      seen.add(title);
      sessions.push(session);
    }
    sessions.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));

    const settingsItem = await conn.getSettings();
    let settings: Partial<AppDocument> | null = null;
    if (settingsItem) {
      const data = parseJsonField<Record<string, unknown>>(settingsItem.Data);
      if (data) {
        const validated = validateDocument({
          version: 2,
          sessions: [],
          ...data,
          active: data.active ?? null,
        });
        if (validated) {
          const { sessions: _s, version: _v, ...rest } = validated;
          settings = rest;
        }
      }
    }
    return { ok: true, sessions, settings, remoteIds: seen };
  } catch (e) {
    return {
      ok: false,
      error: e instanceof Error ? e.message : "Failed to load from SharePoint",
    };
  }
}

function fieldsMatch(
  echoed: SharePointListItem,
  session: Session,
): boolean {
  return (
    String(echoed.Title) === session.id &&
    stripHtml(echoed.WorkoutDate) === session.date &&
    stripHtml(echoed.BodyPart) === session.bodyPart
  );
}

export async function mirrorSession(session: Session): Promise<"ok" | "error"> {
  const conn = getConnector();
  if (!conn) return "error";
  try {
    const echoed = await conn.upsertSession(session);
    return fieldsMatch(echoed, session) ? "ok" : "error";
  } catch {
    return "error";
  }
}

export async function mirrorDelete(title: string): Promise<"ok" | "error"> {
  const conn = getConnector();
  if (!conn) return "error";
  try {
    await conn.deleteSession(title);
    return "ok";
  } catch {
    return "error";
  }
}

export async function mirrorSettings(
  doc: AppDocument,
): Promise<"ok" | "error"> {
  const conn = getConnector();
  if (!conn) return "error";
  try {
    await conn.upsertSettings(settingsPayload(doc));
    return "ok";
  } catch {
    return "error";
  }
}
