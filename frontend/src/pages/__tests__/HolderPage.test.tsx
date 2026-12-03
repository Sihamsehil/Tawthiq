import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import demoReceiptRaw from '../../../samples/demo-receipt.json?raw';
import { AppProviders, AppRoutes } from '../../App';
import { MOCK_HOLDER_DEMO, MockRegistry } from '../../lib/MockRegistry';

function renderHolder(registry = new MockRegistry({ writeDelayMs: 0 })) {
  return render(
    <AppProviders
      clientOverride={registry}
      isMockOverride={true}
      initialAccount={null}
      initialLang="en"
    >
      <MemoryRouter initialEntries={['/holder']}>
        <AppRoutes />
      </MemoryRouter>
    </AppProviders>
  );
}

describe('HolderPage (Student access)', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('uses neutral placeholders, normalizes manual salt, never renders matricule outside input, and opens chain-only receipt', async () => {
    const user = userEvent.setup();
    renderHolder();

    const matriculeInput = screen.getByLabelText(
      /student reference \(matricule\)/i
    ) as HTMLInputElement;
    const saltInput = screen.getByLabelText(/^salt$/i) as HTMLInputElement;

    expect(matriculeInput.placeholder).not.toContain(MOCK_HOLDER_DEMO.matricule);
    expect(saltInput.placeholder).not.toContain(MOCK_HOLDER_DEMO.salt);

    await user.type(matriculeInput, MOCK_HOLDER_DEMO.matricule);
    // Enter uppercase + spaced salt to verify normalizeSalt
    await user.type(saltInput, ' 9F4A 8C21 E07B 4D3E 9A10 B2C4 D6E8 F012 ');
    await user.click(screen.getByRole('button', { name: /look up/i }));

    expect(await screen.findByText('Recorded credentials (3)')).toBeInTheDocument();
    expect(screen.getByText('Hackathon national, 1ère place')).toBeInTheDocument();
    expect(screen.getByText('Embedded Systems Internship')).toBeInTheDocument();
    expect(screen.getByText('National AI Symposium Participation')).toBeInTheDocument();

    // Matricule and salt must NEVER appear as rendered DOM text outside inputs
    const main = screen.getByRole('main');
    expect(main.textContent).not.toContain(MOCK_HOLDER_DEMO.matricule);
    expect(main.textContent).not.toContain(MOCK_HOLDER_DEMO.salt);

    // Open receipt for the first card -> rebuilt strictly from chain without matricule or salt
    const viewButtons = screen.getAllByRole('button', { name: /view receipt/i });
    await user.click(viewButtons[0]);

    const dialog = await screen.findByRole('dialog');
    expect(dialog.parentElement).toHaveClass('items-start', 'overflow-y-auto');
    expect(within(dialog).getByText('OFFICIAL RECEIPT')).toBeInTheDocument();
    expect(within(dialog).getByText('Hackathon national, 1ère place')).toBeInTheDocument();
    expect(within(dialog).queryByText(MOCK_HOLDER_DEMO.matricule)).not.toBeInTheDocument();
    expect(within(dialog).queryByText(MOCK_HOLDER_DEMO.salt)).not.toBeInTheDocument();
    expect(
      within(dialog).queryByText(/keep this receipt: you need the salt/i)
    ).not.toBeInTheDocument();

    // Tab and Shift+Tab trap focus inside the receipt dialog
    const dialogButtons = within(dialog).getAllByRole('button');
    expect(dialogButtons.length).toBeGreaterThanOrEqual(4);
    expect(dialogButtons[0]).toHaveFocus();
    await user.tab({ shift: true });
    expect(dialogButtons[dialogButtons.length - 1]).toHaveFocus();
    await user.tab();
    expect(dialogButtons[0]).toHaveFocus();

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('fills matricule and salt from uploaded receipt JSON (ignoring unknown fields) and rejects invalid JSON files', async () => {
    renderHolder();

    const fileInput = screen.getByLabelText(/upload my receipt file \(\.json\)/i, {
      selector: 'input',
    }) as HTMLInputElement;

    // Invalid file
    const badFile = new File(['not-json'], 'broken.json', { type: 'application/json' });
    fireEvent.change(fileInput, { target: { files: [badFile] } });
    expect(await screen.findByRole('alert')).toHaveTextContent(
      /please select a valid json receipt file/i
    );

    // Valid demo receipt with extra unknown field
    const parsedDemo = JSON.parse(demoReceiptRaw) as Record<string, unknown>;
    const validFile = new File(
      [JSON.stringify({ ...parsedDemo, unexpectedExtraField: 'ignore-me' })],
      'demo-receipt.json',
      { type: 'application/json' }
    );
    fireEvent.change(fileInput, { target: { files: [validFile] } });

    expect(await screen.findByText('Recorded credentials (3)')).toBeInTheDocument();
    const matriculeInput = screen.getByLabelText(
      /student reference \(matricule\)/i
    ) as HTMLInputElement;
    const saltInput = screen.getByLabelText(/^salt$/i) as HTMLInputElement;
    expect(matriculeInput.value).toBe(MOCK_HOLDER_DEMO.matricule);
    expect(saltInput.value).toBe(MOCK_HOLDER_DEMO.salt);

    // Still never displayed outside the inputs
    const main = screen.getByRole('main');
    expect(main.textContent).not.toContain(MOCK_HOLDER_DEMO.matricule);
    expect(main.textContent).not.toContain(MOCK_HOLDER_DEMO.salt);
  });

  it('shows EmptyState with wrong-salt guidance when salt is wrong', async () => {
    const user = userEvent.setup();
    renderHolder();

    await user.type(
      screen.getByLabelText(/student reference \(matricule\)/i),
      MOCK_HOLDER_DEMO.matricule
    );
    await user.type(screen.getByLabelText(/^salt$/i), '0'.repeat(32));
    await user.click(screen.getByRole('button', { name: /look up/i }));

    expect(await screen.findByText('No matching credentials found')).toBeInTheDocument();
    expect(
      screen.getByText(/even one wrong character in the salt gives no result/i)
    ).toBeInTheDocument();
  });

  it('shows readable RPC error when getByHolderRef fails', async () => {
    const user = userEvent.setup();
    const registry = new MockRegistry({ writeDelayMs: 0 });
    vi.spyOn(registry, 'getByHolderRef').mockRejectedValueOnce({
      code: 'NETWORK_ERROR',
      message: 'Failed to fetch',
    });

    renderHolder(registry);
    await user.type(
      screen.getByLabelText(/student reference \(matricule\)/i),
      MOCK_HOLDER_DEMO.matricule
    );
    await user.type(screen.getByLabelText(/^salt$/i), MOCK_HOLDER_DEMO.salt);
    await user.click(screen.getByRole('button', { name: /look up/i }));

    expect(
      await screen.findByText('Cannot reach the local blockchain node. Check that it is running.')
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /try again/i }));
    expect(await screen.findByText('Recorded credentials (3)')).toBeInTheDocument();
  });

  it('shows blur-only errors, salt counter, paste cleaning, and disables Look up while required fields are invalid', async () => {
    const user = userEvent.setup();
    renderHolder();

    const matriculeInput = screen.getByLabelText(/student reference \(matricule\)/i);
    const saltInput = screen.getByLabelText(/^salt$/i);
    const lookupBtn = screen.getByRole('button', { name: /look up/i });

    expect(lookupBtn).toBeDisabled();
    expect(
      screen.getByText(/enter both your matricule and 32-character salt/i)
    ).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();

    await user.type(matriculeInput, '12');
    expect(screen.queryByText(/too short: enter at least 4 letters or digits/i)).not.toBeInTheDocument();
    fireEvent.blur(matriculeInput);
    expect(screen.getByText('Too short: enter at least 4 letters or digits.')).toBeInTheDocument();

    await user.clear(matriculeInput);
    await user.type(matriculeInput, MOCK_HOLDER_DEMO.matricule);

    // Bad salt chars on blur
    await user.type(saltInput, '9f4a-zz');
    fireEvent.blur(saltInput);
    expect(screen.getByText('Only 0-9 and a-f are allowed.')).toBeInTheDocument();
    expect(lookupBtn).toBeDisabled();

    // Pasted uppercase + spaces salt cleans automatically and enables Look up
    fireEvent.paste(saltInput, {
      clipboardData: {
        getData: () => '  9F4A 8C21 E07B 4D3E 9A10 B2C4 D6E8 F012  ',
      },
    });
    expect(saltInput).toHaveValue(MOCK_HOLDER_DEMO.salt);
    expect(screen.getByTestId('holder-salt-counter')).toHaveTextContent('32 / 32');
    expect(screen.getAllByText('Looks good')).toHaveLength(2);
    expect(lookupBtn).toBeEnabled();
  });
});
