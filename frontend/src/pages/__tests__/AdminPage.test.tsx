import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ZeroAddress } from 'ethers';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppProviders, AppRoutes } from '../../App';
import { MOCK_ACCOUNTS, MockRegistry } from '../../lib/MockRegistry';

function renderAdmin({
  account = MOCK_ACCOUNTS.ADMIN as string | null,
  registry = new MockRegistry({ writeDelayMs: 0, initialCaller: MOCK_ACCOUNTS.ADMIN }),
}: {
  account?: string | null;
  registry?: MockRegistry;
} = {}) {
  return render(
    <AppProviders
      clientOverride={registry}
      isMockOverride={true}
      initialAccount={account}
      initialLang="en"
    >
      <MemoryRouter initialEntries={['/admin']}>
        <AppRoutes />
      </MemoryRouter>
    </AppProviders>
  );
}

describe('AdminPage (Phase 8)', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('blocks Visitor and Issuer from viewing /admin forms', async () => {
    const { unmount } = renderAdmin({ account: null });
    expect(
      screen.getByRole('heading', { name: /administrator access required/i })
    ).toBeInTheDocument();
    expect(document.querySelector('form')).toBeNull();
    unmount();

    renderAdmin({ account: MOCK_ACCOUNTS.ALGER1 });
    expect(
      await screen.findByRole('heading', { name: /administrator access required/i })
    ).toBeInTheDocument();
    expect(document.querySelector('form')).toBeNull();
  });

  it('renders single-row form without guide box, validates on blur, shows counter near limit, cleans pasted addresses, and disables Approve while invalid', async () => {
    const user = userEvent.setup();
    renderAdmin();

    const approveBtn = await screen.findByRole('button', { name: /^approve$/i });
    const nameInput = screen.getByLabelText(/institution name/i);
    const addrInput = screen.getByLabelText(/wallet address/i);

    expect(screen.queryByRole('heading', { name: /how to add an issuer/i })).not.toBeInTheDocument();
    expect(approveBtn).toBeDisabled();
    expect(nameInput).toHaveAttribute('placeholder', "Université d'Alger 1");
    expect(addrInput).toHaveAttribute('placeholder', '0x…');
    // Never displays errors before blur or submit
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();

    // 1) Name too short -> no error while typing first time; counter hidden below 70; error shows on blur
    await user.type(nameInput, 'A');
    expect(screen.queryByTestId('institution-name-counter')).not.toBeInTheDocument();
    expect(screen.queryByText(/too short: enter at least 2 characters/i)).not.toBeInTheDocument();
    fireEvent.blur(nameInput);
    expect(screen.getByText('Too short: enter at least 2 characters.')).toBeInTheDocument();
    expect(nameInput).toHaveAttribute('aria-invalid', 'true');
    expect(nameInput.getAttribute('aria-describedby')?.split(' ').length).toBe(1);

    // Within 10 chars of 80 -> muted counter appears
    await user.clear(nameInput);
    await user.type(nameInput, 'A'.repeat(72));
    expect(screen.getByTestId('institution-name-counter')).toHaveTextContent('72 / 80');

    // Disallowed character then valid accented name
    await user.clear(nameInput);
    await user.type(nameInput, 'Uni@Bad');
    expect(
      screen.getByText(
        'Use only letters (including accents), digits, spaces, hyphens, apostrophes, and dots.'
      )
    ).toBeInTheDocument();

    await user.clear(nameInput);
    await user.type(nameInput, "Université d'Oran 1");
    expect(screen.queryByTestId('institution-name-counter')).not.toBeInTheDocument();
    expect(screen.getByText('Looks good')).toBeInTheDocument();

    // 2) Address invalid hex char after 0x -> shows after blur
    await user.type(addrInput, '0x123g');
    expect(screen.queryByText('Only 0-9 and a-f are allowed after 0x.')).not.toBeInTheDocument();
    await user.tab();
    expect(screen.getByText('Only 0-9 and a-f are allowed after 0x.')).toBeInTheDocument();

    // Exact 38-char too short error
    await user.clear(addrInput);
    await user.type(addrInput, '0x' + 'a'.repeat(36));
    expect(screen.getByTestId('wallet-address-counter')).toHaveTextContent('38 / 42');
    expect(screen.getByText('Too short: 38 of 42 characters.')).toBeInTheDocument();

    // Zero address rejected
    await user.clear(addrInput);
    await user.type(addrInput, ZeroAddress);
    expect(
      screen.getByText('The zero address cannot be used as an issuer.')
    ).toBeInTheDocument();

    // Duplicate authorized issuer rejected
    await user.clear(addrInput);
    await user.type(addrInput, MOCK_ACCOUNTS.ESI);
    expect(
      screen.getByText('This wallet address is already an authorized issuer.')
    ).toBeInTheDocument();
    expect(approveBtn).toBeDisabled();

    // Paste-friendly: pasted uppercase + spaced address is trimmed/cleaned cleanly and enables Approve
    const cleanPasted = '  0x4444 4444 4444 4444 4444  4444 4444 4444 4444 4444  ';
    fireEvent.paste(addrInput, {
      clipboardData: { getData: () => cleanPasted },
    });
    expect(screen.getByTestId('wallet-address-counter')).toHaveTextContent('42 / 42');
    expect(addrInput).toHaveValue('0x4444444444444444444444444444444444444444');
    expect(screen.getAllByText('Looks good').length).toBeGreaterThanOrEqual(2);
    expect(approveBtn).toBeEnabled();
  });

  it('lists seeded issuers, adds a new issuer, and removes an issuer via ConfirmModal', async () => {
    const user = userEvent.setup();
    renderAdmin();

    expect(
      await screen.findByText("Université d'Alger 1 — Benyoucef Benkhedda")
    ).toBeInTheDocument();
    expect(screen.getByText('USTHB — Bab Ezzouar')).toBeInTheDocument();
    expect(
      screen.getByText("École nationale supérieure d'informatique (ESI)")
    ).toBeInTheDocument();

    // Add Oran 1
    const oranAddress = '0x4444444444444444444444444444444444444444';
    await user.type(screen.getByLabelText(/institution name/i), "Université d'Oran 1");
    await user.type(screen.getByLabelText(/wallet address/i), oranAddress);
    await user.click(screen.getByRole('button', { name: /^approve$/i }));

    const oranCell = await screen.findByText("Université d'Oran 1");
    const oranRow = oranCell.closest('tr')!;
    expect(within(oranRow).getByText('Authorized')).toBeInTheDocument();

    // Remove Oran 1 via ConfirmModal
    await user.click(within(oranRow).getByRole('button', { name: 'Remove' }));
    const dialog = screen.getByRole('alertdialog');
    expect(within(dialog).getByText("Université d'Oran 1")).toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: 'Remove issuer' }));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
    await waitFor(() =>
      expect(screen.queryByText("Université d'Oran 1")).not.toBeInTheDocument()
    );
  });

  it('shows readable contract error when addIssuer rejects as NotAdmin', async () => {
    const user = userEvent.setup();
    const registry = new MockRegistry({ writeDelayMs: 0, initialCaller: MOCK_ACCOUNTS.ADMIN });
    vi.spyOn(registry, 'addIssuer').mockRejectedValueOnce({
      code: 'CALL_EXCEPTION',
      revert: { name: 'NotAdmin', args: [] },
    });

    renderAdmin({ registry });
    await screen.findByText('USTHB — Bab Ezzouar');

    await user.type(screen.getByLabelText(/institution name/i), 'New Uni');
    await user.type(
      screen.getByLabelText(/wallet address/i),
      '0x6666666666666666666666666666666666666666'
    );
    await user.click(screen.getByRole('button', { name: /^approve$/i }));

    expect(
      await screen.findByText('Administrator permissions are required for this action.')
    ).toBeInTheDocument();
  });
});
