import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import tamperedPdfDataUrl from '../../../samples/valid-tampered.pdf?inline';
import { AppProviders, AppRoutes } from '../../App';
import { MOCK_ACCOUNTS, MockRegistry } from '../../lib/MockRegistry';
import { Eip1193Provider } from '../../lib/chain';

function dataUrlToFile(dataUrl: string, name: string): File {
  const base64 = dataUrl.split(',')[1] ?? '';
  const binary = window.atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new File([bytes], name, { type: 'application/pdf' });
}

function renderAt(
  path: string,
  {
    account = null,
    registry = new MockRegistry({ writeDelayMs: 0 }),
    isMock = true,
  }: {
    account?: string | null;
    registry?: MockRegistry;
    isMock?: boolean;
  } = {}
) {
  return render(
    <AppProviders
      clientOverride={registry}
      isMockOverride={isMock}
      initialAccount={account}
      initialLang="en"
    >
      <MemoryRouter initialEntries={[path]}>
        <AppRoutes />
      </MemoryRouter>
    </AppProviders>
  );
}

describe('ActivityPage & global states (Phase 8)', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('lists Issued and Revoked events newest first with no personal data', async () => {
    renderAt('/activity');

    const table = await screen.findByRole('table');
    const rows = within(table).getAllByRole('row');
    // Header + 5 seeded events (4 Issued, 1 Revoked)
    expect(rows).toHaveLength(6);

    // Newest is CC-2026-00420 (2026-12-02 Issued), next is CC-2026-00302 (2026-11-12 Revoked)
    expect(within(rows[1]).getByText('2026-12-02')).toBeInTheDocument();
    expect(within(rows[1]).getByText('Issued')).toBeInTheDocument();
    expect(within(rows[1]).getByText('CC-2026-00420')).toBeInTheDocument();

    expect(within(rows[2]).getByText('2026-11-12')).toBeInTheDocument();
    expect(within(rows[2]).getByText('Revoked')).toBeInTheDocument();
    expect(within(rows[2]).getByText('CC-2026-00302')).toBeInTheDocument();

    // No student matricule or salt in Activity table
    expect(table.textContent).not.toContain('202331048291');
  });

  it('reflects a newly issued credential from IssuePage in ActivityPage', async () => {
    const user = userEvent.setup();
    const registry = new MockRegistry({
      writeDelayMs: 0,
      initialCaller: MOCK_ACCOUNTS.ALGER1,
    });
    renderAt('/issue', { account: MOCK_ACCOUNTS.ALGER1, registry });

    await screen.findByRole('button', { name: /confirm and sign/i });
    const pdf = dataUrlToFile(tamperedPdfDataUrl, 'valid-tampered.pdf');
    fireEvent.drop(screen.getByRole('button', { name: /drop the certificate here/i }), {
      dataTransfer: { files: [pdf] },
    });
    await screen.findByText(/valid-tampered\.pdf/i);

    const titleInput = screen.getByLabelText(/short public title/i);
    await user.clear(titleInput);
    await user.type(titleInput, 'Activity Sync Test');
    await user.click(screen.getByRole('button', { name: /confirm and sign/i }));

    expect(await screen.findByText('OFFICIAL RECEIPT')).toBeInTheDocument();

    const nav = screen.getByRole('navigation', { name: /main navigation/i });
    expect(within(nav).queryByRole('link', { name: /public audit trail/i })).not.toBeInTheDocument();
    await user.click(screen.getByRole('link', { name: /public audit trail/i }));

    const table = await screen.findByRole('table');
    const rows = within(table).getAllByRole('row');
    expect(rows).toHaveLength(7);
    expect(within(rows[1]).getByText('Issued')).toBeInTheDocument();
    expect(within(rows[1]).getByText(/CC-\d{4}-00421/)).toBeInTheDocument();
  });

  it('shows EmptyState when there are no events and RPC error state when query fails', async () => {
    const emptyRegistry = new MockRegistry({ writeDelayMs: 0 });
    vi.spyOn(emptyRegistry, 'getRawEvents').mockResolvedValueOnce({
      issuerAdded: [],
      issuerRemoved: [],
      credentialIssued: [],
      credentialRevoked: [],
    });

    const { unmount } = renderAt('/activity', { registry: emptyRegistry });
    expect(await screen.findByText('No activity recorded yet')).toBeInTheDocument();
    unmount();

    const failingRegistry = new MockRegistry({ writeDelayMs: 0 });
    vi.spyOn(failingRegistry, 'getRawEvents').mockRejectedValueOnce({
      code: 'NETWORK_ERROR',
      message: 'Failed to fetch',
    });

    renderAt('/activity', { registry: failingRegistry });
    expect(
      await screen.findByText('Cannot reach the local blockchain node. Check that it is running.')
    ).toBeInTheDocument();
  });

  it('keeps existing table rows visible while Refresh reloads with a loading indicator', async () => {
    const user = userEvent.setup();
    const registry = new MockRegistry({ writeDelayMs: 0 });
    const rawSpy = vi.spyOn(registry, 'getRawEvents');
    const initialData = await registry.getRawEvents();

    renderAt('/activity', { registry });
    await screen.findByText('CC-2026-00420');

    let resolveRefresh: ((value: typeof initialData) => void) | undefined;
    rawSpy.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveRefresh = resolve;
        })
    );

    await user.click(screen.getByRole('button', { name: /refresh/i }));

    // Existing table and rows remain mounted while refresh is pending
    const table = screen.getByRole('table');
    expect(within(table).getByText('CC-2026-00420')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Loading…');
    expect(table.parentElement).toHaveAttribute('aria-busy', 'true');

    resolveRefresh?.(initialData);
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /refresh/i })).toBeEnabled();
    });
    expect(table.parentElement).toHaveAttribute('aria-busy', 'false');
    expect(screen.queryByText('Loading…')).not.toBeInTheDocument();
  });

  it('shows WrongNetworkBanner in real mode on wrong chainId and no-wallet message when MetaMask is absent', async () => {
    delete (window as Window & { ethereum?: Eip1193Provider }).ethereum;
    const { unmount } = renderAt('/admin', { isMock: false, account: null });
    expect(
      screen.getByText(/metamask was not detected in this browser/i)
    ).toBeInTheDocument();
    unmount();

    const mockEth: Eip1193Provider = {
      request: vi.fn(async ({ method }) => {
        if (method === 'eth_accounts') return [MOCK_ACCOUNTS.ADMIN];
        if (method === 'eth_chainId') return '0x1';
        return null;
      }),
      on: vi.fn(),
      removeListener: vi.fn(),
    };
    (window as Window & { ethereum?: Eip1193Provider }).ethereum = mockEth;

    const realStubRegistry = new MockRegistry({ writeDelayMs: 0 });
    renderAt('/verify', { isMock: false, registry: realStubRegistry });
    expect(await screen.findByText(/wrong ethereum network/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /switch network/i })).toBeInTheDocument();

    delete (window as Window & { ethereum?: Eip1193Provider }).ethereum;
  });
});
