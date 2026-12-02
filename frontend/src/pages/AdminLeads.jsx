import { useEffect, useState, useCallback } from "react";
import { Download, RefreshCw, Trash2, ChevronDown, ChevronUp } from "lucide-react";
import axiosInstance from "../utils/axiosInstance";

const STATUSES = ["new", "contacted", "qualified", "converted", "lost"];
const TYPE_LABELS = { unknown: "Not set", job_seeker: "Job Seeker", employer: "Employer" };

const statusStyles = {
    new: "bg-amber-500/15 text-amber-500",
    contacted: "bg-blue-500/15 text-blue-500",
    qualified: "bg-[#8B5CF6]/15 text-[#8B5CF6]",
    converted: "bg-emerald-500/15 text-emerald-500",
    lost: "bg-gray-500/15 text-gray-500",
};

const selectClass = "px-3 py-2 rounded-lg border dark:border-gray-700 bg-white dark:bg-[#121214] dark:text-white text-sm";

const formatDate = (d) => (d ? new Date(d).toLocaleString() : "—");
const prettify = (s) => String(s).replace(/_/g, " ");

const Field = ({ label, value }) => (
    <div>
        <p className="text-xs text-gray-400 dark:text-gray-500 uppercase tracking-wide">{label}</p>
        <p className="text-sm font-medium break-words">{value || "—"}</p>
    </div>
);

const ConfirmModal = ({ name, onCancel, onConfirm }) => (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
        <div className="bg-white dark:bg-[#1a1a1d] rounded-xl p-6 w-full max-w-sm">
            <h3 className="font-bold text-lg mb-2">Delete lead?</h3>
            <p className="text-sm text-gray-500 dark:text-gray-400 mb-6">
                Are you sure you want to permanently delete <span className="font-semibold">{name}</span>? This cannot be undone.
            </p>
            <div className="flex justify-end gap-3">
                <button onClick={onCancel} className="px-4 py-2 rounded-lg text-sm font-medium border dark:border-gray-700">Cancel</button>
                <button onClick={onConfirm} className="px-4 py-2 rounded-lg text-sm font-medium bg-red-500 text-white">Delete</button>
            </div>
        </div>
    </div>
);

const LeadRow = ({ lead, expanded, onToggle, onUpdate, onDelete, onRefetch }) => {
    const [notes, setNotes] = useState(lead.notes || "");
    const [saving, setSaving] = useState(false);
    const [retrying, setRetrying] = useState(false);
    const displayName = lead.fullName || "Unknown name";

    const saveNotes = async () => {
        setSaving(true);
        await onUpdate(lead._id, { notes });
        setSaving(false);
    };

    const retry = async () => {
        setRetrying(true);
        await onRefetch(lead._id);
        setRetrying(false);
    };

    return (
        <div className="border rounded-xl dark:border-gray-700">
            <div className="p-4 flex flex-wrap items-center gap-3">
                <div className="flex-1 min-w-[180px]">
                    <p className="font-bold">{displayName}</p>
                    <p className="text-sm text-gray-500 dark:text-gray-400 break-all">{lead.email || "No email"}{lead.phone ? ` · ${lead.phone}` : ""}</p>
                    <p className="text-xs text-gray-400 dark:text-gray-500 mt-0.5">{formatDate(lead.submittedAt || lead.createdAt)}</p>
                </div>

                <select value={lead.leadType} onChange={(e) => onUpdate(lead._id, { leadType: e.target.value })} className={selectClass}>
                    {Object.entries(TYPE_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>

                <select value={lead.status} onChange={(e) => onUpdate(lead._id, { status: e.target.value })}
                    className={`${selectClass} capitalize font-semibold ${statusStyles[lead.status]}`}>
                    {STATUSES.map((s) => <option key={s} value={s} className="capitalize">{s}</option>)}
                </select>

                <button onClick={onToggle} className="p-2 rounded-lg border dark:border-gray-700" aria-label="Toggle details">
                    {expanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                </button>
            </div>

            {lead.fetchError && (
                <div className="mx-4 mb-4 flex flex-wrap items-center justify-between gap-2 bg-red-500/10 text-red-500 rounded-lg px-3 py-2 text-sm">
                    <span>Could not load details from Facebook: {lead.fetchError}</span>
                    <button onClick={retry} disabled={retrying} className="flex items-center gap-1 font-medium underline disabled:opacity-50">
                        <RefreshCw size={14} className={retrying ? "animate-spin" : ""} /> Retry
                    </button>
                </div>
            )}

            {expanded && (
                <div className="border-t dark:border-gray-700 p-4 space-y-4">
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                        <Field label="City" value={lead.city} />
                        <Field label="Campaign" value={lead.campaignName} />
                        <Field label="Ad" value={lead.adName} />
                        <Field label="Platform" value={lead.platform} />
                    </div>

                    {lead.answers?.length > 0 && (
                        <div>
                            <p className="text-xs text-gray-400 dark:text-gray-500 uppercase tracking-wide mb-2">Form answers</p>
                            <div className="bg-gray-50 dark:bg-[#1a1a1d] rounded-lg p-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
                                {lead.answers.map((a) => (
                                    <Field key={a.name} label={prettify(a.name)} value={a.values?.join(", ")} />
                                ))}
                            </div>
                        </div>
                    )}

                    <div>
                        <p className="text-xs text-gray-400 dark:text-gray-500 uppercase tracking-wide mb-2">Notes</p>
                        <textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Add notes about this lead..."
                            className="w-full px-3 py-2 rounded-lg border dark:border-gray-700 bg-white dark:bg-[#121214] dark:text-white text-sm" />
                        <div className="flex justify-between mt-2">
                            <button onClick={saveNotes} disabled={saving || notes === (lead.notes || "")}
                                className="px-4 py-2 rounded-lg text-sm font-medium bg-[#8B5CF6] text-white disabled:opacity-50">
                                {saving ? "Saving..." : "Save notes"}
                            </button>
                            <button onClick={() => onDelete(lead)} className="flex items-center gap-1 text-red-500 text-sm hover:underline">
                                <Trash2 size={14} /> Delete
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

const AdminLeads = () => {
    const [leads, setLeads] = useState([]);
    const [counts, setCounts] = useState({});
    const [total, setTotal] = useState(0);
    const [pages, setPages] = useState(1);
    const [page, setPage] = useState(1);
    const [status, setStatus] = useState("");
    const [leadType, setLeadType] = useState("");
    const [search, setSearch] = useState("");
    const [debouncedSearch, setDebouncedSearch] = useState("");
    const [loading, setLoading] = useState(true);
    const [expandedId, setExpandedId] = useState(null);
    const [deleteTarget, setDeleteTarget] = useState(null);

    // wait until the admin stops typing before calling the API
    useEffect(() => {
        const t = setTimeout(() => { setDebouncedSearch(search); setPage(1); }, 400);
        return () => clearTimeout(t);
    }, [search]);

    const fetchLeads = useCallback(async () => {
        try {
            setLoading(true);
            const res = await axiosInstance.get("/lead", { params: { page, status, leadType, q: debouncedSearch } });
            if (res.data.success) {
                setLeads(res.data.leads);
                setCounts(res.data.counts);
                setTotal(res.data.total);
                setPages(res.data.pages);
            }
        } catch (error) {
            console.log(error);
        } finally {
            setLoading(false);
        }
    }, [page, status, leadType, debouncedSearch]);

    useEffect(() => { fetchLeads(); }, [fetchLeads]);

    const handleUpdate = async (id, changes) => {
        try {
            const res = await axiosInstance.patch(`/lead/${id}`, changes);
            if (res.data.success) {
                setLeads((prev) => prev.map((l) => (l._id === id ? res.data.lead : l)));
                if (changes.status) fetchLeads(); // refresh the status counters
            }
        } catch (error) {
            alert(error.response?.data?.message || "Could not update lead");
        }
    };

    const handleRefetch = async (id) => {
        try {
            const res = await axiosInstance.post(`/lead/${id}/refetch`);
            if (res.data.success) setLeads((prev) => prev.map((l) => (l._id === id ? res.data.lead : l)));
        } catch (error) {
            alert(error.response?.data?.message || "Could not fetch lead from Facebook");
            fetchLeads();
        }
    };

    const confirmDelete = async () => {
        const { _id } = deleteTarget;
        setDeleteTarget(null);
        try {
            const res = await axiosInstance.delete(`/lead/${_id}`);
            if (res.data.success) fetchLeads();
        } catch (error) {
            alert(error.response?.data?.message || "Could not delete lead");
        }
    };

    const handleExport = async () => {
        try {
            const res = await axiosInstance.get("/lead/export", { params: { status, leadType, q: debouncedSearch }, responseType: "blob" });
            const url = URL.createObjectURL(res.data);
            const a = document.createElement("a");
            a.href = url;
            a.download = "leads.csv";
            a.click();
            URL.revokeObjectURL(url);
        } catch {
            alert("Could not export leads");
        }
    };

    const changeFilter = (setter) => (e) => { setter(e.target.value); setPage(1); };

    return (
        <div className="p-8 min-h-screen bg-white dark:bg-[#121214] dark:text-white">
            {deleteTarget && (
                <ConfirmModal name={deleteTarget.fullName || "this lead"} onCancel={() => setDeleteTarget(null)} onConfirm={confirmDelete} />
            )}

            <div className="flex flex-wrap justify-between items-center gap-3 mb-6">
                <div>
                    <h1 className="text-2xl font-bold">Facebook Leads</h1>
                    <p className="text-sm text-gray-500 dark:text-gray-400">People who submitted your Facebook / Instagram lead ad forms.</p>
                </div>
                <button onClick={handleExport} className="flex items-center gap-2 bg-[#8B5CF6] text-white px-4 py-2 rounded-lg text-sm font-medium">
                    <Download size={16} /> Export CSV
                </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 mb-6">
                {[{ key: "all", label: "All" }, ...STATUSES.map((s) => ({ key: s, label: prettify(s) }))].map((c) => (
                    <button key={c.key} onClick={() => { setStatus(c.key === "all" ? "" : c.key); setPage(1); }}
                        className={`border rounded-xl p-4 text-left dark:border-gray-700 transition-colors ${(status || "all") === c.key ? "border-[#8B5CF6] dark:border-[#8B5CF6]" : ""}`}>
                        <p className="text-xs text-gray-500 dark:text-gray-400 capitalize">{c.label}</p>
                        <p className="text-2xl font-bold mt-1">{counts[c.key] ?? 0}</p>
                    </button>
                ))}
            </div>

            <div className="flex flex-wrap gap-3 mb-6">
                <input type="text" placeholder="Search by name, email, phone, city or campaign..." value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="flex-1 min-w-[220px] border p-2.5 rounded-lg dark:bg-[#1a1a1d] dark:border-gray-700 dark:text-white" />
                <select value={leadType} onChange={changeFilter(setLeadType)} className={selectClass}>
                    <option value="">All types</option>
                    {Object.entries(TYPE_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
            </div>

            {loading && leads.length === 0 ? <p>Loading...</p> : (
                <div className="space-y-3">
                    {leads.length === 0 ? (
                        <p className="text-sm text-gray-500">No leads found.</p>
                    ) : (
                        leads.map((lead) => (
                            <LeadRow key={lead._id} lead={lead}
                                expanded={expandedId === lead._id}
                                onToggle={() => setExpandedId(expandedId === lead._id ? null : lead._id)}
                                onUpdate={handleUpdate} onDelete={setDeleteTarget} onRefetch={handleRefetch} />
                        ))
                    )}
                </div>
            )}

            {pages > 1 && (
                <div className="flex items-center justify-center gap-4 mt-6 text-sm">
                    <button disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="px-4 py-2 rounded-lg border dark:border-gray-700 disabled:opacity-40">Previous</button>
                    <span className="text-gray-500 dark:text-gray-400">Page {page} of {pages} · {total} leads</span>
                    <button disabled={page >= pages} onClick={() => setPage((p) => p + 1)} className="px-4 py-2 rounded-lg border dark:border-gray-700 disabled:opacity-40">Next</button>
                </div>
            )}
        </div>
    );
};

export default AdminLeads;
