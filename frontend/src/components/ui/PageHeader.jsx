/**
 * Unified admin shell header — single source of truth across all admin pages.
 *
 * The visual contract was frozen from Contract 360 / Executive Center / Notification
 * Center / Customer Portal (Wave 19):
 *
 *   ┌─ <PageHeader> ──────────────────────────────────────────────────────────┐
 *   │  ┌──────┐ Title                                       [actions buttons] │
 *   │  │ ICON │ Subtitle                                                       │
 *   │  └──────┘                                                                │
 *   └─────────────────────────────────────────────────────────────────────────┘
 *
 *   ┌─ <PageTabs> ────────────────────────────────────┐
 *   │  [● Active tab] [ Tab ] [ Tab ] [ Tab ]         │
 *   └─────────────────────────────────────────────────┘
 *
 * Tokens (matches the rest of the admin):
 *   icon block  : w-10 h-10 rounded-2xl bg-[#18181B] text-white (Phosphor 20/bold)
 *   title       : text-2xl font-bold text-[#18181B]
 *   subtitle    : text-[12px] text-[#71717A]
 *   tabs shell  : bg-white border border-[#E4E4E7] rounded-2xl p-1
 *   tab active  : bg-[#18181B] text-white
 *   tab idle    : text-[#52525B] hover:bg-[#FAFAFA]
 *
 * Public API
 * ----------
 * <PageHeader icon={Phosphor.IconComponent} title="…" subtitle="…" actions={<>…</>} />
 * <PageTabs tabs={[{key,label,icon}]} active={tab} onChange={setTab} testId="…" />
 */

import React from 'react';

/* ───────────────────────── PageHeader ───────────────────────── */

export const PageHeader = ({
  icon: Icon,
  title,
  subtitle,
  actions,
  className = '',
  testId,
}) => (
  <div
    className={`flex flex-col md:flex-row md:items-center md:justify-between gap-3 mb-6 ${className}`}
    data-testid={testId}
  >
    <div className="flex items-center gap-3">
      {Icon ? (
        <div className="w-10 h-10 rounded-2xl bg-[#18181B] text-white flex items-center justify-center flex-shrink-0">
          <Icon size={20} weight="bold" />
        </div>
      ) : null}
      <div>
        <h1 className="text-2xl font-bold text-[#18181B] leading-tight">{title}</h1>
        {subtitle ? (
          <p className="text-[12px] text-[#71717A] mt-0.5">{subtitle}</p>
        ) : null}
      </div>
    </div>
    {actions ? (
      <div className="flex items-center gap-2 flex-wrap">{actions}</div>
    ) : null}
  </div>
);

/* ───────────────────────── PageTabs ───────────────────────── */

export const PageTabs = ({
  tabs = [],
  active,
  onChange,
  className = '',
  testId = 'page-tabs',
}) => (
  <div
    className={`bg-white border border-[#E4E4E7] rounded-2xl p-1 inline-flex gap-1 flex-wrap mb-6 ${className}`}
    data-testid={testId}
  >
    {tabs.map(({ key, label, icon: TabIcon, badge }) => {
      const isActive = active === key;
      return (
        <button
          key={key}
          onClick={() => onChange && onChange(key)}
          data-testid={`tab-${key}`}
          className={`inline-flex items-center gap-2 px-3 py-2 rounded-xl text-[12px] font-semibold transition-colors ${
            isActive
              ? 'bg-[#18181B] text-white'
              : 'text-[#52525B] hover:bg-[#FAFAFA]'
          }`}
        >
          {TabIcon ? <TabIcon size={14} weight="bold" /> : null}
          <span>{label}</span>
          {badge != null && badge !== '' ? (
            <span
              className={`ml-1 inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-bold ${
                isActive ? 'bg-white/20 text-white' : 'bg-[#F4F4F5] text-[#52525B]'
              }`}
            >
              {badge}
            </span>
          ) : null}
        </button>
      );
    })}
  </div>
);

/* ───────────────────────── HeaderActionButton ───────────────────────── */
/* Convenience helper to keep buttons inside `actions={…}` visually consistent. */

export const HeaderActionButton = ({
  icon: Icon,
  label,
  onClick,
  variant = 'secondary',
  disabled = false,
  testId,
}) => {
  const cls =
    variant === 'primary'
      ? 'bg-[#18181B] text-white hover:bg-black'
      : 'bg-white text-[#18181B] border border-[#E4E4E7] hover:bg-[#FAFAFA]';
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      data-testid={testId}
      className={`inline-flex items-center gap-2 px-3 py-2 rounded-xl text-[12px] font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${cls}`}
    >
      {Icon ? <Icon size={14} weight="bold" /> : null}
      <span>{label}</span>
    </button>
  );
};

export default PageHeader;
