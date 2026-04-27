import { useState, useEffect, useCallback } from "react";
import toast from "react-hot-toast";
import api from "../api";
import {
  ShieldCheck,
  LayoutDashboard,
  Building2,
  Stethoscope,
  Users,
  LogOut,
  Eye,
  EyeOff,
  CheckCircle,
  XCircle,
  Clock,
  Activity,
  CalendarCheck,
  UserCheck,
  TrendingUp,
  AlertTriangle,
  Search,
  RefreshCw,
  ChevronDown,
  ChevronUp,
  MapPin,
  FileText,
  ExternalLink,
  Map,
} from "lucide-react";
import {
  PieChart, Pie, Cell, Tooltip, Legend, ResponsiveContainer,
  BarChart, Bar, XAxis, YAxis, CartesianGrid,
  AreaChart, Area,
} from "recharts";
import { MiniSpinner } from "../components/LoadingSpinner";

// api instance from ../api.js auto-attaches JWT Bearer token
const API_BASE = (import.meta.env.VITE_API_URL || "http://localhost:8080/api").replace(/\/api\/?$/, "");

/* ============================================================
   KEY‑ENTRY SCREEN
   ============================================================ */
function KeyEntry({ onAuthenticated }) {
  const [key, setKey] = useState("");
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!key.trim()) return toast.error("Enter the admin key");

    const token = localStorage.getItem("token");
    if (!token) {
      toast.error("Please login first, then open Super Admin.");
      window.location.href = "/login";
      return;
    }

    setLoading(true);
    try {
      await api.get("/api/admin/stats", {
        headers: { "X-Admin-Key": key.trim() },
      });
      sessionStorage.setItem("adminKey", key.trim());
      onAuthenticated(key.trim());
    } catch (err) {
      const status = err?.response?.status;
      const message =
        err?.response?.data?.message ||
        (typeof err?.response?.data === "string" ? err.response.data : "");

      if (status === 401) {
        toast.error("Session expired. Please login again.");
        window.location.href = "/login";
      } else if (status === 403 || /Invalid admin key/i.test(message)) {
        toast.error("Invalid admin key");
      } else {
        toast.error(message || "Unable to validate admin key right now");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-linear-to-br from-slate-900 via-slate-800 to-slate-900">
      <form
        onSubmit={handleSubmit}
        className="bg-white/5 backdrop-blur-lg border border-white/10 rounded-2xl p-8 w-full max-w-md shadow-2xl"
      >
        <div className="flex flex-col items-center mb-6">
          <ShieldCheck className="w-14 h-14 text-indigo-400 mb-3" />
          <h1 className="text-2xl font-bold text-white">MediChotu Admin</h1>
          <p className="text-slate-400 text-sm mt-1">
            Enter your super‑admin key to continue
          </p>
        </div>

        <div className="relative mb-5">
          <input
            type={show ? "text" : "password"}
            value={key}
            onChange={(e) => setKey(e.target.value)}
            placeholder="Admin Secret Key"
            className="w-full px-4 py-3 bg-white/10 border border-white/20 rounded-lg text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 pr-12"
          />
          <button
            type="button"
            onClick={() => setShow(!show)}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
          >
            {show ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full py-3 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg font-semibold transition disabled:opacity-50"
        >
          {loading ? "Verifying..." : "Enter Dashboard"}
        </button>
      </form>
    </div>
  );
}

/* ============================================================
   STAT CARD
   ============================================================ */
function StatCard({ icon: Icon, label, value, color = "indigo" }) {
  const colors = {
    indigo: "from-indigo-500/20 to-indigo-600/10 text-indigo-400 border-indigo-500/30",
    green: "from-emerald-500/20 to-emerald-600/10 text-emerald-400 border-emerald-500/30",
    amber: "from-amber-500/20 to-amber-600/10 text-amber-400 border-amber-500/30",
    red: "from-rose-500/20 to-rose-600/10 text-rose-400 border-rose-500/30",
    cyan: "from-cyan-500/20 to-cyan-600/10 text-cyan-400 border-cyan-500/30",
    purple: "from-purple-500/20 to-purple-600/10 text-purple-400 border-purple-500/30",
  };
  const c = colors[color] || colors.indigo;
  return (
    <div
      className={`bg-linear-to-br ${c} border rounded-xl p-5 flex items-center gap-4`}
    >
      <Icon className="w-8 h-8 shrink-0" />
      <div>
        <p className="text-2xl font-bold text-white">{value ?? "–"}</p>
        <p className="text-xs text-slate-400">{label}</p>
      </div>
    </div>
  );
}

/* ============================================================
   DASHBOARD TAB
   ============================================================ */
const PIE_COLORS = ["#6366f1", "#10b981", "#f59e0b", "#ef4444", "#06b6d4", "#a855f7"];
const STATUS_COLORS = {
  COMPLETED: "#10b981", CONFIRMED: "#6366f1", PENDING: "#f59e0b",
  CANCELLED: "#ef4444", RESCHEDULED: "#06b6d4", NO_SHOW: "#64748b",
};
const SOURCE_COLORS = { ONLINE: "#6366f1", WALK_IN: "#10b981", CHAT: "#f59e0b" };

function DashboardTab({ stats, adminKey }) {
  const [analytics, setAnalytics] = useState(null);
  const [reminderMetrics, setReminderMetrics] = useState(null);
  const [reminderDashboard, setReminderDashboard] = useState(null);
  const [reminderJobs, setReminderJobs] = useState([]);
  const [reminderFilter, setReminderFilter] = useState("ALL");
  const [reminderLoading, setReminderLoading] = useState(false);
  const [retryingJobId, setRetryingJobId] = useState("");
  const [bulkRetrying, setBulkRetrying] = useState(false);

  useEffect(() => {
    if (!adminKey) return;
    api.get("/api/admin/analytics?days=7", { headers: { "X-Admin-Key": adminKey } })
      .then(({ data }) => setAnalytics(data))
      .catch(() => {});
  }, [adminKey]);

  const loadReminderResults = useCallback(async () => {
    if (!adminKey) return;
    setReminderLoading(true);
    const headers = { headers: { "X-Admin-Key": adminKey } };
    const statusQuery = reminderFilter === "ALL" ? "" : `status=${reminderFilter}&`;
    try {
      const [metricsRes, dashboardRes, jobsRes] = await Promise.all([
        api.get("/api/admin/reminders/metrics", headers),
        api.get("/api/admin/reminders/dashboard", headers),
        api.get(`/api/admin/reminders/jobs?${statusQuery}limit=100`, headers),
      ]);
      setReminderMetrics(metricsRes.data || null);
      setReminderDashboard(dashboardRes.data || null);
      setReminderJobs(Array.isArray(jobsRes.data) ? jobsRes.data : []);
    } catch {
      toast.error("Failed to load reminder phase results");
    } finally {
      setReminderLoading(false);
    }
  }, [adminKey, reminderFilter]);

  useEffect(() => {
    loadReminderResults();
  }, [loadReminderResults]);

  const retryJob = async (jobId) => {
    if (!jobId) return;
    setRetryingJobId(jobId);
    try {
      await api.post(`/api/admin/reminders/jobs/${jobId}/retry`, {}, { headers: { "X-Admin-Key": adminKey } });
      toast.success("Job queued for retry");
      loadReminderResults();
    } catch {
      toast.error("Failed to retry job");
    } finally {
      setRetryingJobId("");
    }
  };

  const retryFailedBulk = async () => {
    setBulkRetrying(true);
    try {
      const { data } = await api.post(
        "/api/admin/reminders/retry-failed?limit=100",
        {},
        { headers: { "X-Admin-Key": adminKey } }
      );
      const count = data?.retriedCount ?? 0;
      toast.success(`Queued ${count} failed job(s) for retry`);
      loadReminderResults();
    } catch {
      toast.error("Failed to bulk retry jobs");
    } finally {
      setBulkRetrying(false);
    }
  };

  if (!stats) return <Loader />;

  const hospitalPie = [
    { name: "Verified", value: stats.verifiedHospitals || 0 },
    { name: "Pending", value: stats.pendingHospitals || 0 },
    { name: "Rejected", value: stats.rejectedHospitals || 0 },
  ].filter(d => d.value > 0);

  const doctorPie = [
    { name: "Individual", value: stats.individualDoctors || 0 },
    { name: "Hospital", value: stats.hospitalDoctors || 0 },
  ].filter(d => d.value > 0);

  const statusPie = analytics?.statusBreakdown
    ? Object.entries(analytics.statusBreakdown).map(([name, value]) => ({ name, value }))
    : [];

  const sourcePie = analytics?.sourceBreakdown
    ? Object.entries(analytics.sourceBreakdown).map(([name, value]) => ({ name, value }))
    : [];

  const dailyTrend = analytics?.dailyTrend?.map(d => ({
    ...d,
    date: new Date(d.date).toLocaleDateString("en-IN", { day: "numeric", month: "short" }),
  })) || [];

  const topSpecialties = analytics?.topSpecialties || [];
  const alerts = reminderMetrics?.alerts || [];
  const reminderStats = [
    { label: "Pending", value: reminderMetrics?.pendingJobs ?? 0 },
    { label: "Retry", value: reminderMetrics?.retryJobs ?? 0 },
    { label: "Processing", value: reminderMetrics?.processingJobs ?? 0 },
    { label: "Sent", value: reminderMetrics?.sentJobs ?? 0 },
    { label: "Failed", value: reminderMetrics?.failedJobs ?? 0 },
    { label: "Overdue", value: reminderMetrics?.overdueJobs ?? 0 },
  ];

  const statusClass = (status) => {
    const map = {
      PENDING: "bg-amber-500/20 text-amber-300",
      RETRY: "bg-orange-500/20 text-orange-300",
      PROCESSING: "bg-cyan-500/20 text-cyan-300",
      SENT: "bg-emerald-500/20 text-emerald-300",
      FAILED: "bg-rose-500/20 text-rose-300",
      CANCELLED: "bg-slate-500/20 text-slate-300",
    };
    return map[status] || "bg-slate-500/20 text-slate-300";
  };

  const fmt = (v) => (v ? new Date(v).toLocaleString("en-IN") : "-");

  return (
    <div>
      <h2 className="text-xl font-bold text-white mb-5">Platform Overview</h2>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        <StatCard icon={Building2} label="Total Hospitals" value={stats.totalHospitals} color="indigo" />
        <StatCard icon={CheckCircle} label="Verified Hospitals" value={stats.verifiedHospitals} color="green" />
        <StatCard icon={Clock} label="Pending Hospitals" value={stats.pendingHospitals} color="amber" />
        <StatCard icon={XCircle} label="Rejected Hospitals" value={stats.rejectedHospitals} color="red" />
        <StatCard icon={Stethoscope} label="Total Doctors" value={stats.totalDoctors} color="cyan" />
        <StatCard icon={UserCheck} label="Individual Doctors" value={stats.individualDoctors} color="cyan" />
        <StatCard icon={Building2} label="Hospital Doctors" value={stats.hospitalDoctors} color="cyan" />
        <StatCard icon={Activity} label="Live Doctors Now" value={stats.liveDoctorsNow} color="green" />
        <StatCard icon={Users} label="Total Patients" value={stats.totalPatients} color="purple" />
        <StatCard icon={CalendarCheck} label="Total Appointments" value={stats.totalAppointments} color="indigo" />
        <StatCard icon={TrendingUp} label="Today's Appointments" value={stats.todayAppointments} color="green" />
        <StatCard icon={CheckCircle} label="Completed Appts" value={stats.completedAppointments} color="green" />
        <StatCard icon={AlertTriangle} label="Cancelled Appts" value={stats.cancelledAppointments} color="red" />
        <StatCard icon={Users} label="Receptionists" value={stats.totalReceptionists} color="purple" />
      </div>

      {/* ---- Charts Section ---- */}
      <h2 className="text-xl font-bold text-white mt-10 mb-5">Analytics</h2>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

        {/* Appointment Trend (7 days) */}
        {dailyTrend.length > 0 && (
          <ChartCard title="Appointments — Last 7 Days" span={2}>
            <ResponsiveContainer width="100%" height={250}>
              <AreaChart data={dailyTrend}>
                <defs>
                  <linearGradient id="areaGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#6366f1" stopOpacity={0.4} />
                    <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                <XAxis dataKey="date" tick={{ fill: "#94a3b8", fontSize: 12 }} />
                <YAxis allowDecimals={false} tick={{ fill: "#94a3b8", fontSize: 12 }} />
                <Tooltip contentStyle={{ background: "#1e293b", border: "1px solid #334155", borderRadius: 8, color: "#fff" }} />
                <Area type="monotone" dataKey="count" stroke="#6366f1" fill="url(#areaGrad)" strokeWidth={2} name="Appointments" />
              </AreaChart>
            </ResponsiveContainer>
          </ChartCard>
        )}

        {/* Hospital Status */}
        {hospitalPie.length > 0 && (
          <ChartCard title="Hospital Verification Status">
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie data={hospitalPie} cx="50%" cy="50%" innerRadius={50} outerRadius={80} dataKey="value" paddingAngle={3} label={({ name, value }) => `${name}: ${value}`}>
                  {hospitalPie.map((_, i) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
                </Pie>
                <Tooltip contentStyle={{ background: "#1e293b", border: "1px solid #334155", borderRadius: 8, color: "#fff" }} />
              </PieChart>
            </ResponsiveContainer>
          </ChartCard>
        )}

        {/* Doctor Type Distribution */}
        {doctorPie.length > 0 && (
          <ChartCard title="Doctor Type Distribution">
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie data={doctorPie} cx="50%" cy="50%" innerRadius={50} outerRadius={80} dataKey="value" paddingAngle={3} label={({ name, value }) => `${name}: ${value}`}>
                  {doctorPie.map((_, i) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
                </Pie>
                <Tooltip contentStyle={{ background: "#1e293b", border: "1px solid #334155", borderRadius: 8, color: "#fff" }} />
              </PieChart>
            </ResponsiveContainer>
          </ChartCard>
        )}

        {/* Appointment Status Breakdown */}
        {statusPie.length > 0 && (
          <ChartCard title="Appointment Status Breakdown">
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie data={statusPie} cx="50%" cy="50%" innerRadius={50} outerRadius={80} dataKey="value" paddingAngle={3} label={({ name, value }) => `${name}: ${value}`}>
                  {statusPie.map((d, i) => <Cell key={i} fill={STATUS_COLORS[d.name] || PIE_COLORS[i % PIE_COLORS.length]} />)}
                </Pie>
                <Tooltip contentStyle={{ background: "#1e293b", border: "1px solid #334155", borderRadius: 8, color: "#fff" }} />
                <Legend wrapperStyle={{ color: "#94a3b8", fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
          </ChartCard>
        )}

        {/* Booking Source Distribution */}
        {sourcePie.length > 0 && (
          <ChartCard title="Booking Source Distribution">
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie data={sourcePie} cx="50%" cy="50%" innerRadius={50} outerRadius={80} dataKey="value" paddingAngle={3} label={({ name, value }) => `${name}: ${value}`}>
                  {sourcePie.map((d, i) => <Cell key={i} fill={SOURCE_COLORS[d.name] || PIE_COLORS[i % PIE_COLORS.length]} />)}
                </Pie>
                <Tooltip contentStyle={{ background: "#1e293b", border: "1px solid #334155", borderRadius: 8, color: "#fff" }} />
              </PieChart>
            </ResponsiveContainer>
          </ChartCard>
        )}

        {/* Top Specialties */}
        {topSpecialties.length > 0 && (
          <ChartCard title="Top Specialties by Appointments" span={2}>
            <ResponsiveContainer width="100%" height={250}>
              <BarChart data={topSpecialties} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                <XAxis type="number" allowDecimals={false} tick={{ fill: "#94a3b8", fontSize: 12 }} />
                <YAxis type="category" dataKey="specialty" tick={{ fill: "#94a3b8", fontSize: 11 }} width={120} />
                <Tooltip contentStyle={{ background: "#1e293b", border: "1px solid #334155", borderRadius: 8, color: "#fff" }} />
                <Bar dataKey="count" fill="#6366f1" radius={[0, 6, 6, 0]} name="Appointments" />
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>
        )}
      </div>

      <h2 className="text-xl font-bold text-white mt-10 mb-5">Reminder Phases (Phase 1/2/3)</h2>
      <div className="bg-white/5 border border-white/10 rounded-xl p-5 space-y-5">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <p className="text-sm text-slate-300 font-semibold">Worker Health</p>
            <p className="text-xs text-slate-500">Durable jobs, retry controls, alerts, and retention visibility</p>
          </div>
          <div className="flex items-center gap-2">
            {reminderMetrics?.healthStatus && (
              <span
                className={`px-2 py-1 rounded-full text-xs font-medium ${
                  reminderMetrics.healthStatus === "HEALTHY"
                    ? "bg-emerald-500/20 text-emerald-300"
                    : "bg-rose-500/20 text-rose-300"
                }`}
              >
                {reminderMetrics.healthStatus}
              </span>
            )}
            <button
              onClick={loadReminderResults}
              className="px-3 py-1.5 text-xs rounded-lg bg-white/10 hover:bg-white/20 text-slate-300"
            >
              Refresh
            </button>
            <button
              onClick={retryFailedBulk}
              disabled={bulkRetrying}
              className="px-3 py-1.5 text-xs rounded-lg bg-blue-600 hover:bg-blue-500 text-white disabled:opacity-50"
            >
              {bulkRetrying ? "Retrying..." : "Retry Failed (Bulk)"}
            </button>
          </div>
        </div>

        {reminderLoading ? (
          <Loader />
        ) : (
          <>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
              {reminderStats.map((item) => (
                <div key={item.label} className="bg-white/5 border border-white/10 rounded-lg p-3">
                  <p className="text-lg font-bold text-white">{item.value}</p>
                  <p className="text-xs text-slate-400">{item.label}</p>
                </div>
              ))}
            </div>

            {alerts.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-semibold text-rose-300">Active Alerts</p>
                {alerts.map((alert, idx) => (
                  <div key={`${alert.code}-${idx}`} className="text-xs bg-rose-500/10 border border-rose-500/20 rounded-lg p-2 text-rose-200">
                    {alert.code}: value {alert.currentValue} (threshold {alert.threshold})
                  </div>
                ))}
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="bg-white/5 border border-white/10 rounded-lg p-3">
                <p className="text-xs text-slate-400 mb-2">Next Due Jobs</p>
                {Array.isArray(reminderDashboard?.nextDueJobs) && reminderDashboard.nextDueJobs.length > 0 ? (
                  <div className="space-y-2">
                    {reminderDashboard.nextDueJobs.map((j) => (
                      <div key={j.id} className="text-xs text-slate-300 border border-white/10 rounded p-2">
                        <p className="font-medium text-white">{j.patientName} - Dr. {j.doctorName}</p>
                        <p>Due: {fmt(j.dueAt)}</p>
                        <p>Next Attempt: {fmt(j.nextAttemptAt)}</p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-500">No upcoming jobs.</p>
                )}
              </div>

              <div className="bg-white/5 border border-white/10 rounded-lg p-3">
                <p className="text-xs text-slate-400 mb-2">Failed Job Samples</p>
                {Array.isArray(reminderDashboard?.failedJobSamples) && reminderDashboard.failedJobSamples.length > 0 ? (
                  <div className="space-y-2">
                    {reminderDashboard.failedJobSamples.map((j) => (
                      <div key={j.id} className="text-xs text-slate-300 border border-white/10 rounded p-2">
                        <p className="font-medium text-white">{j.patientName} - Dr. {j.doctorName}</p>
                        <p className="text-rose-300">{j.lastError || "Unknown failure"}</p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-500">No failed samples.</p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2">
              {[
                "ALL",
                "PENDING",
                "RETRY",
                "PROCESSING",
                "FAILED",
                "SENT",
                "CANCELLED",
              ].map((f) => (
                <button
                  key={f}
                  onClick={() => setReminderFilter(f)}
                  className={`px-2 py-1 rounded text-xs ${
                    reminderFilter === f
                      ? "bg-indigo-600 text-white"
                      : "bg-white/10 text-slate-300 hover:bg-white/20"
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>

            <div className="overflow-x-auto rounded-lg border border-white/10">
              <table className="w-full text-xs text-left">
                <thead className="bg-white/5 text-slate-400">
                  <tr>
                    <th className="px-3 py-2">Status</th>
                    <th className="px-3 py-2">Patient</th>
                    <th className="px-3 py-2">Doctor</th>
                    <th className="px-3 py-2">Due</th>
                    <th className="px-3 py-2">Next Attempt</th>
                    <th className="px-3 py-2">Retry</th>
                    <th className="px-3 py-2">Last Error</th>
                    <th className="px-3 py-2">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {reminderJobs.length === 0 ? (
                    <tr>
                      <td className="px-3 py-3 text-slate-500" colSpan={8}>
                        No jobs for selected status.
                      </td>
                    </tr>
                  ) : (
                    reminderJobs.map((job) => (
                      <tr key={job.id} className="hover:bg-white/5">
                        <td className="px-3 py-2">
                          <span className={`px-2 py-0.5 rounded-full ${statusClass(job.status)}`}>{job.status}</span>
                        </td>
                        <td className="px-3 py-2 text-white">{job.patientName || "-"}</td>
                        <td className="px-3 py-2 text-slate-300">{job.doctorName || "-"}</td>
                        <td className="px-3 py-2 text-slate-400">{fmt(job.dueAt)}</td>
                        <td className="px-3 py-2 text-slate-400">{fmt(job.nextAttemptAt)}</td>
                        <td className="px-3 py-2 text-slate-400">{job.retryCount ?? 0}</td>
                        <td className="px-3 py-2 text-rose-300 max-w-70 truncate">{job.lastError || "-"}</td>
                        <td className="px-3 py-2">
                          <button
                            onClick={() => retryJob(job.id)}
                            disabled={retryingJobId === job.id || job.status === "SENT" || job.status === "CANCELLED"}
                            className="px-2 py-1 rounded bg-blue-600 hover:bg-blue-500 text-white disabled:opacity-40"
                          >
                            {retryingJobId === job.id ? "Retrying..." : "Retry"}
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <p className="text-xs text-slate-500">
              Retention policy: sent {reminderDashboard?.retentionPolicy?.sentDays ?? "-"} day(s), cancelled {reminderDashboard?.retentionPolicy?.cancelledDays ?? "-"} day(s).
            </p>
          </>
        )}
      </div>
    </div>
  );
}

function ChartCard({ title, children, span }) {
  return (
    <div className={`bg-white/5 border border-white/10 rounded-xl p-5 ${span === 2 ? "lg:col-span-2" : ""}`}>
      <h3 className="text-sm font-semibold text-slate-300 mb-4">{title}</h3>
      {children}
    </div>
  );
}

/* ============================================================
   HOSPITALS TAB (verify / reject)
   ============================================================ */
function HospitalsTab({ adminKey }) {
  const [hospitals, setHospitals] = useState([]);
  const [filter, setFilter] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const [rejectId, setRejectId] = useState(null);
  const [rejectNote, setRejectNote] = useState("");
  const [expanded, setExpanded] = useState(null);

  const headers = { "X-Admin-Key": adminKey };
  const toAssetUrl = (url) => {
    if (!url) return "";
    if (/^https?:\/\//i.test(url)) return url;
    return `${API_BASE}${url.startsWith("/") ? "" : "/"}${url}`;
  };

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get("/api/admin/hospitals", { headers });
      setHospitals(data);
    } catch {
      toast.error("Failed to load hospitals");
    } finally {
      setLoading(false);
    }
  }, [adminKey]);

  useEffect(() => { load(); }, [load]);

  const verify = async (id) => {
    try {
      await api.put(`/api/admin/hospitals/${id}/verify`, {}, { headers });
      toast.success("Hospital verified");
      load();
    } catch {
      toast.error("Verify failed");
    }
  };

  const reject = async () => {
    if (!rejectId) return;
    try {
      await api.put(`/api/admin/hospitals/${rejectId}/reject`, { note: rejectNote }, { headers });
      toast.success("Hospital rejected");
      setRejectId(null);
      setRejectNote("");
      load();
    } catch {
      toast.error("Reject failed");
    }
  };

  const filtered = filter === "ALL" ? hospitals : hospitals.filter((h) => h.verificationStatus === filter);
  const badge = (status) => {
    const m = { VERIFIED: "bg-emerald-500/20 text-emerald-400", PENDING: "bg-amber-500/20 text-amber-400", REJECTED: "bg-rose-500/20 text-rose-400" };
    return <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${m[status] || "bg-slate-600 text-slate-300"}`}>{status}</span>;
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-5 flex-wrap gap-3">
        <h2 className="text-xl font-bold text-white">Hospitals</h2>
        <div className="flex gap-2 items-center">
          {["ALL", "PENDING", "VERIFIED", "REJECTED"].map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`px-3 py-1 rounded-lg text-xs font-medium transition ${filter === f ? "bg-indigo-600 text-white" : "bg-white/10 text-slate-400 hover:bg-white/20"}`}
            >
              {f}
            </button>
          ))}
          <button onClick={load} className="ml-2 p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-slate-400">
            <RefreshCw size={16} />
          </button>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20"><MiniSpinner size="md" /></div>
      ) : filtered.length === 0 ? (
        <p className="text-slate-500">No hospitals found.</p>
      ) : (
        <div className="space-y-3">
          {filtered.map((h) => (
            <div key={h.id} className="bg-white/5 border border-white/10 rounded-xl p-4">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div className="flex items-center gap-3">
                  <Building2 className="w-5 h-5 text-indigo-400 shrink-0" />
                  <div>
                    <p className="text-white font-semibold">{h.name}</p>
                    <p className="text-slate-400 text-xs">{h.city}{h.state ? `, ${h.state}` : ''} &middot; {h.ownerEmail || h.adminEmails?.[0] || '–'}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {badge(h.verificationStatus)}
                  {h.verificationStatus === "PENDING" && (
                    <>
                      <button onClick={() => verify(h.id)} className="px-3 py-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-medium">Verify</button>
                      <button onClick={() => { setRejectId(h.id); setRejectNote(""); }} className="px-3 py-1 bg-rose-600 hover:bg-rose-500 text-white rounded-lg text-xs font-medium">Reject</button>
                    </>
                  )}
                  <button onClick={() => setExpanded(expanded === h.id ? null : h.id)} className="p-1 text-slate-400 hover:text-white">
                    {expanded === h.id ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                  </button>
                </div>
              </div>
              {expanded === h.id && (
                <div className="mt-3 border-t border-white/10 pt-3 space-y-3">
                  {/* Basic Info Grid */}
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-2 text-xs text-slate-400">
                    <p><span className="text-slate-500">Phone:</span> {h.contactNumber || "–"}</p>
                    <p><span className="text-slate-500">Address:</span> {h.address || "–"}</p>
                    <p><span className="text-slate-500">Type:</span> {h.hospitalType || "–"}</p>
                    <p><span className="text-slate-500">Beds:</span> {h.totalBeds ?? "–"}</p>
                    <p><span className="text-slate-500">Emergency:</span> {h.emergencyServices ? "Yes" : "No"}</p>
                    <p><span className="text-slate-500">Registered:</span> {h.createdAt ? new Date(h.createdAt).toLocaleDateString() : "–"}</p>
                    <p><span className="text-slate-500">Owner Email:</span> {h.ownerEmail || "–"}</p>
                    <p><span className="text-slate-500">Admin Emails:</span> {h.adminEmails?.join(', ') || "–"}</p>
                    <p><span className="text-slate-500">Coordinates:</span> {h.latitude && h.longitude ? `${h.latitude.toFixed(4)}, ${h.longitude.toFixed(4)}` : "Not set"}</p>
                  </div>
                  {h.verificationNote && <p className="text-xs"><span className="text-rose-400">Verification Note:</span> <span className="text-slate-400">{h.verificationNote}</span></p>}

                  {/* Map + Street View + Google Maps links */}
                  {h.latitude && h.longitude && (
                    <div className="space-y-2">
                      <div className="rounded-lg overflow-hidden border border-white/10" style={{ height: '180px' }}>
                        <iframe
                          title={`Map - ${h.name}`}
                          width="100%" height="180"
                          style={{ border: 0 }}
                          loading="lazy"
                          src={`https://www.openstreetmap.org/export/embed.html?bbox=${h.longitude-0.005},${h.latitude-0.003},${h.longitude+0.005},${h.latitude+0.003}&layer=mapnik&marker=${h.latitude},${h.longitude}`}
                        />
                      </div>
                      <div className="flex gap-2">
                        <a href={`https://www.google.com/maps/@${h.latitude},${h.longitude},17z`} target="_blank" rel="noreferrer"
                          className="flex items-center gap-1 px-3 py-1.5 bg-indigo-600/30 border border-indigo-500/30 rounded-lg text-indigo-300 text-xs hover:bg-indigo-600/50 transition">
                          <Map size={12}/> Google Maps
                        </a>
                        <a href={`https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${h.latitude},${h.longitude}`} target="_blank" rel="noreferrer"
                          className="flex items-center gap-1 px-3 py-1.5 bg-cyan-600/30 border border-cyan-500/30 rounded-lg text-cyan-300 text-xs hover:bg-cyan-600/50 transition">
                          <Eye size={12}/> Street View (optional)
                        </a>
                      </div>
                    </div>
                  )}

                  {/* Registration Document */}
                  <div className="p-3 bg-white/5 rounded-lg border border-white/10">
                    <p className="text-xs text-slate-500 font-medium mb-2 flex items-center gap-1"><FileText size={12}/> Registration Document {!h.registrationDocument && <span className="text-amber-400">(Not uploaded — mandatory for verification)</span>}</p>
                    {h.registrationDocument ? (
                      <div className="space-y-2">
                        {h.registrationDocument.match(/\.(jpg|jpeg|png|gif|webp)$/i) ? (
                          <img src={toAssetUrl(h.registrationDocument)} alt="Registration doc" className="max-h-48 rounded-lg border border-white/10 object-contain" />
                        ) : h.registrationDocument.match(/\.pdf$/i) ? (
                          <iframe src={toAssetUrl(h.registrationDocument)} title="Registration doc" className="w-full h-48 rounded-lg border border-white/10" />
                        ) : (
                          <a href={toAssetUrl(h.registrationDocument)} target="_blank" rel="noreferrer" className="text-indigo-400 hover:underline text-xs flex items-center gap-1"><ExternalLink size={12}/> Open Document</a>
                        )}
                        <p className="text-[10px] text-slate-500">Document verified: {h.documentVerified ? '✅ Yes' : '❌ No'}</p>
                      </div>
                    ) : (
                      <p className="text-xs text-slate-600 italic">Hospital has not uploaded any registration document.</p>
                    )}
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Rejection Modal */}
      {rejectId && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50" onClick={() => setRejectId(null)}>
          <div className="bg-slate-800 border border-white/10 rounded-2xl p-6 w-full max-w-md shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-lg font-bold text-white mb-3">Rejection Note</h3>
            <textarea
              rows={3}
              value={rejectNote}
              onChange={(e) => setRejectNote(e.target.value)}
              placeholder="Reason for rejection (optional)"
              className="w-full px-3 py-2 bg-white/10 border border-white/20 rounded-lg text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-rose-500 mb-4"
            />
            <div className="flex justify-end gap-3">
              <button onClick={() => setRejectId(null)} className="px-4 py-2 bg-white/10 hover:bg-white/20 rounded-lg text-slate-300 text-sm">Cancel</button>
              <button onClick={reject} className="px-4 py-2 bg-rose-600 hover:bg-rose-500 rounded-lg text-white font-medium text-sm">Confirm Reject</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ============================================================
   DOCTORS TAB (read‑only)
   ============================================================ */
function DoctorsTab({ adminKey }) {
  const [doctors, setDoctors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  useEffect(() => {
    (async () => {
      try {
        const { data } = await api.get("/api/admin/doctors", { headers: { "X-Admin-Key": adminKey } });
        setDoctors(data);
      } catch {
        toast.error("Failed to load doctors");
      } finally {
        setLoading(false);
      }
    })();
  }, [adminKey]);

  const filtered = doctors.filter(
    (d) =>
      (`${d.firstName} ${d.lastName}` || "").toLowerCase().includes(search.toLowerCase()) ||
      (d.specialty || "").toLowerCase().includes(search.toLowerCase()) ||
      (d.email || "").toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div>
      <div className="flex items-center justify-between mb-5 flex-wrap gap-3">
        <h2 className="text-xl font-bold text-white">Doctors</h2>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search doctors..."
            className="pl-9 pr-4 py-2 bg-white/10 border border-white/20 rounded-lg text-white placeholder-slate-500 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 w-64"
          />
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20"><MiniSpinner size="md" /></div>
      ) : filtered.length === 0 ? (
        <p className="text-slate-500">No doctors found.</p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-white/10">
          <table className="w-full text-sm text-left">
            <thead className="bg-white/5 text-slate-400">
              <tr>
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Email</th>
                <th className="px-4 py-3">Specialty</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Phone</th>
                <th className="px-4 py-3">City</th>
                <th className="px-4 py-3">Live</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {filtered.map((d) => (
                <tr key={d.id} className="hover:bg-white/5">
                  <td className="px-4 py-3 text-white font-medium">Dr. {d.firstName} {d.lastName}</td>
                  <td className="px-4 py-3 text-slate-400">{d.email}</td>
                  <td className="px-4 py-3 text-slate-400">{d.specialty || "–"}</td>
                  <td className="px-4 py-3">
                    <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${d.doctorType === "INDIVIDUAL" ? "bg-cyan-500/20 text-cyan-400" : "bg-indigo-500/20 text-indigo-400"}`}>
                      {d.doctorType}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-slate-400">{d.contact || "–"}</td>
                  <td className="px-4 py-3 text-slate-400">{d.clinicCity || "–"}</td>
                  <td className="px-4 py-3">
                    {d.checkedIn ? (
                      <span className="flex items-center gap-1 text-emerald-400 text-xs"><Activity size={14} /> Online</span>
                    ) : (
                      <span className="text-slate-600 text-xs">Offline</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

/* ============================================================
   PATIENTS TAB (read‑only)
   ============================================================ */
function PatientsTab({ adminKey }) {
  const [patients, setPatients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  useEffect(() => {
    (async () => {
      try {
        const { data } = await api.get("/api/admin/patients", { headers: { "X-Admin-Key": adminKey } });
        setPatients(data);
      } catch {
        toast.error("Failed to load patients");
      } finally {
        setLoading(false);
      }
    })();
  }, [adminKey]);

  const filtered = patients.filter(
    (p) =>
      (`${p.firstName} ${p.lastName}` || "").toLowerCase().includes(search.toLowerCase()) ||
      (p.email || "").toLowerCase().includes(search.toLowerCase()) ||
      (p.contactNumber || "").toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div>
      <div className="flex items-center justify-between mb-5 flex-wrap gap-3">
        <h2 className="text-xl font-bold text-white">Patients</h2>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search patients..."
            className="pl-9 pr-4 py-2 bg-white/10 border border-white/20 rounded-lg text-white placeholder-slate-500 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 w-64"
          />
        </div>
      </div>

      {loading ? (
        <Loader />
      ) : filtered.length === 0 ? (
        <p className="text-slate-500">No patients found.</p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-white/10">
          <table className="w-full text-sm text-left">
            <thead className="bg-white/5 text-slate-400">
              <tr>
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Email</th>
                <th className="px-4 py-3">Phone</th>
                <th className="px-4 py-3">City</th>
                <th className="px-4 py-3">Blood Group</th>
                <th className="px-4 py-3">Gender</th>
                <th className="px-4 py-3">Registered</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {filtered.map((p) => (
                <tr key={p.id} className="hover:bg-white/5">
                  <td className="px-4 py-3 text-white font-medium">{p.firstName} {p.lastName}</td>
                  <td className="px-4 py-3 text-slate-400">{p.email}</td>
                  <td className="px-4 py-3 text-slate-400">{p.contactNumber || "–"}</td>
                  <td className="px-4 py-3 text-slate-400">{p.city || "–"}</td>
                  <td className="px-4 py-3 text-slate-400">{p.bloodGroup || "–"}</td>
                  <td className="px-4 py-3 text-slate-400">{p.gender || "–"}</td>
                  <td className="px-4 py-3 text-slate-400">{p.createdAt ? new Date(p.createdAt).toLocaleDateString() : "–"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

/* ============================================================
   LOADER
   ============================================================ */
/* Spinner replaced - use MiniSpinner from LoadingSpinner component */
function Loader() {
  return (
    <div className="flex items-center justify-center py-20">
      <MiniSpinner size="md" />
    </div>
  );
}

/* ============================================================
   MAIN PAGE (sidebar + content)
   ============================================================ */
const TABS = [
  { key: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { key: "hospitals", label: "Hospitals", icon: Building2 },
  { key: "doctors", label: "Doctors", icon: Stethoscope },
  { key: "patients", label: "Patients", icon: Users },
];

export default function SuperAdminPage() {
  const [adminKey, setAdminKey] = useState(() => sessionStorage.getItem("adminKey") || "");
  const [authenticated, setAuthenticated] = useState(false);
  const [tab, setTab] = useState("dashboard");
  const [stats, setStats] = useState(null);
  const [sidebarOpen, setSidebarOpen] = useState(true);

  // Validate stored key on mount
  useEffect(() => {
    if (!adminKey) return;
    api
      .get("/api/admin/stats", { headers: { "X-Admin-Key": adminKey } })
      .then(({ data }) => {
        setAuthenticated(true);
        setStats(data);
      })
      .catch(() => {
        sessionStorage.removeItem("adminKey");
        setAdminKey("");
      });
  }, []);

  // Refresh stats when navigating to dashboard tab
  useEffect(() => {
    if (!authenticated || tab !== "dashboard") return;
    api
      .get("/api/admin/stats", { headers: { "X-Admin-Key": adminKey } })
      .then(({ data }) => setStats(data))
      .catch(() => toast.error("Stats refresh failed"));
  }, [tab, authenticated]);

  const handleLogout = () => {
    sessionStorage.removeItem("adminKey");
    setAdminKey("");
    setAuthenticated(false);
    setStats(null);
  };

  if (!authenticated) {
    return (
      <KeyEntry
        onAuthenticated={(k) => {
          setAdminKey(k);
          setAuthenticated(true);
          api
            .get("/api/admin/stats", { headers: { "X-Admin-Key": k } })
            .then(({ data }) => setStats(data));
        }}
      />
    );
  }

  return (
    <div className="flex h-screen bg-slate-900 text-white overflow-hidden">
      {/* -------- Sidebar -------- */}
      <aside
        className={`${sidebarOpen ? "w-64" : "w-16"} transition-all duration-300 bg-slate-950 border-r border-white/10 flex flex-col`}
      >
        <div className="flex items-center gap-3 px-4 py-5 border-b border-white/10">
          <ShieldCheck className="w-7 h-7 text-indigo-400 shrink-0" />
          {sidebarOpen && (
            <span className="text-lg font-bold tracking-tight">Admin</span>
          )}
        </div>

        <nav className="flex-1 py-4 space-y-1 px-2">
          {TABS.map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              onClick={() => setTab(key)}
              className={`flex items-center gap-3 w-full px-3 py-2.5 rounded-lg transition text-sm font-medium ${
                tab === key
                  ? "bg-indigo-600/30 text-indigo-300"
                  : "text-slate-400 hover:bg-white/5 hover:text-white"
              }`}
            >
              <Icon size={18} className="shrink-0" />
              {sidebarOpen && label}
            </button>
          ))}
        </nav>

        <div className="border-t border-white/10 p-3">
          <button
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="w-full text-xs text-slate-500 hover:text-slate-300 mb-2 text-center"
          >
            {sidebarOpen ? "Collapse" : "Expand"}
          </button>
          <button
            onClick={handleLogout}
            className="flex items-center gap-2 w-full px-3 py-2 rounded-lg text-rose-400 hover:bg-rose-500/10 transition text-sm font-medium"
          >
            <LogOut size={18} /> {sidebarOpen && "Logout"}
          </button>
        </div>
      </aside>

      {/* -------- Main Content -------- */}
      <main className="flex-1 overflow-y-auto p-6 md:p-8">
        {tab === "dashboard" && <DashboardTab stats={stats} adminKey={adminKey} />}
        {tab === "hospitals" && <HospitalsTab adminKey={adminKey} />}
        {tab === "doctors" && <DoctorsTab adminKey={adminKey} />}
        {tab === "patients" && <PatientsTab adminKey={adminKey} />}
      </main>
    </div>
  );
}
