import { useCallback, useEffect, useRef, useState } from "react";
import type { AppDocument, Session } from "../lib/types";
import {
  getConnector,
  loadFromSharePoint,
  mirrorDelete,
  mirrorSession,
  mirrorSettings,
  type SharePointMode,
} from "../lib/sharepoint";

type Args = {
  doc: AppDocument;
  replaceDoc: (doc: AppDocument) => void;
  pendingDeletes: Set<string>;
};

export function useSharePointSync({ doc, replaceDoc, pendingDeletes }: Args) {
  const [mode, setMode] = useState<SharePointMode>(() =>
    getConnector() ? "loading" : "offline",
  );
  const [error, setError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState(false);
  const [localOnly, setLocalOnly] = useState<Session[]>([]);
  const lastSaved = useRef<Map<string, string>>(new Map());
  const queueRunning = useRef(false);
  const needsAnother = useRef(false);
  const docRef = useRef(doc);
  useEffect(() => {
    docRef.current = doc;
  }, [doc]);

  const load = useCallback(async () => {
    if (!getConnector()) {
      setMode("offline");
      return;
    }
    setMode("loading");
    setError(null);
    const result = await loadFromSharePoint();
    if (!result.ok) {
      setMode("error");
      setError(result.error);
      return;
    }
    const current = docRef.current;
    const remoteIds = result.remoteIds;
    const onlyLocal = current.sessions.filter((s) => !remoteIds.has(s.id));
    setLocalOnly(onlyLocal);

    const next: AppDocument = {
      ...current,
      ...(result.settings ?? {}),
      // SharePoint sessions replace local list
      sessions: result.sessions,
      // Keep active from SharePoint settings if present, else local
      active: result.settings?.active ?? current.active,
      version: 2,
    };
    // If we were offline and have settings locally with no remote settings, keep local settings fields already merged above
    replaceDoc(next);
    for (const s of result.sessions) {
      lastSaved.current.set(s.id, JSON.stringify(s));
    }
    setMode("online");
  }, [replaceDoc]);

  useEffect(() => {
    void load();
  }, [load]);

  const mirrorNow = useCallback(async () => {
    if (mode !== "online" || !getConnector()) return;
    if (queueRunning.current) {
      needsAnother.current = true;
      return;
    }
    queueRunning.current = true;
    try {
      do {
        needsAnother.current = false;
        const d = docRef.current;
        for (const id of [...pendingDeletes]) {
          const res = await mirrorDelete(id);
          if (res === "ok") {
            pendingDeletes.delete(id);
            lastSaved.current.delete(id);
          } else {
            setSaveError(true);
          }
        }
        for (const s of d.sessions) {
          const json = JSON.stringify(s);
          if (lastSaved.current.get(s.id) === json) continue;
          const res = await mirrorSession(s);
          if (res === "ok") lastSaved.current.set(s.id, json);
          else setSaveError(true);
        }
        const settingsRes = await mirrorSettings(d);
        if (settingsRes !== "ok") setSaveError(true);
        else setSaveError(false);
      } while (needsAnother.current);
    } finally {
      queueRunning.current = false;
    }
  }, [mode, pendingDeletes]);

  useEffect(() => {
    if (mode !== "online") return;
    const t = window.setTimeout(() => {
      void mirrorNow();
    }, 800);
    return () => clearTimeout(t);
  }, [doc, mode, mirrorNow]);

  useEffect(() => {
    const flush = () => {
      if (document.visibilityState === "hidden") void mirrorNow();
    };
    const onHide = () => void mirrorNow();
    document.addEventListener("visibilitychange", flush);
    window.addEventListener("pagehide", onHide);
    return () => {
      document.removeEventListener("visibilitychange", flush);
      window.removeEventListener("pagehide", onHide);
    };
  }, [mirrorNow]);

  const uploadLocal = useCallback(async () => {
    for (const s of localOnly) {
      const res = await mirrorSession(s);
      if (res === "ok") lastSaved.current.set(s.id, JSON.stringify(s));
    }
    setLocalOnly([]);
  }, [localOnly]);

  return {
    mode,
    error,
    saveError,
    localOnly,
    load,
    continueOffline: () => {
      setMode("offline");
      setError(null);
    },
    retrySave: () => {
      setSaveError(false);
      void mirrorNow();
    },
    uploadLocal,
    dismissLocal: () => setLocalOnly([]),
  };
}
