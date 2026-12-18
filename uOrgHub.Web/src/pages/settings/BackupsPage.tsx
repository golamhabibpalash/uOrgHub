import { useQuery } from "@tanstack/react-query";
import { CheckCircle2, AlertTriangle, XCircle, Clock, DatabaseBackup, RefreshCw } from "lucide-react";
import StatCard from "../../components/shared/StatCard";
import { getBackupStatus, type BackupHealth, type BackupRun } from "../../api/settings";
import { timeAgo } from "../../utils/format";

const formatDateTime = (iso: string | null) =>
  iso
    ? new Date(iso).toLocaleString("en-GB", {
        day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit",
      })
    : "—";

const formatDuration = (seconds: number | null) =>
  seconds == null ? "—" : seconds < 60 ? `${seconds}s` : `${Math.floor(seconds / 60)}m ${seconds % 60}s`;

const timeUntil = (iso: string | null) => {
  if (!iso) return "—";
  const mins = Math.max(0, Math.round((new Date(iso).getTime() - Date.now()) / 60_000));
  return mins < 60 ? `in ${mins}m` : `in ${Math.floor(mins / 60)}h ${mins % 60}m`;
};

const HEALTH: Record<BackupHealth, { title: string; box: string; icon: typeof CheckCircle2; iconColor: string }> = {
  Healthy: { title: "Backups are healthy", box: "bg-green-50 border-green-200", icon: CheckCircle2, iconColor: "text-green-600" },
  Overdue: { title: "Backup overdue", box: "bg-amber-50 border-amber-200", icon: AlertTriangle, iconColor: "text-amber-600" },
  Failed: { title: "Last backup failed", box: "bg-red-50 border-red-200", icon: XCircle, iconColor: "text-red-600" },
  NoRunsYet: { title: "No backup has run yet", box: "bg-blue-50 border-blue-200", icon: Clock, iconColor: "text-blue-600" },
  NotConfigured: { title: "Backups not configured", box: "bg-gray-50 border-gray-200", icon: DatabaseBackup, iconColor: "text-gray-500" },
};

const STATUS_BADGE: Record<string, string> = {
  OK: "bg-green-100 text-green-700",
  PARTIAL: "bg-amber-100 text-amber-700",
  FAILED: "bg-red-100 text-red-700",
};

/**
 * Read-only status of the nightly backup (deploy/backup on the server). The history is a small
 * fixed-size file, not a server-paged list, so it renders as a plain table rather than DataGrid.
 */
export default function BackupsPage() {
  const { data, isLoading, isFetching, refetch } = useQuery({
    queryKey: ["backup-status"],
    queryFn: getBackupStatus,
    refetchInterval: 60_000,
  });
  const status = data?.data?.data;

  if (isLoading) return <p className="text-sm text-gray-400">Loading backup status…</p>;
  if (!status) return <p className="text-sm text-gray-400">Backup status is unavailable.</p>;

  const health = HEALTH[status.health] ?? HEALTH.NotConfigured;
  const HealthIcon = health.icon;
  const okRuns = status.runs.filter((r) => r.status === "OK").length;
  const configured = status.health !== "NotConfigured";

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-base font-medium text-gray-900">Backups</h2>
          <p className="text-xs text-gray-400">
            Nightly backup of the database and uploaded files, copied to a separate backup server
          </p>
        </div>
        <button
          onClick={() => refetch()}
          className="flex items-center gap-2 border border-gray-200 text-gray-600 text-sm px-3 py-2 rounded-lg hover:bg-gray-50"
        >
          <RefreshCw size={14} className={isFetching ? "animate-spin" : ""} /> Refresh
        </button>
      </div>

      <div className={`flex items-start gap-3 border rounded-xl p-4 ${health.box}`}>
        <HealthIcon size={20} className={`mt-0.5 shrink-0 ${health.iconColor}`} />
        <div>
          <p className="text-sm font-medium text-gray-900">{health.title}</p>
          <p className="text-xs text-gray-600 mt-0.5">{status.message}</p>
        </div>
      </div>

      {configured && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <StatCard
            label="Last successful backup"
            value={status.lastSuccessfulRun?.finishedAt ? timeAgo(status.lastSuccessfulRun.finishedAt) : "Never"}
            sub={status.lastSuccessfulRun ? `${formatDateTime(status.lastSuccessfulRun.finishedAt)} · ${status.lastSuccessfulRun.size}` : undefined}
          />
          <StatCard
            label="Next backup"
            value={timeUntil(status.nextRunAt)}
            sub={status.scheduleTime
              ? `${formatDateTime(status.nextRunAt)} · daily at ${status.scheduleTime}${status.scheduleTimeZone ? ` ${status.scheduleTimeZone}` : ""}`
              : undefined}
          />
          <StatCard
            label="Kept off-site"
            value={status.offsiteEnabled && status.retentionDays ? `${status.retentionDays} days` : "Off"}
            sub={status.offsiteEnabled
              ? `Backup server ${status.offsiteHost ?? ""} · ${status.localRetentionDays ?? "?"} days on this server`
              : "Only kept on this server"}
            subColor={status.offsiteEnabled ? "text-gray-400" : "text-amber-600"}
          />
          <StatCard
            label="Recent runs"
            value={`${okRuns} / ${status.runs.length}`}
            sub="successful, in the history below"
          />
        </div>
      )}

      {configured && (
        <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-gray-100">
            <p className="text-sm font-medium text-gray-900">History</p>
            <p className="text-xs text-gray-400">One line per backup run, newest first</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 text-xs text-gray-500">
                <tr>
                  <th className="text-left font-medium px-4 py-2">Started</th>
                  <th className="text-left font-medium px-4 py-2">Result</th>
                  <th className="text-right font-medium px-4 py-2">Size</th>
                  <th className="text-right font-medium px-4 py-2">Database</th>
                  <th className="text-right font-medium px-4 py-2">Files</th>
                  <th className="text-left font-medium px-4 py-2">Off-site copy</th>
                  <th className="text-right font-medium px-4 py-2">Took</th>
                  <th className="text-left font-medium px-4 py-2">Old backups removed</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {status.runs.length === 0 && (
                  <tr>
                    <td colSpan={8} className="px-4 py-6 text-center text-xs text-gray-400">No backups have run yet</td>
                  </tr>
                )}
                {status.runs.map((run: BackupRun, i) => (
                  <tr key={`${run.archive}-${i}`} className="text-gray-700">
                    <td className="px-4 py-2 whitespace-nowrap">{formatDateTime(run.startedAt)}</td>
                    <td className="px-4 py-2">
                      <span className={`text-xs px-2 py-0.5 rounded-full ${STATUS_BADGE[run.status] ?? "bg-gray-100 text-gray-600"}`}>
                        {run.status}
                      </span>
                      {run.status !== "OK" && <p className="text-xs text-gray-500 mt-1">{run.message}</p>}
                    </td>
                    <td className="px-4 py-2 text-right whitespace-nowrap">{run.size}</td>
                    <td className="px-4 py-2 text-right whitespace-nowrap">{run.dbDumpSize}</td>
                    <td className="px-4 py-2 text-right">{run.uploadFiles ?? "—"}</td>
                    <td className="px-4 py-2">
                      {run.offsite === "ok" ? "Copied & verified" : run.offsite === "skipped" ? "Not copied" : "Failed"}
                    </td>
                    <td className="px-4 py-2 text-right whitespace-nowrap">{formatDuration(run.durationSeconds)}</td>
                    <td className="px-4 py-2 text-xs text-gray-500">
                      {run.prunedOffsite + run.prunedLocal === 0
                        ? "—"
                        : `${run.prunedOffsite} off-site, ${run.prunedLocal} here`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
