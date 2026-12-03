import { MockVerifyStateOverride, useChain } from '../context/ChainContext';
import { useI18n } from '../i18n';
import { UserRole } from '../types/credential';

const VERIFY_STATES: MockVerifyStateOverride[] = [
  'auto',
  'valid',
  'expired',
  'revoked',
  'not-found',
  'serial',
];

export function DevMockPanel() {
  const {
    isMock,
    role,
    isAdmin,
    isIssuer,
    setMockRole,
    mockVerifyOverride,
    setMockVerifyOverride,
  } = useChain();
  const { t } = useI18n();

  if (!isMock) {
    return null;
  }

  const activeMockRole: UserRole = isAdmin ? 'admin' : isIssuer ? 'issuer' : 'visitor';

  const roleButtons: Array<{ id: UserRole; label: string }> = [
    { id: 'visitor', label: t.devMock.visitor },
    { id: 'issuer', label: t.devMock.issuer },
    { id: 'admin', label: t.devMock.admin },
  ];

  const verifyLabels: Record<MockVerifyStateOverride, string> = {
    auto: t.devMock.autoState,
    valid: t.status.valid,
    expired: t.status.expired,
    revoked: t.status.revoked,
    'not-found': t.status.notFound,
    serial: t.devMock.serialState,
  };

  return (
    <aside
      aria-label={t.devMock.ariaLabel}
      className="no-print border-t border-light-outline-variant bg-light-surface-container text-light-on-surface"
    >
      <div className="max-w-[1120px] mx-auto px-gutter-md sm:px-gutter-xl py-gutter-sm flex flex-wrap items-center justify-between gap-gutter-md">
        <div className="flex flex-wrap items-center gap-gutter-sm">
          <span className="px-gutter-sm py-0.5 rounded-sm bg-light-primary text-light-on-primary font-mono text-mono-sm">
            {t.devMock.badge}
          </span>
          <span className="font-label text-label-md text-light-on-surface-variant">
            {t.devMock.roleLabel}
          </span>
          <div className="inline-flex rounded-sm border border-light-outline-variant bg-light-surface-container-lowest p-0.5">
            {roleButtons.map((btn) => {
              const active = activeMockRole === btn.id && role === btn.id;
              return (
                <button
                  key={btn.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setMockRole(btn.id)}
                  className={`px-gutter-sm py-1 rounded-sm font-label text-label-md transition-colors duration-state-change ease-state-change focus-visible:outline focus-visible:outline-2 focus-visible:outline-light-primary ${
                    active
                      ? 'bg-light-primary text-light-on-primary'
                      : 'text-light-on-surface-variant hover:bg-light-surface-container-low'
                  }`}
                >
                  {btn.label}
                </button>
              );
            })}
          </div>
        </div>

        <label className="inline-flex items-center gap-gutter-xs font-label text-label-md text-light-on-surface-variant">
          <span>{t.devMock.verifyStateLabel}</span>
          <select
            aria-label={t.devMock.verifyStateLabel}
            value={mockVerifyOverride}
            onChange={(e) =>
              setMockVerifyOverride(e.target.value as MockVerifyStateOverride)
            }
            className="rounded-sm border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-label text-label-md py-1 px-gutter-sm focus:border-light-primary focus:ring-1 focus:ring-light-primary"
          >
            {VERIFY_STATES.map((state) => (
              <option key={state} value={state}>
                {verifyLabels[state]}
              </option>
            ))}
          </select>
        </label>
      </div>
    </aside>
  );
}
