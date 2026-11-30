import { useEffect, useMemo, useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster, toast } from "sonner";
import { AppShell } from "./components/layout/AppShell";
import { Dialog } from "./components/ui/Dialog";
import { WeekStrip } from "./components/workout/WeekStrip";
import {
  BodyPartPicker,
  StartWorkoutBar,
} from "./components/workout/BodyPartPicker";
import {
  ActiveWorkoutView,
  FinishWorkoutBar,
} from "./components/workout/ActiveWorkout";
import { WodActive } from "./components/workout/WodActive";
import { CompactTimerBar, TimerView } from "./components/timer/TimerView";
import { ProgressView } from "./components/progress/ProgressView";
import { SettingsSheet } from "./components/settings/SettingsSheet";
import { MyGymSheet } from "./components/gym/MyGymSheet";
import {
  useAppStore,
  useLiveRegion,
  useRoutineSize,
} from "./hooks/useAppStore";
import { useIntervalTimer } from "./hooks/useIntervalTimer";
import { useCountdown } from "./hooks/useCountdown";
import { useSharePointSync } from "./hooks/useSharePointSync";
import { playSound } from "./lib/audio";
import {
  exportSessionsCsv,
  exportSessionsWithUnit,
  importWorkbook,
  shareOrDownload,
} from "./lib/excel";
import { isSelectableCombo, sizeOptionsFor, clampSizeToOptions } from "./lib/routine";
import { randomWod, type Wod } from "./data/wods";
import type { Session, StretchFocus, TabId } from "./lib/types";
import { coachDismissUntil, type CoachAction } from "./lib/coach";
import { Button } from "./components/ui/Button";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { refetchOnWindowFocus: false, staleTime: Infinity },
  },
});

function AppInner() {
  const store = useAppStore();
  const { doc, status } = store;
  const [tab, setTab] = useState<TabId>("workout");
  const [selected, setSelected] = useState<string[]>([]);
  const isRecovery = selected.length === 1 && selected[0] === "Recovery";
  const [routineSize, setRoutineSize] = useRoutineSize(
    selected.length,
    isRecovery,
  );
  const [focus, setFocus] = useState<StretchFocus>("Full body");
  const [wod, setWod] = useState<Wod | null>(() => randomWod("All"));
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [gymOpen, setGymOpen] = useState(false);
  const live = useLiveRegion();
  const sync = useSharePointSync({
    doc,
    replaceDoc: store.replaceDoc,
    pendingDeletes: store.pendingDeletes,
  });

  const [confirm, setConfirm] = useState<
    | null
    | { kind: "discard" }
    | { kind: "shuffle" }
    | { kind: "finish-empty" }
    | { kind: "delete"; session: Session }
  >(null);

  const timer = useIntervalTimer(doc.timerSec, doc.sound);
  const countdown = useCountdown(doc.sound);

  useEffect(() => {
    const opts = sizeOptionsFor(selected.length ? selected : ["Chest"]);
    setRoutineSize((s) => clampSizeToOptions(s, opts.options));
  }, [selected, setRoutineSize]);

  const workoutDates = useMemo(
    () => new Set(doc.sessions.map((s) => s.date)),
    [doc.sessions],
  );

  const lastByPart = useMemo(() => {
    const map = new Map<string, string>();
    for (const s of doc.sessions) {
      const parts = s.bodyPart.split(" & ").map((p) => p.trim());
      for (const p of parts) {
        if (!map.has(p)) map.set(p, s.date);
      }
    }
    return map;
  }, [doc.sessions]);

  function handleSelect(parts: string[]) {
    // Normalize through selectable rules when toggling one at a time from chips
    setSelected(parts);
    if (parts.includes("WOD") && !wod) setWod(randomWod("All"));
  }

  function handleStart() {
    if (!selected.length) return;
    const parts =
      selected.length === 1
        ? selected
        : selected.reduce<string[]>((acc, p) => {
            return isSelectableCombo(acc, p);
          }, []);
    const result = store.startWorkout(parts.length ? parts : selected, routineSize, {
      focus,
      wodName: selected.includes("WOD") ? wod?.name : undefined,
    });
    if (!result.ok) {
      toast.error(result.message);
      live.announce(result.message);
      return;
    }
    const label = selected.includes("WOD")
      ? "WOD"
      : selected.join(" & ");
    live.announce(`Started ${label} workout`);
    toast.success(`${label} workout started`);
  }

  function handleFinish() {
    const result = store.finishWorkout();
    if (result === "empty") {
      setConfirm({ kind: "finish-empty" });
      return;
    }
    live.announce("Workout saved");
    toast.success("Workout saved");
    setTab("progress");
  }

  function handleInterval(sec: number) {
    if (sec === doc.timerSec) return;
    store.setTimerSec(sec);
    timer.hardReset();
    live.announce(`Interval set to ${sec} seconds`);
  }

  async function handleExport(kind: "xlsx" | "csv" = "xlsx") {
    try {
      const blob =
        kind === "csv"
          ? await exportSessionsCsv(doc.sessions, doc.unit)
          : await exportSessionsWithUnit(doc.sessions, doc.unit);
      const name =
        kind === "csv"
          ? `Workout Log.csv`
          : `Workout Log.xlsx`;
      const mode = await shareOrDownload(blob, name);
      toast.success(mode === "shared" ? "Shared workbook" : "Downloaded workbook");
      live.announce("Workout log exported");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Export failed");
    }
  }

  async function handleImport(file: File) {
    try {
      const result = await importWorkbook(file, doc.sessions, doc.unit);
      if (result.added.length) store.mergeSessions(result.added);
      toast.success(
        `Imported ${result.added.length} workout${result.added.length === 1 ? "" : "s"}` +
          (result.skippedExisting
            ? ` · ${result.skippedExisting} already present`
            : "") +
          (result.skippedRows ? ` · ${result.skippedRows} rows skipped` : ""),
      );
      live.announce(`Imported ${result.added.length} workouts`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Import failed");
    }
  }

  function handleCoachAction(action: CoachAction, noteKey?: string) {
    if (action.type === "dismiss" && noteKey) {
      store.dismissCoach(noteKey, coachDismissUntil());
      return;
    }
    if (action.type === "start") {
      setSelected([action.bodyPart]);
      setTab("workout");
      return;
    }
    if (action.type === "tab") {
      setTab(action.tab);
      return;
    }
    if (action.type === "raise-goal") {
      store.setWeeklyGoal(Math.min(7, doc.weeklyGoal + 1));
      return;
    }
    if (action.type === "mark-bodyweight") {
      store.markBodyweight(action.exercise);
      toast.success(`Marked ${action.exercise} as bodyweight`, {
        action: {
          label: "Undo",
          onClick: () => store.unmarkBodyweight(action.exercise),
        },
      });
      return;
    }
    if (action.type === "merge") {
      store.mergeSameDay(action.date, action.bodyPart);
      toast.success("Sessions merged");
    }
  }

  const bottomAction =
    tab === "workout" ? (
      doc.active ? (
        doc.active.wod ? undefined : (
          <FinishWorkoutBar onFinish={handleFinish} />
        )
      ) : (
        <StartWorkoutBar selected={selected} onStart={handleStart} />
      )
    ) : undefined;

  const timerBar =
    timer.running && tab !== "timer" ? (
      <CompactTimerBar remainingMs={timer.remainingMs} onPause={timer.pause} />
    ) : null;

  const banners = (
    <>
      {sync.mode === "loading" ? (
        <div className="border-t border-border bg-muted/60 px-4 py-2 text-center text-sm">
          Loading your workouts from SharePoint…
        </div>
      ) : null}
      {sync.mode === "error" && sync.error ? (
        <div
          role="alert"
          className="space-y-2 border-t border-amber-500/40 bg-amber-500/15 px-4 py-3 text-center text-sm"
        >
          <p>{sync.error}</p>
          <div className="flex justify-center gap-2">
            <Button variant="secondary" onClick={() => void sync.load()}>
              Try again
            </Button>
            <Button variant="secondary" onClick={sync.continueOffline}>
              Continue without saving to SharePoint
            </Button>
          </div>
        </div>
      ) : null}
      {sync.mode === "offline" && (
        <div className="flex items-center justify-center gap-2 border-t border-border bg-muted/50 px-4 py-2 text-sm">
          <span>Offline mode</span>
          <Button variant="ghost" onClick={() => void sync.load()}>
            Reconnect
          </Button>
        </div>
      )}
      {sync.saveError ? (
        <div
          role="alert"
          className="flex items-center justify-center gap-2 border-t border-destructive/40 bg-destructive/10 px-4 py-2 text-sm"
        >
          <span>Your latest changes couldn't be saved to SharePoint.</span>
          <Button variant="secondary" onClick={sync.retrySave}>
            Retry
          </Button>
        </div>
      ) : null}
      {sync.localOnly.length > 0 && sync.mode === "online" ? (
        <div className="flex flex-wrap items-center justify-center gap-2 border-t border-border bg-muted/50 px-4 py-2 text-sm">
          <span>
            {sync.localOnly.length} workout
            {sync.localOnly.length === 1 ? "" : "s"} only on this device
          </span>
          <Button variant="secondary" onClick={() => void sync.uploadLocal()}>
            Upload to SharePoint
          </Button>
          <Button variant="ghost" onClick={sync.dismissLocal}>
            Not now
          </Button>
        </div>
      ) : null}
    </>
  );

  return (
    <>
      <AppShell
        tab={tab}
        onTab={setTab}
        bottomAction={bottomAction}
        timerBar={timerBar}
        storageWarning={status !== "ok"}
        banners={banners}
        onSettings={() => setSettingsOpen(true)}
        syncLabel={
          sync.mode === "online"
            ? "Synced with SharePoint"
            : sync.mode === "loading"
              ? "Loading…"
              : "Data stored on this device"
        }
      >
        {tab === "workout" && !doc.active && (
          <div className="space-y-5">
            <WeekStrip workoutDates={workoutDates} />
            <BodyPartPicker
              selected={selected}
              onSelect={handleSelect}
              lastByPart={lastByPart}
              routineSize={routineSize}
              onRoutineSize={setRoutineSize}
              gym={doc.gym}
              gymOnly={doc.gymOnly}
              excluded={doc.excluded}
              focus={focus}
              onFocus={setFocus}
              wod={wod}
              onWod={setWod}
              onOpenGym={() => setGymOpen(true)}
            />
          </div>
        )}

        {tab === "workout" && doc.active?.wod && (
          <WodActive
            wodName={doc.active.wod.name}
            sessions={doc.sessions}
            sound={doc.sound}
            onFinish={(result) => {
              const saved = store.finishWorkout(result);
              if (saved === "saved") {
                toast.success("WOD saved");
                setTab("progress");
              }
            }}
            onDiscard={() => setConfirm({ kind: "discard" })}
          />
        )}

        {tab === "workout" && doc.active && !doc.active.wod && (
          <ActiveWorkoutView
            active={doc.active}
            sessions={doc.sessions}
            unit={doc.unit}
            restEnabled={doc.rest}
            restSec={doc.restSec}
            countdown={countdown}
            onUnit={store.setUnit}
            onToggleSet={(i, s) => {
              const { pr } = store.toggleSet(i, s);
              live.announce("Set updated");
              if (pr) {
                const item = doc.active!.items[i]!;
                const w = item.weights[s];
                toast.success(
                  `New personal record: ${pr}, ${w} ${doc.unit}`,
                );
              }
            }}
            onWeight={store.setWeight}
            onReps={store.setReps}
            onMinutes={store.setMinutes}
            onMarkExercise={(i) => {
              store.markExerciseDone(i);
              live.announce("Exercise marked done");
            }}
            onChangeSets={store.changeSets}
            onSwap={(i) => {
              const next = store.swap(i);
              if (!next) {
                const part =
                  doc.active!.items[i]?.part ?? doc.active!.bodyPart;
                toast.message(`No other ${part} exercises.`);
                live.announce(`No other ${part} exercises`);
                return;
              }
              toast.success(`Swapped to ${next.item.name}`);
              live.announce(`Swapped to ${next.item.name}`);
            }}
            onExclude={(i) => {
              const name = store.excludeAndReplace(i);
              if (name) {
                toast.message(`Excluded ${name}`);
                live.announce(`Excluded ${name}`);
              }
            }}
            onShuffle={() => {
              const anyDone = doc.active!.items.some((it) =>
                it.done.some(Boolean),
              );
              if (anyDone) {
                setConfirm({ kind: "shuffle" });
                return;
              }
              const result = store.shuffleAll();
              if (!result) return;
              toast.success(
                result.allNew
                  ? "Shuffled — all new exercises"
                  : `Shuffled — ${result.repeated} repeated because the body part has too few others`,
              );
              live.announce("Exercises shuffled");
            }}
            onDiscard={() => setConfirm({ kind: "discard" })}
            onHoldDoneToast={(name) =>
              toast.success(`${name} hold done`)
            }
          />
        )}

        {tab === "timer" && (
          <TimerView
            intervalSec={doc.timerSec}
            onInterval={handleInterval}
            running={timer.running}
            remainingMs={timer.remainingMs}
            elapsedMs={timer.elapsedMs}
            round={timer.round}
            onStart={() => void timer.start()}
            onPause={timer.pause}
            onReset={timer.reset}
          />
        )}

        {tab === "progress" && (
          <ProgressView
            doc={doc}
            onDelete={(session) => setConfirm({ kind: "delete", session })}
            onExport={() => void handleExport("xlsx")}
            onImport={(f) => void handleImport(f)}
            onWeeklyGoal={store.setWeeklyGoal}
            onCoachAction={handleCoachAction}
          />
        )}
      </AppShell>

      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {live.message}
      </div>

      <Toaster position="top-center" richColors closeButton />

      <SettingsSheet
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        doc={doc}
        onTheme={store.setTheme}
        onRest={store.setRest}
        onRestSec={store.setRestSec}
        onSound={(id) => {
          store.setSound(id);
          void playSound(id);
        }}
        onToggleExcluded={store.toggleExcluded}
        onCoachOff={store.setCoachOff}
        onDeload={store.setDeload}
        onUnmarkBodyweight={store.unmarkBodyweight}
        onExportExcel={() => void handleExport("xlsx")}
        onExportCsv={() => void handleExport("csv")}
        onImport={(f) => void handleImport(f)}
      />

      <MyGymSheet
        open={gymOpen}
        onClose={() => setGymOpen(false)}
        gym={doc.gym}
        gymOnly={doc.gymOnly}
        onGym={store.setGym}
        onGymOnly={store.setGymOnly}
      />

      <Dialog
        open={confirm?.kind === "discard"}
        title="Discard workout?"
        confirmLabel="Discard"
        destructive
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          store.discardWorkout();
          setConfirm(null);
          toast.message("Workout discarded");
          live.announce("Workout discarded");
        }}
      >
        This removes the active workout without saving.
      </Dialog>

      <Dialog
        open={confirm?.kind === "shuffle"}
        title="Shuffle all exercises?"
        confirmLabel="Shuffle"
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          const result = store.shuffleAll();
          setConfirm(null);
          if (!result) return;
          toast.success(
            result.allNew
              ? "Shuffled — all new exercises"
              : `Shuffled — ${result.repeated} repeated because the body part has too few others`,
          );
          live.announce("Exercises shuffled");
        }}
      >
        Sets you already marked done in this workout will be cleared.
      </Dialog>

      <Dialog
        open={confirm?.kind === "finish-empty"}
        title="Nothing logged yet"
        confirmLabel="Discard workout"
        cancelLabel="Keep workout"
        destructive
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          store.discardWorkout();
          setConfirm(null);
          toast.message("Workout discarded");
          live.announce("Workout discarded");
        }}
      >
        Nothing was logged. Discard this workout instead of saving?
      </Dialog>

      <Dialog
        open={confirm?.kind === "delete"}
        title="Delete workout?"
        confirmLabel="Delete"
        destructive
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          if (confirm?.kind === "delete") {
            const session = confirm.session;
            store.deleteSession(session.id);
            toast.message("Workout deleted", {
              duration: 8000,
              action: {
                label: "Undo",
                onClick: () => store.undoDelete(session),
              },
            });
            live.announce("Workout deleted");
          }
          setConfirm(null);
        }}
      >
        This removes the session from history.
      </Dialog>
    </>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AppInner />
    </QueryClientProvider>
  );
}
