'use client';

import React, { useState, useEffect } from 'react';
import {
  Briefcase,
  Building2,
  Mail,
  Send,
  CheckCircle2,
  BookOpen,
  Cpu,
  Plus,
  RefreshCw,
  Search,
  Download,
  Edit3,
  Eye,
  X,
} from 'lucide-react';
import { DEFAULT_DIVISIONS } from '@/lib/company/identity';

const CRM_STAGES = [
  'ALL',
  'NEW',
  'CONTACTED',
  'UNDER_DISCUSSION',
  'FOLLOW_UP',
  'QUALIFIED',
  'PROPOSAL_SENT',
  'CONVERTED',
  'CLOSED',
  'ARCHIVED',
] as const;

function sanitizeCsvCell(val: any): string {
  const raw = String(val ?? '').replace(/\r?\n/g, ' ').trim();
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

export default function AdminCrmHubPage() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [stageFilter, setStageFilter] = useState('ALL');
  const [divisionFilter, setDivisionFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [serviceDivisionFilter, setServiceDivisionFilter] = useState('ALL');
  const [inspectLead, setInspectLead] = useState<any>(null);
  const [leadUpdateForm, setLeadUpdateForm] = useState({
    stage: 'NEW',
    priority: 'MEDIUM',
    assignedTo: '',
    followUpDate: '',
    notes: '',
  });
  const [editingService, setEditingService] = useState<any>(null);
  const [outreachLead, setOutreachLead] = useState<any>(null);
  const [outreachForm, setOutreachForm] = useState({ channel: 'EMAIL', subject: '', message: '' });
  const [newLeadOpen, setNewLeadOpen] = useState(false);
  const [newLead, setNewLead] = useState({ name: '', organization: '', email: '', phone: '', subject: '', priority: 'MEDIUM' });
  const [newCourseOpen, setNewCourseOpen] = useState(false);
  const [newCourse, setNewCourse] = useState({ title: '', subtitle: '', category: 'AI & Technology', level: 'Beginner', durationLabel: 'Self-Paced', accessType: 'OPEN' });
  const [newInternOpen, setNewInternOpen] = useState(false);
  const [newIntern, setNewIntern] = useState({ title: '', department: 'Academic Programs', location: 'Mudigubba / Remote', mode: 'Hybrid', duration: '3 Months', stipendLabel: 'Certificate', description: '' });
  const [newProjOpen, setNewProjOpen] = useState(false);
  const [newProj, setNewProj] = useState({ title: '', category: 'Applied AI', summary: '' });
  const [newSrvOpen, setNewSrvOpen] = useState(false);
  const [newSrv, setNewSrv] = useState({
    divisionId: 'education-training',
    title: '',
    audience: 'Students, educators and institutions.',
    summary: '',
    whatItInvolves: '',
    focusAreasText: '',
    ctaLabel: 'Discuss Your Requirements',
  });
  const [showArchived, setShowArchived] = useState(false);
  const [toast, setToast] = useState('');

  const loadCrm = () => {
    setLoading(true);
    fetch(`/api/admin/crm?_t=${Date.now()}`, { cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => setData(d))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadCrm();
  }, []);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 4000);
  };

  const handleStageChange = async (leadId: string, stage: string) => {
    const res = await fetch('/api/admin/crm', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'UPDATE_LEAD', leadId, stage }),
    });
    if (res.ok) {
      showToast(`Lead stage updated to ${stage}.`);
      loadCrm();
    }
  };

  const handleAddLead = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/admin/crm', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'ADD_LEAD', ...newLead }),
    });
    if (res.ok) {
      showToast('CRM enquiry added.');
      setNewLeadOpen(false);
      setNewLead({ name: '', organization: '', email: '', phone: '', subject: '', priority: 'MEDIUM' });
      loadCrm();
    }
  };

  const handleSendOutreach = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!outreachLead) return;
    const res = await fetch('/api/admin/crm', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'SEND_FOLLOWUP',
        leadId: outreachLead.id,
        channel: outreachForm.channel,
        subject: outreachForm.subject,
        message: outreachForm.message,
      }),
    });
    const d = await res.json();
    if (res.ok) {
      showToast(`Automated follow-up dispatched (${d.automationResult?.overallStatus || 'OK'}).`);
      setOutreachLead(null);
    } else {
      showToast(d.error || 'Could not dispatch follow-up.');
    }
  };

  const handleToggleItem = async (payload: any, label: string) => {
    const res = await fetch('/api/admin/crm', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      showToast(`${label} updated.`);
      loadCrm();
    }
  };

  if (loading && !data) {
    return (
      <div className="flex justify-center py-16">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-teal-600" />
      </div>
    );
  }

  const leads = (data?.leads || []).filter((l: any) => {
    if (stageFilter !== 'ALL' && l.stage !== stageFilter) return false;
    if (divisionFilter !== 'ALL' && l.divisionId !== divisionFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      const hay = `${l.name || ''} ${l.email || ''} ${l.phone || ''} ${l.subject || ''} ${l.serviceName || ''} ${l.divisionName || ''} ${l.organization || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const handleExportCsv = () => {
    const header = [
      'ID',
      'Source',
      'Stage',
      'Division',
      'Service',
      'Name',
      'Email',
      'Phone',
      'Organization',
      'Subject',
      'Preferred Contact',
      'Assigned To',
      'Follow-Up Date',
      'Notes',
      'Created At',
    ];
    const rows = leads.map((l: any) =>
      [
        l.id,
        l.source,
        l.stage,
        l.divisionName || '',
        l.serviceName || '',
        l.name,
        l.email || '',
        l.phone || '',
        l.organization || '',
        l.subject || '',
        l.preferredContactMethod || '',
        l.assignedTo || '',
        l.followUpDate || '',
        l.notes || '',
        l.createdAt || '',
      ]
        .map(sanitizeCsvCell)
        .join(',')
    );
    const blob = new Blob([[header.map(sanitizeCsvCell).join(','), ...rows].join('\n')], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pragathi-crm-enquiries-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSaveLeadDetails = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inspectLead) return;
    const res = await fetch('/api/admin/crm', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'UPDATE_LEAD',
        leadId: inspectLead.id,
        stage: leadUpdateForm.stage,
        priority: leadUpdateForm.priority,
        assignedTo: leadUpdateForm.assignedTo,
        followUpDate: leadUpdateForm.followUpDate,
        notes: leadUpdateForm.notes,
      }),
    });
    if (res.ok) {
      showToast('Enquiry details, assignment & history updated.');
      setInspectLead(null);
      loadCrm();
    }
  };

  const handleSaveServiceEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingService) return;
    const res = await fetch('/api/admin/crm', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'UPDATE_SERVICE',
        serviceId: editingService.id,
        title: editingService.title,
        divisionId: editingService.divisionId,
        audience: editingService.audience,
        summary: editingService.summary,
        whatItInvolves: editingService.whatItInvolves,
        focusAreas: String(editingService.focusAreasText || '')
          .split(',')
          .map((s: string) => s.trim())
          .filter(Boolean),
        benefits: String(editingService.benefitsText || '')
          .split('\n')
          .map((s: string) => s.trim())
          .filter(Boolean),
        ctaLabel: editingService.ctaLabel,
      }),
    });
    if (res.ok) {
      showToast(`${editingService.title} updated.`);
      setEditingService(null);
      loadCrm();
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
            Enterprise CRM, Enquiries &amp; Platform Services Hub
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Unified lead pipeline across School Partnerships, Contact Enquiries, Internship Applications, Open Learners, Courses &amp; Projects.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setNewLeadOpen(!newLeadOpen)}
            className="px-4 py-2 bg-teal-600 hover:bg-teal-700 text-white rounded-xl text-xs font-bold inline-flex items-center space-x-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add CRM Lead</span>
          </button>
          <button
            type="button"
            onClick={loadCrm}
            className="px-3.5 py-2 bg-white border border-slate-200 hover:bg-slate-50 rounded-xl text-xs font-bold text-slate-700 inline-flex items-center space-x-1.5 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {toast && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center space-x-2">
          <CheckCircle2 className="w-4 h-4" />
          <span>{toast}</span>
        </div>
      )}

      {/* Executive CRM Metrics */}
      <div className="grid grid-cols-2 md:grid-cols-6 gap-3">
        <div className="bg-white p-4 rounded-2xl border border-slate-200">
          <span className="text-[11px] font-semibold text-slate-500">Total CRM Leads</span>
          <p className="text-2xl font-black text-slate-900 mt-1">{data?.metrics?.totalLeads ?? 0}</p>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200">
          <span className="text-[11px] font-semibold text-slate-500">New Enquiries</span>
          <p className="text-2xl font-black text-amber-600 mt-1">{data?.metrics?.newLeads ?? 0}</p>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200">
          <span className="text-[11px] font-semibold text-slate-500">Converted</span>
          <p className="text-2xl font-black text-emerald-700 mt-1">{data?.metrics?.convertedLeads ?? 0}</p>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200">
          <span className="text-[11px] font-semibold text-slate-500">Internship Apps</span>
          <p className="text-2xl font-black text-indigo-700 mt-1">{data?.metrics?.internshipApps ?? 0}</p>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200">
          <span className="text-[11px] font-semibold text-slate-500">Open Learners</span>
          <p className="text-2xl font-black text-teal-700 mt-1">{data?.metrics?.publicLearners ?? 0}</p>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200">
          <span className="text-[11px] font-semibold text-slate-500">Parent Accounts</span>
          <p className="text-2xl font-black text-slate-900 mt-1">{data?.metrics?.parentAccounts ?? 0}</p>
        </div>
      </div>

      {newLeadOpen && (
        <form onSubmit={handleAddLead} className="bg-white p-6 rounded-2xl border border-slate-200 space-y-4">
          <h3 className="text-sm font-bold text-slate-900">Record New Institutional / Business Enquiry</h3>
          <div className="grid sm:grid-cols-3 gap-3">
            <input required placeholder="Contact Name" value={newLead.name} onChange={(e) => setNewLead({ ...newLead, name: e.target.value })} className="text-xs px-3 py-2.5 border border-slate-300 rounded-xl bg-slate-50" />
            <input placeholder="School / Organization" value={newLead.organization} onChange={(e) => setNewLead({ ...newLead, organization: e.target.value })} className="text-xs px-3 py-2.5 border border-slate-300 rounded-xl bg-slate-50" />
            <input placeholder="Email" value={newLead.email} onChange={(e) => setNewLead({ ...newLead, email: e.target.value })} className="text-xs px-3 py-2.5 border border-slate-300 rounded-xl bg-slate-50" />
            <input placeholder="Phone" value={newLead.phone} onChange={(e) => setNewLead({ ...newLead, phone: e.target.value })} className="text-xs px-3 py-2.5 border border-slate-300 rounded-xl bg-slate-50" />
            <input required placeholder="Enquiry Subject" value={newLead.subject} onChange={(e) => setNewLead({ ...newLead, subject: e.target.value })} className="text-xs px-3 py-2.5 border border-slate-300 rounded-xl bg-slate-50 sm:col-span-2" />
          </div>
          <button type="submit" className="px-4 py-2 bg-brand-navy text-white rounded-xl text-xs font-bold cursor-pointer">
            Save CRM Lead
          </button>
        </form>
      )}

      {/* CRM Pipeline Table */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <h2 className="text-base font-bold text-slate-900 flex items-center space-x-2">
            <Building2 className="w-4 h-4 text-teal-600" />
            <span>Business Enquiries &amp; CRM Pipeline ({leads.length})</span>
          </h2>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search name, email, phone or service..."
                className="text-xs pl-8 pr-3 py-1.5 rounded-lg border border-slate-300 bg-slate-50 w-56"
              />
            </div>

            <select
              value={divisionFilter}
              onChange={(e) => setDivisionFilter(e.target.value)}
              className="text-xs px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white font-semibold"
            >
              <option value="ALL">All Divisions</option>
              {DEFAULT_DIVISIONS.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={handleExportCsv}
              className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {CRM_STAGES.map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStageFilter(st)}
              className={`px-3 py-1 rounded-full text-[11px] font-bold cursor-pointer ${
                stageFilter === st ? 'bg-brand-navy text-white' : 'bg-slate-100 text-slate-600'
              }`}
            >
              {st.replace(/_/g, ' ')}
            </button>
          ))}
        </div>

        {leads.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500 bg-slate-50 rounded-xl border border-dashed border-slate-200">
            No enquiries match the active CRM filter criteria.
          </div>
        ) : (
          <div className="space-y-3">
            {leads.map((lead: any) => (
              <div key={lead.id} className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="px-2 py-0.5 rounded bg-indigo-100 text-indigo-800 font-bold text-[10px]">
                      {lead.source}
                    </span>
                    {lead.divisionName && (
                      <span className="px-2 py-0.5 rounded bg-teal-100 text-teal-800 font-bold text-[10px]">
                        {lead.divisionName}
                      </span>
                    )}
                    {lead.isMinor && (
                      <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 font-bold text-[10px]">
                        MINOR / GUARDIAN
                      </span>
                    )}
                    <strong className="text-slate-900">{lead.name}</strong>
                    {lead.organization && <span className="text-slate-500">({lead.organization})</span>}
                  </div>
                  <p className="text-xs font-semibold text-slate-800">
                    {lead.serviceName || lead.subject}
                  </p>
                  <p className="text-[11px] text-slate-500 font-mono">
                    {lead.email || 'No email'} • {lead.phone || 'No phone'}
                    {lead.preferredContactMethod ? ` • Pref: ${lead.preferredContactMethod}` : ''}
                    {lead.assignedTo ? ` • Owner: ${lead.assignedTo}` : ''}
                    {lead.followUpDate ? ` • Follow-up: ${lead.followUpDate}` : ''}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <select
                    value={lead.stage}
                    onChange={(e) => handleStageChange(lead.id, e.target.value)}
                    className="text-xs font-bold px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white"
                  >
                    {CRM_STAGES.filter((s) => s !== 'ALL').map((st) => (
                      <option key={st} value={st}>
                        {st.replace(/_/g, ' ')}
                      </option>
                    ))}
                  </select>

                  <button
                    type="button"
                    onClick={() => {
                      setInspectLead(lead);
                      setLeadUpdateForm({
                        stage: lead.stage || 'NEW',
                        priority: lead.priority || 'MEDIUM',
                        assignedTo: lead.assignedTo || '',
                        followUpDate: lead.followUpDate || '',
                        notes: lead.notes || '',
                      });
                    }}
                    className="px-2.5 py-1.5 bg-white border border-slate-300 hover:bg-slate-100 text-slate-800 rounded-lg text-xs font-bold inline-flex items-center space-x-1 cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>Details</span>
                  </button>

                  {(lead.email || lead.phone) && (
                    <button
                      type="button"
                      onClick={() => {
                        setOutreachLead(lead);
                        setOutreachForm({
                          channel: lead.email ? 'EMAIL' : 'WHATSAPP',
                          subject: `Regarding: ${lead.serviceName || lead.subject}`,
                          message: `Hello ${lead.name},\n\nThank you for connecting with PRAGATHI LEARNSPACES PRIVATE LIMITED. Our team is reviewing your enquiry and would be glad to discuss your requirements.`,
                        });
                      }}
                      className="px-3 py-1.5 bg-teal-600 hover:bg-teal-700 text-white rounded-lg text-xs font-bold inline-flex items-center space-x-1 cursor-pointer"
                    >
                      <Mail className="w-3.5 h-3.5" />
                      <span>Follow Up</span>
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Lead Inspect & Assignment Modal */}
      {inspectLead && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 space-y-5 shadow-xl my-8">
            <div className="flex items-start justify-between border-b border-slate-100 pb-3">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-teal-700">
                  {inspectLead.source} {inspectLead.divisionName ? `· ${inspectLead.divisionName}` : ''}
                </span>
                <h3 className="text-lg font-extrabold text-slate-900 mt-0.5">{inspectLead.name}</h3>
                <p className="text-xs text-slate-500">
                  {inspectLead.email || '-'} · {inspectLead.phone || '-'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInspectLead(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {inspectLead.isMinor && (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
                <strong>Minor Guardian Details:</strong> {inspectLead.guardianName || '-'} ·{' '}
                {inspectLead.guardianContact || '-'}
              </div>
            )}

            {inspectLead.extraDetails && Object.keys(inspectLead.extraDetails).length > 0 && (
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1">
                <div className="font-bold text-slate-700 mb-1">Submitted Service Details</div>
                {Object.entries(inspectLead.extraDetails).map(([k, v]) => (
                  <div key={k}>
                    <strong className="text-slate-700">{k}:</strong>{' '}
                    <span className="text-slate-600">{String(v)}</span>
                  </div>
                ))}
              </div>
            )}

            <form onSubmit={handleSaveLeadDetails} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Status</label>
                  <select
                    value={leadUpdateForm.stage}
                    onChange={(e) => setLeadUpdateForm({ ...leadUpdateForm, stage: e.target.value })}
                    className="w-full px-2.5 py-2 border border-slate-300 rounded-lg bg-white font-semibold"
                  >
                    {CRM_STAGES.filter((s) => s !== 'ALL').map((st) => (
                      <option key={st} value={st}>
                        {st.replace(/_/g, ' ')}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Priority</label>
                  <select
                    value={leadUpdateForm.priority}
                    onChange={(e) => setLeadUpdateForm({ ...leadUpdateForm, priority: e.target.value })}
                    className="w-full px-2.5 py-2 border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="LOW">LOW</option>
                    <option value="MEDIUM">MEDIUM</option>
                    <option value="HIGH">HIGH</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Assigned To</label>
                  <input
                    type="text"
                    value={leadUpdateForm.assignedTo}
                    onChange={(e) => setLeadUpdateForm({ ...leadUpdateForm, assignedTo: e.target.value })}
                    placeholder="Team member"
                    className="w-full px-2.5 py-2 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Follow-Up Date</label>
                  <input
                    type="date"
                    value={leadUpdateForm.followUpDate}
                    onChange={(e) => setLeadUpdateForm({ ...leadUpdateForm, followUpDate: e.target.value })}
                    className="w-full px-2.5 py-2 border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-600 mb-1">Requirements / Internal Notes</label>
                <textarea
                  rows={3}
                  value={leadUpdateForm.notes}
                  onChange={(e) => setLeadUpdateForm({ ...leadUpdateForm, notes: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setInspectLead(null)}
                  className="px-4 py-2 rounded-lg bg-slate-100 font-bold text-slate-700"
                >
                  Close
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 font-bold text-white"
                >
                  Save CRM Update
                </button>
              </div>
            </form>

            {Array.isArray(inspectLead.history) && inspectLead.history.length > 0 && (
              <div className="border-t border-slate-100 pt-3 space-y-1.5">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Enquiry Activity History
                </div>
                <div className="max-h-32 overflow-y-auto space-y-1 text-[11px] text-slate-600">
                  {inspectLead.history.map((h: any) => (
                    <div key={h.id} className="flex items-center justify-between gap-2 bg-slate-50 px-2.5 py-1 rounded">
                      <span>
                        <strong>{h.action}</strong> ({h.actor}){h.note ? ` — ${h.note}` : ''}
                      </span>
                      <span className="font-mono text-[10px] text-slate-400">
                        {String(h.timestamp || '').slice(0, 16).replace('T', ' ')}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Outreach Modal */}
      {outreachLead && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <form onSubmit={handleSendOutreach} className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-xl">
            <h3 className="text-base font-bold text-slate-900">Automated Follow-Up: {outreachLead.name}</h3>
            <select
              value={outreachForm.channel}
              onChange={(e) => setOutreachForm({ ...outreachForm, channel: e.target.value })}
              className="w-full text-xs px-3 py-2 border border-slate-300 rounded-xl"
            >
              <option value="EMAIL">Gmail OAuth Email</option>
              <option value="WHATSAPP">WhatsApp Dispatch</option>
              <option value="BOTH">Both Email &amp; WhatsApp</option>
            </select>
            <input
              required
              value={outreachForm.subject}
              onChange={(e) => setOutreachForm({ ...outreachForm, subject: e.target.value })}
              className="w-full text-xs px-3 py-2 border border-slate-300 rounded-xl"
            />
            <textarea
              required
              rows={4}
              value={outreachForm.message}
              onChange={(e) => setOutreachForm({ ...outreachForm, message: e.target.value })}
              className="w-full text-xs px-3 py-2 border border-slate-300 rounded-xl"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setOutreachLead(null)} className="px-4 py-2 text-xs font-bold bg-slate-100 rounded-xl cursor-pointer">
                Cancel
              </button>
              <button type="submit" className="px-4 py-2 text-xs font-bold bg-teal-600 text-white rounded-xl inline-flex items-center space-x-1 cursor-pointer">
                <Send className="w-3.5 h-3.5" />
                <span>Send Now</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Centralized Catalog Controls (All New Entries Default to Draft/Unpublished) */}
      <div className="flex items-center justify-between bg-amber-50 border border-amber-200 rounded-2xl px-4 py-3 text-xs text-amber-900">
        <span>
          <strong>Publishing Policy:</strong> All newly created courses, internships, projects, and services remain unpublished drafts until you click <strong>Publish</strong>.
        </span>
        <button
          type="button"
          onClick={() => setShowArchived(!showArchived)}
          className="px-3 py-1 bg-white border border-amber-300 rounded-lg font-bold text-amber-900 cursor-pointer shrink-0"
        >
          {showArchived ? 'Hide Archived' : 'Show Archived'}
        </button>
      </div>

      <div className="grid md:grid-cols-2 gap-6">
        {/* Courses Control */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-slate-900 flex items-center space-x-1.5">
              <BookOpen className="w-4 h-4 text-teal-600" />
              <span>Online Courses Catalog ({(data?.courses || []).length})</span>
            </h3>
            <div className="flex items-center gap-2">
              <a href="/courses" target="_blank" className="text-[11px] font-bold text-teal-700 hover:underline">
                Preview Page ↗
              </a>
              <button
                type="button"
                onClick={() => setNewCourseOpen(!newCourseOpen)}
                className="px-2.5 py-1 bg-slate-900 text-white rounded-lg text-[11px] font-bold cursor-pointer"
              >
                + Draft Course
              </button>
            </div>
          </div>

          {newCourseOpen && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await handleToggleItem({ action: 'CREATE_COURSE', ...newCourse }, 'New draft course');
                setNewCourse({ title: '', subtitle: '', category: 'AI & Technology', level: 'Beginner', durationLabel: 'Self-Paced', accessType: 'OPEN' });
                setNewCourseOpen(false);
              }}
              className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2 text-xs"
            >
              <input required placeholder="Course title *" value={newCourse.title} onChange={(e) => setNewCourse({ ...newCourse, title: e.target.value })} className="w-full px-3 py-2 border rounded-lg bg-white" />
              <input required placeholder="Short subtitle / description *" value={newCourse.subtitle} onChange={(e) => setNewCourse({ ...newCourse, subtitle: e.target.value })} className="w-full px-3 py-2 border rounded-lg bg-white" />
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setNewCourseOpen(false)} className="px-3 py-1 bg-white border rounded-lg">Cancel</button>
                <button type="submit" className="px-3 py-1 bg-teal-600 text-white font-bold rounded-lg">Save Draft</button>
              </div>
            </form>
          )}

          {(data?.courses || [])
            .filter((c: any) => showArchived || !c.archived)
            .map((c: any) => (
              <div key={c.id} className="p-3 bg-slate-50 rounded-xl flex items-center justify-between text-xs gap-2">
                <div className="min-w-0">
                  <span className="font-semibold text-slate-800 block truncate">{c.title}</span>
                  {c.archived && <span className="text-[10px] font-bold text-slate-400">ARCHIVED</span>}
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleToggleItem({ action: 'TOGGLE_COURSE_PUBLISH', courseId: c.id, isPublished: !c.isPublished }, c.title)}
                    className={`px-2 py-1 rounded text-[10px] font-bold cursor-pointer ${c.isPublished ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}
                  >
                    {c.isPublished ? 'Published' : 'Unpublished'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleToggleItem({ action: 'ARCHIVE_COURSE', courseId: c.id, archived: !c.archived }, c.title)}
                    className="px-2 py-1 rounded text-[10px] font-bold bg-slate-200 text-slate-700 cursor-pointer"
                  >
                    {c.archived ? 'Restore' : 'Archive'}
                  </button>
                </div>
              </div>
            ))}
        </div>

        {/* Internships Control */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-slate-900 flex items-center space-x-1.5">
              <Briefcase className="w-4 h-4 text-indigo-600" />
              <span>Internships &amp; Careers ({(data?.internships || []).length})</span>
            </h3>
            <div className="flex items-center gap-2">
              <a href="/internships" target="_blank" className="text-[11px] font-bold text-teal-700 hover:underline">
                Preview Page ↗
              </a>
              <button
                type="button"
                onClick={() => setNewInternOpen(!newInternOpen)}
                className="px-2.5 py-1 bg-slate-900 text-white rounded-lg text-[11px] font-bold cursor-pointer"
              >
                + Draft Role
              </button>
            </div>
          </div>

          {newInternOpen && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await handleToggleItem({ action: 'CREATE_INTERNSHIP', ...newIntern, skills: [] }, 'New draft role');
                setNewIntern({ title: '', department: 'Academic Programs', location: 'Mudigubba / Remote', mode: 'Hybrid', duration: '3 Months', stipendLabel: 'Certificate', description: '' });
                setNewInternOpen(false);
              }}
              className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2 text-xs"
            >
              <input required placeholder="Role title *" value={newIntern.title} onChange={(e) => setNewIntern({ ...newIntern, title: e.target.value })} className="w-full px-3 py-2 border rounded-lg bg-white" />
              <textarea required rows={2} placeholder="Role description *" value={newIntern.description} onChange={(e) => setNewIntern({ ...newIntern, description: e.target.value })} className="w-full px-3 py-2 border rounded-lg bg-white" />
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setNewInternOpen(false)} className="px-3 py-1 bg-white border rounded-lg">Cancel</button>
                <button type="submit" className="px-3 py-1 bg-teal-600 text-white font-bold rounded-lg">Save Draft</button>
              </div>
            </form>
          )}

          {(data?.internships || []).length === 0 ? (
            <p className="text-xs text-slate-500 p-3 bg-slate-50 rounded-xl">No internships configured yet. Public applications are safely closed.</p>
          ) : (
            (data?.internships || [])
              .filter((i: any) => showArchived || !i.archived)
              .map((i: any) => (
                <div key={i.id} className="p-3 bg-slate-50 rounded-xl flex items-center justify-between text-xs gap-2">
                  <span className="font-semibold text-slate-800 truncate">{i.title}</span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleToggleItem({ action: 'TOGGLE_INTERNSHIP_PUBLISH', internshipId: i.id, isPublished: !i.isPublished }, i.title)}
                      className={`px-2 py-1 rounded text-[10px] font-bold cursor-pointer ${i.isPublished ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}
                    >
                      {i.isPublished ? 'Published' : 'Unpublished'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleItem({ action: 'TOGGLE_INTERNSHIP', internshipId: i.id, status: i.status === 'OPEN' ? 'CLOSED' : 'OPEN' }, i.title)}
                      className={`px-2 py-1 rounded text-[10px] font-bold cursor-pointer ${i.status === 'OPEN' ? 'bg-teal-100 text-teal-800' : 'bg-rose-100 text-rose-800'}`}
                    >
                      {i.status}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleItem({ action: 'ARCHIVE_INTERNSHIP', internshipId: i.id, archived: !i.archived }, i.title)}
                      className="px-2 py-1 rounded text-[10px] font-bold bg-slate-200 text-slate-700 cursor-pointer"
                    >
                      {i.archived ? 'Restore' : 'Archive'}
                    </button>
                  </div>
                </div>
              ))
          )}
        </div>

        {/* Projects Control */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-slate-900 flex items-center space-x-1.5">
              <Cpu className="w-4 h-4 text-amber-600" />
              <span>Project Showcase ({(data?.projects || []).length})</span>
            </h3>
            <div className="flex items-center gap-2">
              <a href="/projects" target="_blank" className="text-[11px] font-bold text-teal-700 hover:underline">
                Preview Page ↗
              </a>
              <button
                type="button"
                onClick={() => setNewProjOpen(!newProjOpen)}
                className="px-2.5 py-1 bg-slate-900 text-white rounded-lg text-[11px] font-bold cursor-pointer"
              >
                + Draft Project
              </button>
            </div>
          </div>

          {newProjOpen && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await handleToggleItem({ action: 'CREATE_PROJECT', ...newProj, techStack: [] }, 'New draft project');
                setNewProj({ title: '', category: 'Applied AI', summary: '' });
                setNewProjOpen(false);
              }}
              className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2 text-xs"
            >
              <input required placeholder="Project title *" value={newProj.title} onChange={(e) => setNewProj({ ...newProj, title: e.target.value })} className="w-full px-3 py-2 border rounded-lg bg-white" />
              <textarea required rows={2} placeholder="Project summary *" value={newProj.summary} onChange={(e) => setNewProj({ ...newProj, summary: e.target.value })} className="w-full px-3 py-2 border rounded-lg bg-white" />
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setNewProjOpen(false)} className="px-3 py-1 bg-white border rounded-lg">Cancel</button>
                <button type="submit" className="px-3 py-1 bg-teal-600 text-white font-bold rounded-lg">Save Draft</button>
              </div>
            </form>
          )}

          {(data?.projects || []).length === 0 ? (
            <p className="text-xs text-slate-500 p-3 bg-slate-50 rounded-xl">No showcase projects created yet.</p>
          ) : (
            (data?.projects || [])
              .filter((p: any) => showArchived || !p.archived)
              .map((p: any) => (
                <div key={p.id} className="p-3 bg-slate-50 rounded-xl flex items-center justify-between text-xs gap-2">
                  <span className="font-semibold text-slate-800 truncate">{p.title}</span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleToggleItem({ action: 'TOGGLE_PROJECT_PUBLISH', projectId: p.id, isPublished: !p.isPublished }, p.title)}
                      className={`px-2 py-1 rounded text-[10px] font-bold cursor-pointer ${p.isPublished ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}
                    >
                      {p.isPublished ? 'Published' : 'Draft'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleItem({ action: 'ARCHIVE_PROJECT', projectId: p.id, archived: !p.archived }, p.title)}
                      className="px-2 py-1 rounded text-[10px] font-bold bg-slate-200 text-slate-700 cursor-pointer"
                    >
                      {p.archived ? 'Restore' : 'Archive'}
                    </button>
                  </div>
                </div>
              ))
          )}
        </div>

        {/* Corporate Services & 29-Category Catalog Control */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3 md:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-slate-900 flex items-center space-x-1.5">
              <Building2 className="w-4 h-4 text-teal-700" />
              <span>Corporate Divisions &amp; Services ({(data?.services || []).length})</span>
            </h3>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={serviceDivisionFilter}
                onChange={(e) => setServiceDivisionFilter(e.target.value)}
                className="text-[11px] font-semibold px-2.5 py-1 rounded-lg border border-slate-300 bg-white"
              >
                <option value="ALL">All Divisions</option>
                {DEFAULT_DIVISIONS.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
              <a href="/services" target="_blank" className="text-[11px] font-bold text-teal-700 hover:underline">
                Preview Directory ↗
              </a>
              <button
                type="button"
                onClick={() => setNewSrvOpen(!newSrvOpen)}
                className="px-2.5 py-1 bg-slate-900 text-white rounded-lg text-[11px] font-bold cursor-pointer"
              >
                + Draft Service
              </button>
            </div>
          </div>

          {newSrvOpen && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await handleToggleItem(
                  {
                    action: 'CREATE_SERVICE',
                    divisionId: newSrv.divisionId,
                    title: newSrv.title,
                    audience: newSrv.audience,
                    summary: newSrv.summary,
                    whatItInvolves: newSrv.whatItInvolves || newSrv.summary,
                    focusAreas: newSrv.focusAreasText
                      .split(',')
                      .map((x) => x.trim())
                      .filter(Boolean),
                    ctaLabel: newSrv.ctaLabel,
                    deliverables: [],
                  },
                  'New draft service'
                );
                setNewSrv({
                  divisionId: 'education-training',
                  title: '',
                  audience: 'Students, educators and institutions.',
                  summary: '',
                  whatItInvolves: '',
                  focusAreasText: '',
                  ctaLabel: 'Discuss Your Requirements',
                });
                setNewSrvOpen(false);
              }}
              className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-2.5 text-xs"
            >
              <div className="grid sm:grid-cols-2 gap-2">
                <select
                  value={newSrv.divisionId}
                  onChange={(e) => setNewSrv({ ...newSrv, divisionId: e.target.value })}
                  className="px-3 py-2 border rounded-lg bg-white font-semibold"
                >
                  {DEFAULT_DIVISIONS.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
                <input required placeholder="Service title *" value={newSrv.title} onChange={(e) => setNewSrv({ ...newSrv, title: e.target.value })} className="px-3 py-2 border rounded-lg bg-white" />
              </div>
              <input required placeholder="Intended audience *" value={newSrv.audience} onChange={(e) => setNewSrv({ ...newSrv, audience: e.target.value })} className="w-full px-3 py-2 border rounded-lg bg-white" />
              <textarea required rows={2} placeholder="Introduction summary *" value={newSrv.summary} onChange={(e) => setNewSrv({ ...newSrv, summary: e.target.value })} className="w-full px-3 py-2 border rounded-lg bg-white" />
              <input placeholder="Focus areas (comma-separated)" value={newSrv.focusAreasText} onChange={(e) => setNewSrv({ ...newSrv, focusAreasText: e.target.value })} className="w-full px-3 py-2 border rounded-lg bg-white" />
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setNewSrvOpen(false)} className="px-3 py-1.5 bg-white border rounded-lg">Cancel</button>
                <button type="submit" className="px-3 py-1.5 bg-teal-600 text-white font-bold rounded-lg">Save Unpublished Draft</button>
              </div>
            </form>
          )}

          <div className="grid md:grid-cols-2 gap-2.5">
            {(data?.services || [])
              .filter((s: any) => (showArchived || !s.archived) && (serviceDivisionFilter === 'ALL' || s.divisionId === serviceDivisionFilter))
              .map((s: any) => (
                <div key={s.id} className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between text-xs gap-2">
                  <div className="min-w-0">
                    <span className="font-semibold text-slate-800 block truncate">{s.title}</span>
                    <span className="text-[10px] text-slate-500">{s.divisionId}</span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {s.divisionId && (s.slug || s.id) && (
                      <a
                        href={`/services/${s.divisionId}/${s.slug || s.id}`}
                        target="_blank"
                        className="px-2 py-1 rounded text-[10px] font-bold bg-white border border-slate-300 text-slate-700 hover:bg-slate-100"
                      >
                        Preview ↗
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        setEditingService({
                          ...s,
                          focusAreasText: (s.focusAreas || []).join(', '),
                          benefitsText: (s.benefits || []).join('\n'),
                        })
                      }
                      className="px-2 py-1 rounded text-[10px] font-bold bg-indigo-50 text-indigo-800 cursor-pointer inline-flex items-center gap-1"
                    >
                      <Edit3 className="w-3 h-3" /> Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleItem({ action: 'TOGGLE_SERVICE_PUBLISH', serviceId: s.id, isPublished: !s.isPublished }, s.title)}
                      className={`px-2 py-1 rounded text-[10px] font-bold cursor-pointer ${s.isPublished ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}
                    >
                      {s.isPublished ? 'Published' : 'Unpublished'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleItem({ action: 'ARCHIVE_SERVICE', serviceId: s.id, archived: !s.archived }, s.title)}
                      className="px-2 py-1 rounded text-[10px] font-bold bg-slate-200 text-slate-700 cursor-pointer"
                    >
                      {s.archived ? 'Restore' : 'Archive'}
                    </button>
                  </div>
                </div>
              ))}
          </div>
        </div>

        {/* Service Edit Modal */}
        {editingService && (
          <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4 overflow-y-auto">
            <form onSubmit={handleSaveServiceEdit} className="bg-white rounded-2xl max-w-2xl w-full p-6 space-y-3 shadow-xl my-8 text-xs">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <h3 className="text-base font-bold text-slate-900">Edit Service: {editingService.title}</h3>
                <button type="button" onClick={() => setEditingService(null)} className="p-1 rounded hover:bg-slate-100">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Service Title</label>
                  <input required value={editingService.title} onChange={(e) => setEditingService({ ...editingService, title: e.target.value })} className="w-full px-3 py-2 border rounded-lg" />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">CTA Label</label>
                  <input required value={editingService.ctaLabel} onChange={(e) => setEditingService({ ...editingService, ctaLabel: e.target.value })} className="w-full px-3 py-2 border rounded-lg" />
                </div>
              </div>
              <div>
                <label className="block font-semibold text-slate-600 mb-1">Introduction Summary</label>
                <textarea rows={2} required value={editingService.summary} onChange={(e) => setEditingService({ ...editingService, summary: e.target.value })} className="w-full px-3 py-2 border rounded-lg" />
              </div>
              <div>
                <label className="block font-semibold text-slate-600 mb-1">What This Service Involves</label>
                <textarea rows={3} value={editingService.whatItInvolves || ''} onChange={(e) => setEditingService({ ...editingService, whatItInvolves: e.target.value })} className="w-full px-3 py-2 border rounded-lg" />
              </div>
              <div>
                <label className="block font-semibold text-slate-600 mb-1">Intended Audience</label>
                <input required value={editingService.audience} onChange={(e) => setEditingService({ ...editingService, audience: e.target.value })} className="w-full px-3 py-2 border rounded-lg" />
              </div>
              <div>
                <label className="block font-semibold text-slate-600 mb-1">Focus Areas (comma-separated)</label>
                <input value={editingService.focusAreasText || ''} onChange={(e) => setEditingService({ ...editingService, focusAreasText: e.target.value })} className="w-full px-3 py-2 border rounded-lg" />
              </div>
              <div>
                <label className="block font-semibold text-slate-600 mb-1">Potential Benefits (one per line)</label>
                <textarea rows={3} value={editingService.benefitsText || ''} onChange={(e) => setEditingService({ ...editingService, benefitsText: e.target.value })} className="w-full px-3 py-2 border rounded-lg" />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setEditingService(null)} className="px-4 py-2 rounded-lg bg-slate-100 font-bold text-slate-700">Cancel</button>
                <button type="submit" className="px-4 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 font-bold text-white">Save Changes</button>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
