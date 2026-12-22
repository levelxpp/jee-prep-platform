"use client";

import { useContests } from "@/hooks/useContests";
import { ContestCard } from "@/components/ContestCard";
import { EmptyState, ErrorBox, PageTitle, Spinner } from "@/components/ui";

export default function ContestsPage() {
  const { contests, error, reload } = useContests();
  if (error) return <ErrorBox message={error} onRetry={reload} />;
  if (!contests) return <Spinner />;
  const groups = [
    { title: "Live now", items: contests.filter((c) => c.state === "live") },
    { title: "Upcoming", items: contests.filter((c) => c.state === "upcoming") },
    { title: "Papers and mocks", items: contests.filter((c) => c.state === "open") },
    { title: "Past contests (practice mode)", items: contests.filter((c) => c.state === "ended") },
  ].filter((g) => g.items.length);
  return (
    <>
      <PageTitle title="Tests" subtitle="Live contests, upcoming tests and full past papers." />
      {groups.length === 0 && <EmptyState title="No tests yet" text="An admin can import a paper from the Admin panel." />}
      {groups.map((g) => (
        <section key={g.title} className="mb-10">
          <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-muted">{g.title}</h2>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {g.items.map((c) => <ContestCard key={c.id} c={c} />)}
          </div>
        </section>
      ))}
    </>
  );
}
