/**
 * BIBI Cars — Wave 14 — Operations 360
 *
 * CEO/Owner-grade overview of the entire company:
 *   1. Dashboard     — top KPI tiles
 *   2. Bottlenecks   — auto-detected biggest company bottleneck + buckets
 *   3. Team          — per-manager operational scoreboard
 *   4. SLA Monitor   — live violations of the 5 hard SLAs
 *   5. Risk Center   — unified Lead / Financial / Delivery risk
 */
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { motion } from 'framer-motion';
import { toast } from 'sonner';
import {
  ChartLine, ArrowsClockwise, Warning, UsersThree, ClockCounterClockwise,
  Lifebuoy, TrendUp, Heartbeat, CurrencyEur, ReceiptX, Truck, Lightning,
  ArrowSquareOut, Flag, Users,
} from '@phosphor-icons/react';

import { API_URL } from '../App';

const fmt = (n, ccy = 'EUR') => {
  const num = Number(n || 0);
  try { return new Intl.NumberFormat('en-US', { style: 'currency', currency: ccy, maximumFractionDigits: 0 }).format(num); }
  catch { return `${ccy} ${num.toFixed(0)}`; }
};

const SEG_CLS = {
  critical:   { cls: 'bg-red-50 text-red-700 border-red-200',           dot: '#DC2626' },
  at_risk:    { cls: 'bg-orange-50 text-orange-800 border-orange-200',  dot: '#EA580C' },
  delay_risk: { cls: 'bg-amber-50 text-amber-800 border-amber-200',     dot: '#F59E0B' },
  delayed:    { cls: 'bg-orange-50 text-orange-800 border-orange-200',  dot: '#EA580C' },
  warning:    { cls: 'bg-amber-50 text-amber-800 border-amber-200',     dot: '#F59E0B' },
  on_track:   { cls: 'bg-emerald-50 text-emerald-700 border-emerald-200', dot: '#10B981' },
  healthy:    { cls: 'bg-emerald-50 text-emerald-700 border-emerald-200', dot: '#10B981' },
  delivered:  { cls: 'bg-sky-50 text-sky-700 border-sky-200',           dot: '#0284C7' },
  cancelled:  { cls: 'bg-zinc-100 text-zinc-700 border-zinc-200',       dot: '#71717A' },
};

const KIND_LABEL = {
  lead_cold:  'Lead — cold',
  financial:  'Financial',
  delivery:   'Delivery',
};

const Segment = ({ value, score }) => {
  const cfg = SEG_CLS[value] || SEG_CLS.healthy;
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider ${cfg.cls}`}>
      <span className="w-1.5 h-1.5 rounded-full" style={{ background: cfg.dot }} />
      {(value || '—').replace(/_/g, ' ')}
      {typeof score === 'number' ? <span className="tabular-nums opacity-70">{score}</span> : null}
    </span>
  );
};

const KpiTile = ({ icon: Icon, label, value, hint, tone = 'neutral', onClick, testId }) => {
  const toneCls = {
    neutral: 'bg-white border-[#E4E4E7]',
    good:    'bg-emerald-50 border-emerald-200',
    warn:    'bg-amber-50 border-amber-200',
    bad:     'bg-red-50 border-red-200',
  }[tone] || 'bg-white border-[#E4E4E7]';
  const interactive = onClick ? 'cursor-pointer hover:shadow-md transition-shadow' : '';
  return (
    <div className={`border rounded-2xl p-4 ${toneCls} ${interactive}`} onClick={onClick} data-testid={testId}>
      <div className="flex items-center gap-2 text-[10px] uppercase tracking-wider font-bold text-[#71717A]">
        <Icon size={14} weight="bold" /> {label}
      </div>
      <div className="text-2xl font-bold text-[#18181B] mt-1 tabular-nums">{value}</div>
      {hint ? <div className="text-[11px] text-[#71717A] mt-0.5">{hint}</div> : null}
    </div>
  );
};

const TABS = [
  { key: 'dashboard',   label: 'Dashboard',     icon: ChartLine },
  { key: 'bottlenecks', label: 'Bottlenecks',   icon: Lightning },
  { key: 'team',        label: 'Team',          icon: UsersThree },
  { key: 'sla',         label: 'SLA Monitor',   icon: ClockCounterClockwise },
  { key: 'risk',        label: 'Risk Center',   icon: Lifebuoy },
];

const Operations360 = () => {
  const navigate = useNavigate();
  const [tab, setTab] = useState('dashboard');
  const [dashboard, setDashboard]   = useState(null);
  const [bottlenecks, setBottlenecks] = useState(null);
  const [team, setTeam]             = useState({ items: [], total: 0 });
  const [sla, setSla]               = useState(null);
  const [risk, setRisk]             = useState({ items: [], total: 0, by_kind: {}, by_segment: {} });
  const [loading, setLoading]       = useState({ dashboard: true, bottlenecks: false, team: false, sla: false, risk: false });
  const [kindFilter, setKindFilter] = useState('');

  const load = useCallback(async (key) => {
    setLoading((l) => ({ ...l, [key]: true }));
    try {
      const r = await axios.get(`${API_URL}/api/operations/${key === 'dashboard' ? 'dashboard' : key === 'bottlenecks' ? 'bottlenecks' : key}`);
      const data = r.data?.data ?? r.data;
      if (key === 'dashboard')   setDashboard(data);
      if (key === 'bottlenecks') setBottlenecks(data);
      if (key === 'team')        setTeam({ items: r.data?.items || [], total: r.data?.total || 0 });
      if (key === 'sla')         setSla(data);
      if (key === 'risk')        setRisk({
        items: r.data?.items || [], total: r.data?.total || 0,
        by_kind: r.data?.by_kind || {}, by_segment: r.data?.by_segment || {},
      });
    } catch (err) {
      toast.error(err.response?.data?.detail || `Failed to load ${key}`);
    } finally { setLoading((l) => ({ ...l, [key]: false })); }
  }, []);

  useEffect(() => { load('dashboard'); }, [load]);
  useEffect(() => { if (tab !== 'dashboard') load(tab); }, [tab, load]);

  const refreshAll = () => {
    load('dashboard');
    if (tab !== 'dashboard') load(tab);
  };

  const tiles = dashboard?.tiles || {};
  const ccy   = dashboard?.currency || 'EUR';

  const filteredRisk = useMemo(() => {
    if (!kindFilter) return risk.items;
    return risk.items.filter((it) => it.risk_kind === kindFilter);
  }, [risk.items, kindFilter]);

  return (
    <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2 }}
                className="space-y-4" data-testid="operations360-page">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-[#18181B]" data-testid="operations360-title">Operations 360</h1>
          <p className="text-[12px] text-[#71717A]">
            {dashboard?.scope?.all
              ? 'Company-wide scope (admin)'
              : `Scoped to ${dashboard?.scope?.managers || 0} manager(s)`}
          </p>
        </div>
        <button onClick={refreshAll} className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#52525B] hover:text-[#18181B]" data-testid="operations360-refresh">
          <ArrowsClockwise size={14} weight="bold" /> Refresh
        </button>
      </div>

      <div className="bg-white border border-[#E4E4E7] rounded-2xl">
        <div className="flex items-center gap-1 px-2 border-b border-[#E4E4E7] overflow-x-auto">
          {TABS.map((tt) => {
            const Icon = tt.icon;
            const active = tab === tt.key;
            return (
              <button key={tt.key} onClick={() => setTab(tt.key)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 text-[12px] font-semibold border-b-2 whitespace-nowrap ${active ? 'border-[#18181B] text-[#18181B]' : 'border-transparent text-[#71717A] hover:text-[#18181B]'}`}
                data-testid={`operations360-tab-${tt.key}`}>
                <Icon size={14} weight="bold" /> {tt.label}
              </button>
            );
          })}
        </div>

        <div className="p-4 space-y-4">
          {/* ====== DASHBOARD ====== */}
          {tab === 'dashboard' ? (
            loading.dashboard && !dashboard ? (
              <div className="flex justify-center py-16"><div className="w-7 h-7 border-2 border-[#18181B] border-t-transparent rounded-full animate-spin" /></div>
            ) : (
              <>
                <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-3">
                  <KpiTile icon={Users}       label="Active leads"      value={tiles.active_leads || 0}   hint={`${tiles.new_leads_mtd || 0} new MTD`} testId="kpi-active-leads" />
                  <KpiTile icon={Flag}        label="Active deals"      value={tiles.active_deals || 0}   testId="kpi-active-deals" />
                  <KpiTile icon={CurrencyEur} label="Revenue MTD"       value={fmt(tiles.revenue_mtd, ccy)} tone="good" testId="kpi-revenue-mtd" />
                  <KpiTile icon={TrendUp}     label="Profit MTD"        value={fmt(tiles.profit_mtd, ccy)}  tone={(tiles.profit_mtd || 0) >= 0 ? 'good' : 'bad'} testId="kpi-profit-mtd" />
                  <KpiTile icon={ReceiptX}    label="Outstanding"       value={fmt(tiles.outstanding, ccy)} tone={(tiles.outstanding || 0) > 0 ? 'warn' : 'good'} testId="kpi-outstanding" />
                </div>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  <KpiTile icon={Lifebuoy}    label="Collections queue" value={tiles.collections || 0}     hint=">7d outstanding or unhealthy" tone={tiles.collections ? 'warn' : 'good'} onClick={() => navigate('/admin/finance')} testId="kpi-collections" />
                  <KpiTile icon={Truck}       label="Cars in transit"   value={tiles.cars_in_transit || 0} onClick={() => navigate('/admin/delivery')} testId="kpi-cars-in-transit" />
                  <KpiTile icon={Warning}     label="Critical deliveries" value={tiles.critical_deliveries || 0} tone={tiles.critical_deliveries ? 'bad' : 'good'} onClick={() => navigate('/admin/delivery')} testId="kpi-critical-deliveries" />
                  <KpiTile icon={Heartbeat}   label="At-risk deals"     value={tiles.at_risk_deals || 0}   tone={tiles.at_risk_deals ? 'warn' : 'good'} onClick={() => setTab('risk')} testId="kpi-at-risk-deals" />
                </div>
              </>
            )
          ) : null}

          {/* ====== BOTTLENECKS ====== */}
          {tab === 'bottlenecks' ? (
            loading.bottlenecks && !bottlenecks ? (
              <div className="flex justify-center py-16"><div className="w-7 h-7 border-2 border-[#18181B] border-t-transparent rounded-full animate-spin" /></div>
            ) : !bottlenecks || bottlenecks.total_active_deals === 0 ? (
              <div className="py-12 text-center text-[#71717A] text-sm">No active deals in your scope — nothing is blocked.</div>
            ) : (
              <>
                <div className="bg-[#FAFAFA] border border-[#E4E4E7] rounded-2xl p-4" data-testid="bottleneck-headline">
                  <div className="text-[10px] uppercase tracking-wider font-bold text-[#71717A]">Top bottleneck right now</div>
                  {bottlenecks.top_bottleneck ? (
                    <>
                      <div className="text-2xl font-bold text-[#18181B] mt-1">{bottlenecks.top_bottleneck.label}</div>
                      <div className="text-[12px] text-[#71717A] mt-1">
                        {bottlenecks.top_bottleneck.count} of {bottlenecks.total_active_deals} active deals
                        {' '}({Math.round((bottlenecks.top_bottleneck.count / bottlenecks.total_active_deals) * 100)}%)
                      </div>
                    </>
                  ) : (
                    <div className="text-base text-emerald-700 font-semibold mt-1">No bottlenecks detected — pipeline flowing.</div>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {bottlenecks.ranked.map((b) => {
                    const pct = bottlenecks.total_active_deals ? Math.round((b.count / bottlenecks.total_active_deals) * 100) : 0;
                    return (
                      <div key={b.key} className="bg-white border border-[#E4E4E7] rounded-2xl p-3" data-testid={`bottleneck-row-${b.key}`}>
                        <div className="flex items-center justify-between">
                          <div className="text-[12px] font-semibold text-[#18181B]">{b.label}</div>
                          <div className="text-[14px] font-bold tabular-nums text-[#18181B]">{b.count}</div>
                        </div>
                        <div className="mt-2 h-2 bg-[#F4F4F5] rounded-full overflow-hidden">
                          <div className={`h-full ${b.count ? 'bg-[#18181B]' : 'bg-transparent'}`} style={{ width: `${pct}%` }} />
                        </div>
                        <div className="text-[11px] text-[#71717A] mt-1">{pct}% of active deals</div>
                      </div>
                    );
                  })}
                </div>

                {Object.keys(bottlenecks.by_stage || {}).length > 0 ? (
                  <div className="bg-white border border-[#E4E4E7] rounded-2xl p-4">
                    <div className="text-[11px] uppercase tracking-wider font-bold text-[#71717A] mb-2">By stage</div>
                    <div className="space-y-2">
                      {Object.entries(bottlenecks.by_stage).sort((a,b) => b[1] - a[1]).map(([stage, n]) => {
                        const pct = bottlenecks.total_active_deals ? Math.round((n / bottlenecks.total_active_deals) * 100) : 0;
                        return (
                          <div key={stage} className="flex items-center gap-3">
                            <div className="w-44 text-[12px] text-[#52525B] uppercase tracking-wider">{stage.replace(/_/g, ' ')}</div>
                            <div className="flex-1 h-2 bg-[#F4F4F5] rounded-full overflow-hidden">
                              <div className="h-full bg-[#18181B]" style={{ width: `${pct}%` }} />
                            </div>
                            <div className="w-12 text-right tabular-nums text-[12px] font-semibold text-[#18181B]">{n}</div>
                            <div className="w-10 text-right text-[11px] text-[#71717A]">{pct}%</div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ) : null}
              </>
            )
          ) : null}

          {/* ====== TEAM ====== */}
          {tab === 'team' ? (
            <div className="bg-white border border-[#E4E4E7] rounded-2xl overflow-hidden" data-testid="team-table">
              <div className="grid grid-cols-12 gap-2 px-4 py-2 border-b border-[#E4E4E7] bg-[#FAFAFA] text-[10px] uppercase tracking-wider font-bold text-[#71717A]">
                <div className="col-span-3">Manager</div>
                <div className="col-span-1 text-right">Leads</div>
                <div className="col-span-1 text-right">Conv %</div>
                <div className="col-span-1 text-right">Deals</div>
                <div className="col-span-2 text-right">Revenue</div>
                <div className="col-span-1 text-right">Outstanding</div>
                <div className="col-span-1 text-right">Coll.</div>
                <div className="col-span-1 text-right">Delays</div>
                <div className="col-span-1 text-right">Score</div>
              </div>
              {loading.team ? (
                <div className="py-10 flex justify-center"><div className="w-6 h-6 border-2 border-[#18181B] border-t-transparent rounded-full animate-spin" /></div>
              ) : team.items.length === 0 ? (
                <div className="py-12 text-center text-[#71717A] text-sm">No team activity in scope yet.</div>
              ) : (
                <div className="divide-y divide-[#F4F4F5]">
                  {team.items.map((r) => {
                    const scoreTone = r.ops_score >= 80 ? 'text-emerald-700' : r.ops_score >= 60 ? 'text-amber-700' : 'text-red-700';
                    return (
                      <div key={r.manager_id || 'unassigned'} className="grid grid-cols-12 gap-2 px-4 py-2.5 items-center text-[13px]" data-testid={`team-row-${r.manager_id || 'unassigned'}`}>
                        <div className="col-span-3 min-w-0">
                          <div className="font-medium text-[#18181B] truncate">{r.manager_name}</div>
                          <div className="text-[11px] text-[#71717A] truncate">{r.email || (r.role ? r.role.replace('_', ' ') : '')}</div>
                        </div>
                        <div className="col-span-1 text-right tabular-nums">{r.leads}</div>
                        <div className="col-span-1 text-right tabular-nums">{r.conversion_rate != null ? `${r.conversion_rate}%` : '—'}</div>
                        <div className="col-span-1 text-right tabular-nums">{r.deals}<span className="text-[10px] text-[#A1A1AA]"> ({r.deals_delivered}d)</span></div>
                        <div className="col-span-2 text-right tabular-nums">{fmt(r.revenue, ccy)}</div>
                        <div className="col-span-1 text-right tabular-nums">{fmt(r.outstanding, ccy)}</div>
                        <div className={`col-span-1 text-right tabular-nums ${r.collections ? 'font-semibold text-red-700' : ''}`}>{r.collections}</div>
                        <div className={`col-span-1 text-right tabular-nums ${r.delivery_delays ? 'font-semibold text-amber-700' : ''}`}>{r.delivery_delays}</div>
                        <div className={`col-span-1 text-right tabular-nums font-bold ${scoreTone}`}>{r.ops_score}</div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : null}

          {/* ====== SLA MONITOR ====== */}
          {tab === 'sla' ? (
            loading.sla && !sla ? (
              <div className="flex justify-center py-16"><div className="w-7 h-7 border-2 border-[#18181B] border-t-transparent rounded-full animate-spin" /></div>
            ) : (
              <>
                <div className="bg-[#FAFAFA] border border-[#E4E4E7] rounded-2xl p-4 flex items-center gap-3 flex-wrap" data-testid="sla-summary">
                  <Warning size={20} weight="bold" className={sla?.total ? 'text-red-600' : 'text-emerald-600'} />
                  <div className="text-base font-semibold text-[#18181B]">{sla?.total || 0} active SLA violation(s)</div>
                  <div className="text-[11px] text-[#71717A]">Across {sla?.rules?.length || 0} rules</div>
                </div>

                <div className="space-y-3">
                  {(sla?.rules || []).map((rule) => (
                    <div key={rule.id} className="bg-white border border-[#E4E4E7] rounded-2xl overflow-hidden" data-testid={`sla-rule-${rule.id}`}>
                      <div className="flex items-center justify-between px-4 py-2 border-b border-[#E4E4E7] bg-[#FAFAFA]">
                        <div className="flex items-center gap-2">
                          <div className={`w-2 h-2 rounded-full ${rule.count ? 'bg-red-500' : 'bg-emerald-500'}`} />
                          <div className="text-[13px] font-semibold text-[#18181B]">{rule.label}</div>
                          <div className="text-[11px] text-[#71717A]">Threshold: {rule.limit_label}</div>
                        </div>
                        <div className={`text-[13px] font-bold tabular-nums ${rule.count ? 'text-red-700' : 'text-emerald-700'}`}>{rule.count}</div>
                      </div>
                      {rule.count > 0 ? (
                        <div className="divide-y divide-[#F4F4F5]">
                          {rule.items.map((it) => (
                            <div key={it.id || it.label} className="flex items-center gap-2 px-4 py-2 text-[13px]" data-testid={`sla-item-${it.id || it.label}`}>
                              <button onClick={() => it.href && navigate(it.href)} className="flex-1 min-w-0 text-left truncate font-medium text-[#18181B] hover:underline">
                                {it.label} <ArrowSquareOut size={10} className="inline ml-0.5 text-[#A1A1AA]" />
                              </button>
                              {it.manager ? <span className="text-[11px] text-[#71717A] truncate max-w-[140px]">{it.manager}</span> : null}
                              <span className="text-[12px] font-semibold text-red-700 tabular-nums">
                                {it.age_days != null ? `${it.age_days}d` : it.age_hours != null ? `${it.age_hours}h` : ''}
                              </span>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="px-4 py-3 text-[12px] text-emerald-700">No violations on this rule.</div>
                      )}
                    </div>
                  ))}
                </div>
              </>
            )
          ) : null}

          {/* ====== RISK CENTER ====== */}
          {tab === 'risk' ? (
            <>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <KpiTile icon={Lifebuoy} label="Total risks"     value={risk.total} tone={risk.total ? 'warn' : 'good'} testId="risk-total" onClick={() => setKindFilter('')} />
                <KpiTile icon={Users}    label="Cold leads"      value={risk.by_kind?.lead_cold  || 0} tone={risk.by_kind?.lead_cold ? 'warn' : 'good'} testId="risk-cold-leads" onClick={() => setKindFilter('lead_cold')} />
                <KpiTile icon={CurrencyEur} label="Financial"    value={risk.by_kind?.financial  || 0} tone={risk.by_kind?.financial ? 'warn' : 'good'} testId="risk-financial" onClick={() => setKindFilter('financial')} />
                <KpiTile icon={Truck}    label="Delivery"        value={risk.by_kind?.delivery   || 0} tone={risk.by_kind?.delivery ? 'warn' : 'good'} testId="risk-delivery" onClick={() => setKindFilter('delivery')} />
              </div>

              <div className="flex items-center gap-2 text-[12px]" data-testid="risk-filters">
                <span className="text-[#52525B] font-semibold">Filter:</span>
                {[
                  { id: '',          label: 'All' },
                  { id: 'lead_cold', label: 'Cold leads' },
                  { id: 'financial', label: 'Financial' },
                  { id: 'delivery',  label: 'Delivery' },
                ].map((opt) => {
                  const active = kindFilter === opt.id;
                  return (
                    <button key={opt.id || 'all'} onClick={() => setKindFilter(opt.id)}
                            className={`inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-semibold border ${active ? 'bg-[#18181B] text-white border-[#18181B]' : 'bg-white text-[#52525B] border-[#E4E4E7] hover:bg-[#F4F4F5]'}`}
                            data-testid={`risk-chip-${opt.id || 'all'}`}>{opt.label}</button>
                  );
                })}
              </div>

              <div className="bg-white border border-[#E4E4E7] rounded-2xl overflow-hidden" data-testid="risk-table">
                <div className="grid grid-cols-12 gap-2 px-4 py-2 border-b border-[#E4E4E7] bg-[#FAFAFA] text-[10px] uppercase tracking-wider font-bold text-[#71717A]">
                  <div className="col-span-3">Entity</div>
                  <div className="col-span-2">Kind</div>
                  <div className="col-span-2">Manager</div>
                  <div className="col-span-1 text-right">Score</div>
                  <div className="col-span-2">Segment</div>
                  <div className="col-span-2">Top reason</div>
                </div>
                {loading.risk ? (
                  <div className="py-10 flex justify-center"><div className="w-6 h-6 border-2 border-[#18181B] border-t-transparent rounded-full animate-spin" /></div>
                ) : filteredRisk.length === 0 ? (
                  <div className="py-12 text-center text-[#71717A] text-sm">No risks in this filter — clean board.</div>
                ) : (
                  <div className="divide-y divide-[#F4F4F5]">
                    {filteredRisk.map((it) => (
                      <div key={`${it.entity_type}-${it.entity_id}`} className="grid grid-cols-12 gap-2 px-4 py-2.5 items-center text-[13px]" data-testid={`risk-row-${it.entity_id}`}>
                        <div className="col-span-3 min-w-0">
                          <button onClick={() => it.href && navigate(it.href)} className="block w-full text-left truncate font-medium text-[#18181B] hover:underline">
                            {it.label} <ArrowSquareOut size={10} className="inline ml-0.5 text-[#A1A1AA]" />
                          </button>
                          <div className="text-[11px] text-[#71717A] truncate uppercase tracking-wider">{it.entity_type}</div>
                        </div>
                        <div className="col-span-2 text-[12px] text-[#52525B]">{KIND_LABEL[it.risk_kind] || it.risk_kind}</div>
                        <div className="col-span-2 text-[12px] text-[#52525B] truncate">{it.manager || '—'}</div>
                        <div className="col-span-1 text-right tabular-nums font-semibold">{it.score}</div>
                        <div className="col-span-2"><Segment value={it.segment} /></div>
                        <div className="col-span-2 text-[12px] text-[#52525B] truncate" title={(it.reasons || []).join(' · ')}>{(it.reasons && it.reasons[0]) || ''}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          ) : null}
        </div>
      </div>
    </motion.div>
  );
};

export default Operations360;
