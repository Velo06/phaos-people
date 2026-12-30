import { useMemo, useState } from "react";
import { router } from "@inertiajs/react";
import AuthenticatedLayout from "@/Layouts/AuthenticatedLayout";
import "@/../css/collaborateur.css";

function getInitials(prenom = "", nom = "") {
  return `${prenom.charAt(0)}${nom.charAt(0)}`.toUpperCase() || "?";
}

function getProgressBarClass(status) {
  switch (status) {
    case "passed":
      return "bg-emerald-500";
    case "in_progress":
      return "bg-blue-500";
    case "failed":
      return "bg-rose-500";
    default:
      return "bg-slate-400";
  }
}

export default function ResultatsFormation({ results }) {
  const rows = results?.data ?? [];
  const [search, setSearch] = useState("");
  const [refreshing, setRefreshing] = useState(false);

  const handleRefresh = () => {
    router.reload({
      only: ["results"],
      onStart: () => setRefreshing(true),
      onFinish: () => setRefreshing(false),
    });
  };

  const stats = useMemo(() => {
    const total = rows.length;
    const passed = rows.filter((r) => r.status === "passed").length;
    const inProgress = rows.filter((r) => r.status === "in_progress").length;

    const validProgress = rows
      .map((r) => Number(r.progress_percent))
      .filter((n) => Number.isFinite(n));

    const avgProgress =
      validProgress.length > 0
        ? Math.round(
            validProgress.reduce((acc, n) => acc + n, 0) / validProgress.length
          )
        : 0;

    return { total, passed, inProgress, avgProgress };
  }, [rows]);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;

    return rows.filter((r) => {
      const fullName = `${r.prenom ?? ""} ${r.nom ?? ""}`.toLowerCase();
      const title = (r.course_title ?? "").toLowerCase();
      return fullName.includes(q) || title.includes(q);
    });
  }, [rows, search]);

  return (
    <AuthenticatedLayout>
      <div className="min-h-screen bg-slate-50 p-4 sm:p-8">
        <div className="mx-auto max-w-7xl space-y-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                Résultats des formations
              </h1>
              <p className="mt-1 text-sm text-slate-500">
                Suivi de l’avancement et des notes des collaborateurs.
              </p>
            </div>
            <button
              type="button"
              onClick={handleRefresh}
              disabled={refreshing}
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:opacity-50"
            >
              {refreshing ? "Actualisation..." : "Actualiser"}
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <p className="text-sm font-medium text-slate-500">Total inscriptions</p>
              <p className="mt-2 text-3xl font-bold text-slate-900">{stats.total}</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <p className="text-sm font-medium text-slate-500">Formations achevées</p>
              <p className="mt-2 text-3xl font-bold text-emerald-600">{stats.passed}</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <p className="text-sm font-medium text-slate-500">En cours</p>
              <p className="mt-2 text-3xl font-bold text-blue-600">{stats.inProgress}</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <p className="text-sm font-medium text-slate-500">Avancement moyen</p>
              <p className="mt-2 text-3xl font-bold text-slate-900">
                {stats.avgProgress} %
              </p>
            </div>
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <div className="border-b border-slate-200 p-4">
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Rechercher un collaborateur ou une formation..."
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 sm:max-w-xs"
              />
            </div>

            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-6 py-3.5">Collaborateur</th>
                    <th className="px-6 py-3.5">Formation</th>
                    <th className="px-6 py-3.5">Avancement</th>
                    <th className="px-6 py-3.5">Note</th>
                    <th className="px-6 py-3.5">Réussie le</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredRows.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-6 py-12 text-center text-slate-500">
                        {rows.length === 0
                          ? "Aucun résultat pour l'instant."
                          : "Aucun résultat ne correspond à votre recherche."}
                      </td>
                    </tr>
                  ) : (
                    filteredRows.map((r) => {
                      const rawProgress = Number(r.progress_percent);
                      const progress = Number.isFinite(rawProgress)
                        ? Math.min(100, Math.max(0, Math.round(rawProgress)))
                        : 0;

                      return (
                        <tr
                          key={`${r.employee_id}-${r.course_code}`}
                          className="transition hover:bg-slate-50/80"
                        >
                          <td className="whitespace-nowrap px-6 py-4">
                            <div className="flex items-center gap-3">
                              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-xs font-semibold text-indigo-700">
                                {getInitials(r.prenom, r.nom)}
                              </div>
                              <span className="font-medium text-slate-900">
                                {r.prenom} {r.nom}
                              </span>
                            </div>
                          </td>
                          <td className="px-6 py-4 font-medium text-slate-700">
                            {r.course_title}
                          </td>
                          <td className="whitespace-nowrap px-6 py-4">
                            <div className="flex items-center gap-3">
                              <div className="h-2 w-24 overflow-hidden rounded-full bg-slate-200">
                                <div
                                  className={`h-full rounded-full transition-all duration-300 ${getProgressBarClass(r.status)}`}
                                  style={{ width: `${progress}%` }}
                                />
                              </div>
                              <span className="w-10 text-right text-xs font-medium text-slate-600">
                                {progress} %
                              </span>
                            </div>
                          </td>
                          <td className="whitespace-nowrap px-6 py-4 font-medium text-slate-900">
                            {r.grade != null ? (
                              <span>
                                {r.grade}{" "}
                                <span className="text-slate-400">/ {r.grade_max}</span>
                              </span>
                            ) : (
                              <span className="text-slate-400">—</span>
                            )}
                          </td>
                          <td className="whitespace-nowrap px-6 py-4 text-slate-600">
                            {r.completed_at
                              ? new Date(r.completed_at).toLocaleDateString("fr-FR")
                              : "—"}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </AuthenticatedLayout>
  );
}
