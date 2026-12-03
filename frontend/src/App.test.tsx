import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import { AppProviders, AppRoutes } from './App';
import { ICONS, type DesignIconName } from './lib/icons';
import { MOCK_ACCOUNTS, MockRegistry } from './lib/MockRegistry';

function renderAt(path: string, initialAccount: string | null = null) {
  const client = new MockRegistry({ writeDelayMs: 0 });
  return render(
    <AppProviders clientOverride={client} isMockOverride={true} initialAccount={initialAccount}>
      <MemoryRouter initialEntries={[path]}>
        <AppRoutes />
      </MemoryRouter>
    </AppProviders>
  );
}

describe('App shell & routing smoke test', () => {
  it('renders /verify by default from / with header and footer', () => {
    renderAt('/');
    expect(
      screen.getByRole('heading', { name: /verify a certificate independently/i })
    ).toBeInTheDocument();
    expect(screen.getByText('CertChain')).toBeInTheDocument();
    expect(screen.getByText('Local demo network')).toBeInTheDocument();
  });

  it('renders public routes /verify, /holder, /activity and authorized /issue, /admin', async () => {
    renderAt('/verify');
    expect(
      screen.getByRole('heading', { name: /verify a certificate independently/i })
    ).toBeInTheDocument();

    renderAt('/holder');
    expect(
      screen.getByRole('heading', { name: /look up your credentials/i })
    ).toBeInTheDocument();

    renderAt('/activity');
    expect(screen.getByRole('heading', { name: /public audit trail/i })).toBeInTheDocument();

    renderAt('/issue', MOCK_ACCOUNTS.ALGER1);
    expect(
      await screen.findByRole('heading', { name: /register a new certificate/i })
    ).toBeInTheDocument();

    renderAt('/admin', MOCK_ACCOUNTS.ADMIN);
    expect(
      await screen.findByRole('heading', { name: /manage authorized issuers/i })
    ).toBeInTheDocument();
  });

  it('renders every mapped lucide-react icon without errors', () => {
    const names = Object.keys(ICONS) as DesignIconName[];
    expect(names.length).toBe(27);
    const { container } = render(
      <div>
        {names.map((name) => {
          const IconComponent = ICONS[name];
          return <IconComponent key={name} data-testid={`icon-${name}`} aria-hidden="true" />;
        })}
      </div>
    );
    expect(container.querySelectorAll('svg').length).toBe(names.length);
  });
});
