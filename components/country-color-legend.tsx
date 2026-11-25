"use client";

type Entry = { name: string; color: string };

export function CountryColorLegend({
  entries,
  className = "",
}: {
  entries: Entry[];
  className?: string;
}) {
  const unique = entries.filter(
    (e, i, arr) =>
      e.name &&
      e.color &&
      arr.findIndex((x) => x.name === e.name) === i,
  );
  if (unique.length === 0) return null;

  return (
    <ul
      className={`flex flex-wrap gap-x-4 gap-y-2 text-sm ${className}`}
      aria-label="Country colors"
    >
      {unique.map((e) => (
        <li key={e.name} className="flex items-center gap-2">
          <span
            className="inline-block size-3 rounded-full border border-white/30"
            style={{ backgroundColor: e.color }}
            aria-hidden
          />
          <span className="font-medium" style={{ color: e.color }}>
            {e.name}
          </span>
        </li>
      ))}
    </ul>
  );
}

export function ColoredName({
  name,
  color,
  className = "",
}: {
  name: string;
  color?: string | null;
  className?: string;
}) {
  return (
    <span
      className={className}
      style={color ? { color } : undefined}
    >
      {name}
    </span>
  );
}
