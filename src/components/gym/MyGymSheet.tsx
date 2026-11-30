import { useEffect, useMemo, useState } from "react";
import {
  EQUIPMENT_GROUPS,
  canDoExercise,
  countDoable,
  missingEquipment,
  topMissingItems,
} from "../../data/equipment";
import {
  filterableExercises,
  orderedBodyParts,
  exercisesFor,
} from "../../data/catalog";
import {
  deletePhoto,
  listPhotos,
  savePhoto,
  updateCaption,
  type GymPhoto,
} from "../../lib/photos";
import { uid } from "../../lib/utils";
import { BottomSheet } from "../ui/BottomSheet";
import { Button } from "../ui/Button";
import { Dialog } from "../ui/Dialog";
import { cn } from "../../lib/utils";

type Props = {
  open: boolean;
  onClose: () => void;
  gym: string[];
  gymOnly: boolean;
  onGym: (ids: string[]) => void;
  onGymOnly: (v: boolean) => void;
};

export function MyGymSheet({
  open,
  onClose,
  gym,
  gymOnly,
  onGym,
  onGymOnly,
}: Props) {
  const [photos, setPhotos] = useState<GymPhoto[]>([]);
  const [activePhoto, setActivePhoto] = useState<GymPhoto | null>(null);
  const [confirmDeselect, setConfirmDeselect] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});
  const [openParts, setOpenParts] = useState<Record<string, boolean>>({});

  const all = useMemo(() => filterableExercises(), []);
  const doable = countDoable(
    all.map((e) => e.name),
    gymOnly && gym.length ? gym : [],
  );
  const missingTop = topMissingItems(
    all.map((e) => e.name),
    gym,
    3,
  );

  useEffect(() => {
    if (!open) return;
    void listPhotos().then(setPhotos);
  }, [open]);

  async function addFiles(files: FileList | null, fromCamera: boolean) {
    if (!files?.length) return;
    const added: GymPhoto[] = [];
    for (const file of [...files]) {
      const photo: GymPhoto = {
        id: uid(),
        blob: file,
        caption: "",
        added: Date.now(),
      };
      await savePhoto(photo);
      added.push(photo);
    }
    const next = await listPhotos();
    setPhotos(next);
    if (added[0]) setActivePhoto(added[0]);
    void fromCamera;
  }

  function toggleItem(id: string) {
    if (gym.includes(id)) onGym(gym.filter((x) => x !== id));
    else onGym([...gym, id]);
  }

  function selectAll() {
    const allIds = EQUIPMENT_GROUPS.flatMap((g) => g.items.map((i) => i.id));
    onGym(allIds);
  }

  return (
    <>
      <BottomSheet open={open} title="My gym" onClose={onClose}>
        <label className="flex min-h-12 items-center justify-between gap-3 text-sm font-medium">
          <span>Only suggest exercises I can do here</span>
          <input
            type="checkbox"
            className="h-5 w-5"
            checked={gymOnly}
            onChange={(e) => onGymOnly(e.target.checked)}
          />
        </label>
        <p className="mb-4 text-sm text-muted-foreground">
          {doable.doable} of {doable.total} exercises available
        </p>

        <div className="mb-4 flex flex-wrap gap-2">
          <label className="relative inline-flex min-h-11 cursor-pointer items-center justify-center rounded-[var(--radius)] bg-secondary px-4 text-sm font-semibold text-secondary-foreground">
            Take photo
            <input
              type="file"
              accept="image/*"
              capture="environment"
              className="absolute inset-0 cursor-pointer opacity-0"
              onChange={(e) => {
                void addFiles(e.target.files, true);
                e.target.value = "";
              }}
            />
          </label>
          <label className="relative inline-flex min-h-11 cursor-pointer items-center justify-center rounded-[var(--radius)] bg-secondary px-4 text-sm font-semibold text-secondary-foreground">
            Choose photos
            <input
              type="file"
              accept="image/*"
              multiple
              className="absolute inset-0 cursor-pointer opacity-0"
              onChange={(e) => {
                void addFiles(e.target.files, false);
                e.target.value = "";
              }}
            />
          </label>
        </div>

        {photos.length ? (
          <div className="mb-4 flex gap-2 overflow-x-auto">
            {photos.map((p) => (
              <button
                key={p.id}
                type="button"
                className="h-20 w-20 shrink-0 overflow-hidden rounded-[var(--radius)] border"
                onClick={() => setActivePhoto(p)}
              >
                <img
                  src={URL.createObjectURL(p.blob)}
                  alt={p.caption || "Gym photo"}
                  className="h-full w-full object-cover"
                />
              </button>
            ))}
          </div>
        ) : null}

        <div className="mb-3 flex gap-2">
          <Button variant="secondary" onClick={selectAll}>
            Select all
          </Button>
          <Button
            variant="secondary"
            onClick={() => setConfirmDeselect(true)}
          >
            Deselect all
          </Button>
        </div>

        <div className="space-y-2">
          {EQUIPMENT_GROUPS.map((g) => {
            const selectedCount = g.items.filter((i) =>
              gym.includes(i.id),
            ).length;
            const openG = openGroups[g.id] ?? false;
            return (
              <div key={g.id} className="rounded-[var(--radius)] border">
                <button
                  type="button"
                  className="flex min-h-12 w-full items-center justify-between px-3 text-left text-sm font-semibold"
                  aria-expanded={openG}
                  onClick={() =>
                    setOpenGroups((o) => ({ ...o, [g.id]: !openG }))
                  }
                >
                  {g.label}
                  <span className="text-muted-foreground font-normal">
                    {selectedCount} of {g.items.length}
                  </span>
                </button>
                {openG ? (
                  <ul className="space-y-1 border-t px-3 py-2">
                    {g.items.map((item) => (
                      <li key={item.id}>
                        <label className="flex min-h-10 items-center gap-2 text-sm">
                          <input
                            type="checkbox"
                            checked={gym.includes(item.id)}
                            onChange={() => toggleItem(item.id)}
                          />
                          {item.label}
                        </label>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            );
          })}
        </div>

        {missingTop.length ? (
          <div className="mt-4 rounded-[var(--radius)] border border-border bg-muted/40 p-3">
            <p className="text-sm font-medium">Missing equipment</p>
            <p className="mb-2 text-xs text-muted-foreground">
              Top items that would unlock the most exercises
            </p>
            <ul className="space-y-1 text-sm">
              {missingTop.map((m) => (
                <li key={m.id} className="flex justify-between gap-2">
                  <button
                    type="button"
                    className="text-left font-medium text-primary underline-offset-2 hover:underline"
                    onClick={() => toggleItem(m.id)}
                  >
                    {m.label}
                  </button>
                  <span className="text-muted-foreground">
                    +{m.unlocks}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        <div className="mt-4 space-y-2">
          <p className="text-sm font-medium">Exercises you can do here</p>
          {orderedBodyParts()
            .filter((p) => p !== "Recovery")
            .map((part) => {
              const list = exercisesFor(part);
              if (!list.length) return null;
              const openP = openParts[part] ?? false;
              return (
                <div key={part} className="rounded-[var(--radius)] border">
                  <button
                    type="button"
                    className="flex min-h-11 w-full items-center justify-between px-3 text-left text-sm font-semibold"
                    onClick={() =>
                      setOpenParts((o) => ({ ...o, [part]: !openP }))
                    }
                  >
                    {part}
                  </button>
                  {openP ? (
                    <ul className="border-t px-3 py-2 text-sm">
                      {list.map((ex) => {
                        const ok =
                          !gymOnly ||
                          gym.length === 0 ||
                          canDoExercise(ex.name, gym);
                        const miss = missingEquipment(ex.name, gym);
                        return (
                          <li
                            key={ex.name}
                            className={cn(
                              "py-1",
                              !ok && "text-muted-foreground line-through",
                            )}
                          >
                            {ex.name}
                            {!ok && miss.length ? (
                              <span className="ml-1 no-underline text-xs">
                                needs {miss.join(", ")}
                              </span>
                            ) : null}
                          </li>
                        );
                      })}
                    </ul>
                  ) : null}
                </div>
              );
            })}
        </div>
      </BottomSheet>

      <BottomSheet
        open={!!activePhoto}
        title="Photo"
        onClose={() => setActivePhoto(null)}
      >
        {activePhoto ? (
          <div className="space-y-3">
            <img
              src={URL.createObjectURL(activePhoto.blob)}
              alt={activePhoto.caption || "Gym photo"}
              className="max-h-80 w-full rounded-[var(--radius)] object-contain"
            />
            <label className="block text-sm">
              Caption
              <input
                className="mt-1 min-h-11 w-full rounded-[var(--radius)] border px-3 text-base"
                maxLength={60}
                value={activePhoto.caption}
                onChange={(e) => {
                  const caption = e.target.value.slice(0, 60);
                  setActivePhoto({ ...activePhoto, caption });
                  void updateCaption(activePhoto.id, caption);
                }}
              />
            </label>
            <p className="text-sm font-medium">Equipment in this photo</p>
            <div className="max-h-48 space-y-1 overflow-y-auto">
              {EQUIPMENT_GROUPS.flatMap((g) =>
                g.items.map((item) => (
                  <label
                    key={item.id}
                    className="flex min-h-10 items-center gap-2 text-sm"
                  >
                    <input
                      type="checkbox"
                      checked={gym.includes(item.id)}
                      onChange={() => toggleItem(item.id)}
                    />
                    {item.label}
                  </label>
                )),
              )}
            </div>
            <Button
              variant="danger"
              onClick={() => setConfirmDelete(true)}
            >
              Delete photo
            </Button>
            <Button className="w-full" onClick={() => setActivePhoto(null)}>
              Done
            </Button>
          </div>
        ) : null}
      </BottomSheet>

      <Dialog
        open={confirmDeselect}
        title="Deselect all equipment?"
        confirmLabel="Deselect all"
        destructive
        onCancel={() => setConfirmDeselect(false)}
        onConfirm={() => {
          onGym([]);
          setConfirmDeselect(false);
        }}
      >
        This clears your gym equipment checklist.
      </Dialog>

      <Dialog
        open={confirmDelete}
        title="Delete photo?"
        confirmLabel="Delete"
        destructive
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => {
          if (activePhoto) {
            void deletePhoto(activePhoto.id).then(async () => {
              setPhotos(await listPhotos());
              setActivePhoto(null);
            });
          }
          setConfirmDelete(false);
        }}
      >
        This removes the photo from this device only.
      </Dialog>
    </>
  );
}
