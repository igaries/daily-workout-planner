import { differenceInCalendarDays, parseISO } from "date-fns";
import frontPhoto from "../../assets/body/front.jpg";
import backPhoto from "../../assets/body/back.jpg";
import {
  BACK_AREAS,
  BACK_CENTER,
  FRONT_AREAS,
  FRONT_CENTER,
  MAP_HEIGHT,
  MAP_WIDTH,
  SELECTED_FILL,
  SELECTED_STROKE,
  mirrorPoints,
  recoveryTint,
  type MapAreaId,
} from "../../data/body-map";
import { todayKey } from "../../lib/dates";

type Props = {
  selected: string[];
  lastByPart: Map<string, string>;
  onToggle: (part: string) => void;
};

function daysSince(date: string | undefined): number | null {
  if (!date) return null;
  return differenceInCalendarDays(parseISO(todayKey()), parseISO(date));
}

function Figure({
  src,
  label,
  areas,
  center,
  selected,
  lastByPart,
  onToggle,
}: {
  src: string;
  label: string;
  areas: { id: MapAreaId; points: string }[];
  center: number;
  selected: string[];
  lastByPart: Map<string, string>;
  onToggle: (part: string) => void;
}) {
  return (
    <div className="relative w-full max-w-[220px]">
      <img
        src={src}
        alt=""
        className="block w-full select-none"
        draggable={false}
        width={MAP_WIDTH}
        height={MAP_HEIGHT}
      />
      <svg
        className="absolute inset-0 h-full w-full"
        viewBox={`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`}
        aria-hidden="true"
      >
        {areas.flatMap((area) => {
          const isSelected = selected.includes(area.id);
          const tint = recoveryTint(daysSince(lastByPart.get(area.id)));
          const fill = isSelected
            ? SELECTED_FILL
            : tint ?? "transparent";
          const opacity = isSelected ? 0.6 : tint ? 0.4 : 0;
          const stroke = isSelected ? SELECTED_STROKE : "transparent";
          const strokeWidth = isSelected ? 7 : 0;
          const left = area.points;
          const right = mirrorPoints(area.points, center);
          return [left, right].map((pts, i) => (
            <polygon
              key={`${area.id}-${i}`}
              points={pts}
              fill={fill}
              fillOpacity={opacity}
              stroke={stroke}
              strokeWidth={strokeWidth}
              className="cursor-pointer"
              onClick={() => onToggle(area.id)}
            />
          ));
        })}
      </svg>
      <p className="mt-1 text-center text-xs text-muted-foreground">{label}</p>
    </div>
  );
}

export function BodyMap({ selected, lastByPart, onToggle }: Props) {
  return (
    <div className="space-y-3">
      <div className="flex justify-center gap-3">
        <Figure
          src={frontPhoto}
          label="Front"
          areas={FRONT_AREAS}
          center={FRONT_CENTER}
          selected={selected}
          lastByPart={lastByPart}
          onToggle={onToggle}
        />
        <Figure
          src={backPhoto}
          label="Back"
          areas={BACK_AREAS}
          center={BACK_CENTER}
          selected={selected}
          lastByPart={lastByPart}
          onToggle={onToggle}
        />
      </div>
      <ul className="flex flex-wrap justify-center gap-x-3 gap-y-1 text-[0.7rem] text-muted-foreground">
        <li className="flex items-center gap-1">
          <span
            className="inline-block h-2.5 w-2.5 rounded-sm"
            style={{ background: SELECTED_FILL, opacity: 0.6 }}
          />
          Selected
        </li>
        <li className="flex items-center gap-1">
          <span
            className="inline-block h-2.5 w-2.5 rounded-sm"
            style={{ background: "#E3181B", opacity: 0.4 }}
          />
          Recovering (0–1 days)
        </li>
        <li className="flex items-center gap-1">
          <span
            className="inline-block h-2.5 w-2.5 rounded-sm"
            style={{ background: "#F59E0B", opacity: 0.4 }}
          />
          Almost ready (2–3 days)
        </li>
        <li className="flex items-center gap-1">
          <span
            className="inline-block h-2.5 w-2.5 rounded-sm"
            style={{ background: "#16A34A", opacity: 0.4 }}
          />
          Ready (4+ days)
        </li>
        <li>Not trained yet</li>
      </ul>
    </div>
  );
}
