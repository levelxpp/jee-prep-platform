"use client";

// GitHub-style activity grid for the last 26 weeks (questions answered per day, IST).
export function Heatmap({ data }: { data: Record<string, number> }) {
  const today = new Date();
  const days: { date: string; count: number }[] = [];
  for (let i = 181; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    const key = d.toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
    days.push({ date: key, count: data[key] ?? 0 });
  }
  const pad = new Date(days[0].date).getDay();
  const cells = [...Array(pad).fill(null), ...days];
  const color = (n: number) => (n === 0 ? "#141d35" : n < 5 ? "#78350f" : n < 15 ? "#b45309" : n < 30 ? "#d97706" : "#f59e0b");
  return (
    <div className="overflow-x-auto">
      <div className="grid w-max grid-flow-col grid-rows-7 gap-1">
        {cells.map((c, i) =>
          c ? <div key={i} title={`${c.date}: ${c.count} answered`} className="h-3 w-3 rounded-sm" style={{ background: color(c.count) }} /> : <div key={i} className="h-3 w-3" />,
        )}
      </div>
    </div>
  );
}
