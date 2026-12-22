"use client";

import { useState } from "react";
import { useSession } from "@/hooks/useSession";
import { ErrorBox, PageTitle, Spinner } from "@/components/ui";
import { Overview } from "@/components/admin/Overview";
import { ImportPaper } from "@/components/admin/ImportPaper";
import { ExamsAdmin } from "@/components/admin/ExamsAdmin";
import { ContestsAdmin } from "@/components/admin/ContestsAdmin";
import { QuestionsAdmin } from "@/components/admin/QuestionsAdmin";

const TABS = ["Overview", "Contests", "Questions", "Exams", "Import"] as const;

export default function AdminPage() {
  const { isAdmin, loading } = useSession();
  const [tab, setTab] = useState<(typeof TABS)[number]>("Overview");
  if (loading) return <Spinner />;
  // The database enforces admin rights on every write; this check only hides the UI.
  if (!isAdmin) return <ErrorBox message="This page is for admins only." />;
  return (
    <>
      <PageTitle title="Admin" subtitle="Manage exams, contests and questions." />
      <div className="mb-6 flex gap-1 overflow-x-auto border-b border-line">
        {TABS.map((t) => (
          <button key={t} onClick={() => setTab(t)} className={`border-b-2 px-4 py-2.5 text-sm font-semibold ${tab === t ? "border-accent text-slate-900" : "border-transparent text-muted hover:text-blue-700"}`}>{t}</button>
        ))}
      </div>
      {tab === "Overview" && <Overview />}
      {tab === "Contests" && <ContestsAdmin />}
      {tab === "Questions" && <QuestionsAdmin />}
      {tab === "Exams" && <ExamsAdmin />}
      {tab === "Import" && <ImportPaper />}
    </>
  );
}
