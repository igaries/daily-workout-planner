import { useRef, useState, type ReactNode } from "react";
import { playSound } from "../../lib/audio";
import {
  REST_OPTIONS,
  SOUND_OPTIONS,
  THEME_PRESETS,
  type AppDocument,
  type SoundId,
} from "../../lib/types";
import { orderedBodyParts, exercisesFor } from "../../data/catalog";
import { BottomSheet } from "../ui/BottomSheet";
import { Button } from "../ui/Button";
import { cn } from "../../lib/utils";

type Props = {
  open: boolean;
  onClose: () => void;
  doc: AppDocument;
  onTheme: (t: string) => void;
  onRest: (on: boolean) => void;
  onRestSec: (n: number) => void;
  onSound: (s: SoundId) => void;
  onToggleExcluded: (name: string) => void;
  onCoachOff: (ids: string[]) => void;
  onDeload: (on: boolean) => void;
  onUnmarkBodyweight: (name: string) => void;
  onExportExcel: () => void;
  onExportCsv: () => void;
  onImport: (file: File) => void;
};

const COACH_CATS = [
  "Balance",
  "Recovery",
  "Progression",
  "Volume",
  "Consistency",
  "Misc",
  "Data",
];

function Section({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className="border-b border-border">
      <button
        type="button"
        className="flex min-h-12 w-full items-center justify-between py-3 text-left font-semibold"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        {title}
        <span className="text-muted-foreground text-sm">
          {open ? "Hide" : "Show"}
        </span>
      </button>
      {open ? <div className="pb-4 space-y-3">{children}</div> : null}
    </div>
  );
}

export function SettingsSheet({
  open,
  onClose,
  doc,
  onTheme,
  onRest,
  onRestSec,
  onSound,
  onToggleExcluded,
  onCoachOff,
  onDeload,
  onUnmarkBodyweight,
  onExportExcel,
  onExportCsv,
  onImport,
}: Props) {
  const fileRef = useRef<HTMLInputElement>(null);

  return (
    <BottomSheet open={open} title="Settings" onClose={onClose}>
      <Section title="Theme colour">
        <div className="grid grid-cols-3 gap-2">
          {THEME_PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              aria-pressed={doc.theme === p.id}
              onClick={() => onTheme(p.id)}
              className={cn(
                "min-h-11 rounded-[var(--radius)] border text-sm font-semibold",
                doc.theme === p.id
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border",
              )}
              style={
                doc.theme !== p.id
                  ? { borderColor: `oklch(0.55 0.12 ${p.hue})` }
                  : undefined
              }
            >
              {p.label}
            </button>
          ))}
        </div>
        <label className="block text-sm">
          Custom hue
          <input
            type="range"
            min={0}
            max={360}
            className="mt-2 w-full"
            value={
              doc.theme.startsWith("custom:")
                ? Number(doc.theme.split(":")[1])
                : 147
            }
            onChange={(e) => {
              const hue = Number(e.target.value);
              const chroma = doc.theme.startsWith("custom:")
                ? Number(doc.theme.split(":")[2] ?? 0.8)
                : 0.8;
              onTheme(`custom:${hue}:${chroma}`);
            }}
          />
        </label>
        <label className="block text-sm">
          Intensity
          <input
            type="range"
            min={0.2}
            max={1.5}
            step={0.05}
            className="mt-2 w-full"
            value={
              doc.theme.startsWith("custom:")
                ? Number(doc.theme.split(":")[2])
                : 0.8
            }
            onChange={(e) => {
              const chroma = Number(e.target.value);
              const hue = doc.theme.startsWith("custom:")
                ? Number(doc.theme.split(":")[1])
                : 147;
              onTheme(`custom:${hue}:${chroma}`);
            }}
          />
        </label>
      </Section>

      <Section title="Rest after each set">
        <label className="flex min-h-11 items-center justify-between gap-3">
          <span>Rest countdown</span>
          <input
            type="checkbox"
            checked={doc.rest}
            onChange={(e) => onRest(e.target.checked)}
            className="h-5 w-5"
          />
        </label>
        <div className="flex flex-wrap gap-2">
          {REST_OPTIONS.map((n) => (
            <button
              key={n}
              type="button"
              aria-pressed={doc.restSec === n}
              onClick={() => onRestSec(n)}
              className={cn(
                "min-h-11 rounded-[var(--radius)] border px-3 text-sm font-semibold",
                doc.restSec === n
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border",
              )}
            >
              {n}s
            </button>
          ))}
        </div>
      </Section>

      <Section title="Coach notes">
        {COACH_CATS.map((c) => {
          const off = doc.coachOff.includes(c);
          return (
            <label
              key={c}
              className="flex min-h-11 items-center justify-between gap-3 text-sm"
            >
              <span>{c}</span>
              <input
                type="checkbox"
                checked={!off}
                onChange={() => {
                  onCoachOff(
                    off
                      ? doc.coachOff.filter((x) => x !== c)
                      : [...doc.coachOff, c],
                  );
                }}
                className="h-5 w-5"
              />
            </label>
          );
        })}
        <label className="flex min-h-11 items-center justify-between gap-3 text-sm">
          <span>Deload week (7 days)</span>
          <input
            type="checkbox"
            checked={Boolean(doc.deloadUntil)}
            onChange={(e) => onDeload(e.target.checked)}
            className="h-5 w-5"
          />
        </label>
        {doc.bodyweight.length ? (
          <ul className="space-y-2">
            <li className="text-sm font-medium">Marked as bodyweight</li>
            {doc.bodyweight.map((n) => (
              <li
                key={n}
                className="flex min-h-11 items-center justify-between gap-2 text-sm"
              >
                <span>{n}</span>
                <Button
                  variant="secondary"
                  onClick={() => onUnmarkBodyweight(n)}
                >
                  Track weight
                </Button>
              </li>
            ))}
          </ul>
        ) : null}
      </Section>

      <Section title="Beep sound">
        <div className="space-y-2">
          {SOUND_OPTIONS.map((s) => (
            <button
              key={s.id}
              type="button"
              aria-pressed={doc.sound === s.id}
              onClick={() => {
                onSound(s.id);
                void playSound(s.id);
              }}
              className={cn(
                "flex min-h-11 w-full items-center rounded-[var(--radius)] border px-3 text-left text-sm font-semibold",
                doc.sound === s.id
                  ? "border-primary bg-primary/15"
                  : "border-border",
              )}
            >
              {s.label}
            </button>
          ))}
        </div>
      </Section>

      <Section title="Excluded exercises">
        {orderedBodyParts()
          .filter((p) => p !== "Recovery")
          .map((part) => {
            const list = exercisesFor(part);
            if (!list.length) return null;
            return (
              <div key={part} className="space-y-1">
                <p className="text-sm font-medium">{part}</p>
                {list.map((ex) => {
                  const excluded = doc.excluded.includes(ex.name);
                  return (
                    <label
                      key={ex.name}
                      className="flex min-h-10 items-center gap-2 text-sm"
                    >
                      <input
                        type="checkbox"
                        checked={excluded}
                        onChange={() => onToggleExcluded(ex.name)}
                      />
                      {ex.name}
                    </label>
                  );
                })}
              </div>
            );
          })}
      </Section>

      <Section title="Backup and export">
        <div className="flex flex-col gap-2">
          <Button onClick={onExportExcel}>Export Excel</Button>
          <Button variant="secondary" onClick={onExportCsv}>
            Export CSV
          </Button>
          <Button
            variant="secondary"
            onClick={() => fileRef.current?.click()}
          >
            Import Excel
          </Button>
          <input
            ref={fileRef}
            type="file"
            accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onImport(f);
              e.target.value = "";
            }}
          />
        </div>
      </Section>
    </BottomSheet>
  );
}
