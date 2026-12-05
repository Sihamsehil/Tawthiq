import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ZeroHash } from 'ethers';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import demoReceiptRaw from '../../../samples/demo-receipt.json?raw';
import resavedPdfDataUrl from '../../../samples/valid-resaved.pdf?inline';
import tamperedPdfDataUrl from '../../../samples/valid-tampered.pdf?inline';
import validPdfDataUrl from '../../../samples/valid.pdf?inline';
import { AppProviders, AppRoutes } from '../../App';
import { shortenHex } from '../../components/CopyableHash';
import { computeHolderRef, hashFile } from '../../lib/hash';
import { MOCK_ACCOUNTS, MOCK_HOLDER_DEMO, MockRegistry } from '../../lib/MockRegistry';
import { getTodayUtcYmd } from '../../lib/validation';
import { CredentialType } from '../../types/credential';

function dataUrlToFile(dataUrl: string, name: string): File {
  const base64 = dataUrl.split(',')[1] ?? '';
  const binary = window.atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new File([bytes], name, { type: 'application/pdf' });
}

function renderIssuePage({
  account = MOCK_ACCOUNTS.ALGER1 as string | null,
  registry = new MockRegistry({ writeDelayMs: 0, initialCaller: MOCK_ACCOUNTS.ALGER1 }),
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
      <MemoryRouter initialEntries={['/issue']}>
        <AppRoutes />
      </MemoryRouter>
    </AppProviders>
  );
}

describe('IssuePage & ReceiptCard (Phase 7)', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('blocks Visitor from seeing /issue form', () => {
    renderIssuePage({ account: null });
    expect(
      screen.getByRole('heading', { name: /authorized issuer access required/i })
    ).toBeInTheDocument();
    expect(document.querySelector('form')).toBeNull();
  });

  it('disables submit when required fields are invalid, warns at 56 bytes, rejects >64 UTF-8 bytes and today/past expiry on blur', async () => {
    const user = userEvent.setup();
    renderIssuePage();

    const submitBtn = await screen.findByRole('button', { name: /confirm and sign/i });
    const titleInput = screen.getByLabelText(/short public title/i);

    // Initially PDF and title are missing -> Confirm and sign disabled with Before you sign + explanation
    expect(submitBtn).toBeDisabled();
    expect(screen.getByText('Before you sign')).toBeInTheDocument();
    expect(
      screen.getByText(/complete all required fields above \(pdf, public title, and expiry\) to sign/i)
    ).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();

    // Attach valid-tampered.pdf (auto-fills valid short title -> becomes enabled)
    const tamperedFile = dataUrlToFile(tamperedPdfDataUrl, 'valid-tampered.pdf');
    fireEvent.drop(screen.getByRole('button', { name: /drop the certificate here/i }), {
      dataTransfer: { files: [tamperedFile] },
    });
    expect(await screen.findByText(/valid-tampered\.pdf/i)).toBeInTheDocument();
    expect(submitBtn).toBeEnabled();

    // 1) 56 UTF-8 bytes triggers warning; >64 UTF-8 bytes triggers counter red & error after blur
    await user.clear(titleInput);
    await user.type(titleInput, 'é'.repeat(28));
    expect(screen.getByTestId('title-byte-counter')).toHaveTextContent('56 / 64');
    expect(screen.getByText('Approaching the 64-byte limit (56 / 64 bytes).')).toBeInTheDocument();
    expect(submitBtn).toBeEnabled();

    await user.type(titleInput, 'é'.repeat(5));
    expect(screen.getByTestId('title-byte-counter')).toHaveTextContent('66 / 64');
    expect(submitBtn).toBeDisabled();
    // No inline error alert until blur
    expect(
      screen.queryByText('The public title must be 64 UTF-8 bytes or fewer.')
    ).not.toBeInTheDocument();
    fireEvent.blur(titleInput);
    expect(
      await screen.findByText('The public title must be 64 UTF-8 bytes or fewer.')
    ).toBeInTheDocument();
    expect(titleInput).toHaveAttribute('aria-invalid', 'true');

    // Fix title
    await user.clear(titleInput);
    await user.type(titleInput, 'Valid Title');
    expect(submitBtn).toBeEnabled();

    // 2) Reject today and past expiry date when No expiry is unticked
    await user.click(screen.getByLabelText(/no expiry/i));
    const dateInput = screen.getByLabelText(/expiry date/i);
    expect(submitBtn).toBeDisabled();

    fireEvent.change(dateInput, { target: { value: getTodayUtcYmd() } });
    fireEvent.blur(dateInput);
    expect(
      await screen.findByText('The expiry date must be after today.')
    ).toBeInTheDocument();
    expect(submitBtn).toBeDisabled();

    fireEvent.change(dateInput, { target: { value: '2020-01-01' } });
    expect(
      screen.getByText('The expiry date must be after today.')
    ).toBeInTheDocument();
    expect(submitBtn).toBeDisabled();

    // Future date re-enables submit
    fireEvent.change(dateInput, { target: { value: '2099-12-31' } });
    expect(submitBtn).toBeEnabled();
  });

  it('shows waiting panel while confirming, then renders receipt with serial, hash, and salt rules', async () => {
    const user = userEvent.setup();
    const registry = new MockRegistry({
      writeDelayMs: 60,
      initialCaller: MOCK_ACCOUNTS.ALGER1,
    });
    const issueSpy = vi.spyOn(registry, 'issueCredential');
    renderIssuePage({ registry });

    await screen.findByRole('button', { name: /confirm and sign/i });

    const tamperedFile = dataUrlToFile(tamperedPdfDataUrl, 'valid-tampered.pdf');
    const expectedHash = await hashFile(tamperedFile);
    fireEvent.drop(screen.getByRole('button', { name: /drop the certificate here/i }), {
      dataTransfer: { files: [tamperedFile] },
    });
    await screen.findByText(/valid-tampered\.pdf/i);

    await user.selectOptions(
      screen.getByLabelText(/credential type/i),
      String(CredentialType.Award)
    );
    const titleInput = screen.getByLabelText(/short public title/i);
    await user.clear(titleInput);
    await user.type(titleInput, 'Security Honors');

    const matriculeInput = screen.getByLabelText(/matricule/i);
    await user.type(matriculeInput, '202331048291');
    const generatedSalt = (screen.getByLabelText(/generated salt/i) as HTMLInputElement).value;
    expect(generatedSalt).toMatch(/^[0-9a-f]{32}$/);

    // Capture JSON blob written on download using FileReader (jsdom Blob lacks .text())
    let capturedJson = '';
    const originalCreateObjectURL = URL.createObjectURL;
    const originalRevokeObjectURL = URL.revokeObjectURL;
    const anchorClickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => {});
    URL.createObjectURL = vi.fn((blob: Blob) => {
      const reader = new FileReader();
      reader.onload = () => {
        capturedJson = String(reader.result ?? '');
      };
      reader.readAsText(blob);
      return 'blob:mock';
    });
    URL.revokeObjectURL = vi.fn();

    await user.click(screen.getByRole('button', { name: /confirm and sign/i }));

    // Pending panel appears while confirmation runs and keeps page heading visible
    expect(await screen.findByText('Waiting for confirmation…')).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: /register a new certificate/i })
    ).toBeInTheDocument();

    // Receipt appears after confirmation and keeps page heading visible
    expect(await screen.findByText('OFFICIAL RECEIPT')).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: /register a new certificate/i })
    ).toBeInTheDocument();
    const receiptCard = screen.getByRole('article', { name: 'OFFICIAL RECEIPT' });
    expect(within(receiptCard).getByText('Security Honors')).toBeInTheDocument();
    expect(within(receiptCard).getByText(/CC-\d{4}-00421/)).toBeInTheDocument();
    expect(within(receiptCard).getByText(shortenHex(expectedHash))).toBeInTheDocument();
    expect(within(receiptCard).getByText('202331048291')).toBeInTheDocument();
    expect(within(receiptCard).getByText(generatedSalt)).toBeInTheDocument();
    expect(
      within(receiptCard).getByText('Keep this receipt: you need the salt to look up your credentials.')
    ).toBeInTheDocument();
    expect(
      within(receiptCard).getByText('Document Fingerprint (SHA-256)').closest('div')
    ).not.toHaveClass('sm:col-span-2');
    expect(
      within(receiptCard).getByRole('img', { name: /verification qr code for cc-\d{4}-00421/i })
    ).toBeInTheDocument();
    expect(within(receiptCard).getByRole('button', { name: /download qr/i })).toBeInTheDocument();
    expect(within(receiptCard).getByRole('link', { name: /open verify link/i })).toHaveAttribute(
      'href',
      expect.stringContaining('/verify?serial=CC-')
    );

    // Verify holderRef was computed (non-zero) when matricule was provided
    expect(issueSpy.mock.calls[0]?.[0].holderRef).not.toBe(ZeroHash);

    await user.click(within(receiptCard).getByRole('button', { name: /download json/i }));
    await waitFor(() => expect(capturedJson).toContain(generatedSalt));
    const parsed = JSON.parse(capturedJson) as {
      rawSerial: number;
      docHash: string;
      matricule?: string;
      salt?: string;
      note?: string;
    };
    expect(parsed.rawSerial).toBe(421);
    expect(parsed.docHash).toBe(expectedHash);
    expect(parsed.matricule).toBe('202331048291');
    expect(parsed.salt).toBe(generatedSalt);
    expect(parsed.note).toBe('Keep this receipt: you need the salt to look up your credentials.');

    // Issue second credential WITHOUT matricule -> receipt omits matricule and salt
    await user.click(screen.getByRole('button', { name: /issue another credential/i }));
    const resavedFile = dataUrlToFile(resavedPdfDataUrl, 'valid-resaved.pdf');
    fireEvent.drop(screen.getByRole('button', { name: /drop the certificate here/i }), {
      dataTransfer: { files: [resavedFile] },
    });
    await screen.findByText(/valid-resaved\.pdf/i);
    const titleInput2 = screen.getByLabelText(/short public title/i);
    await user.clear(titleInput2);
    await user.type(titleInput2, 'No Matricule Cert');
    await user.click(screen.getByRole('button', { name: /confirm and sign/i }));

    expect(await screen.findByText('OFFICIAL RECEIPT')).toBeInTheDocument();
    expect(issueSpy.mock.calls[1]?.[0].holderRef).toBe(ZeroHash);
    expect(screen.queryByText(/keep this receipt/i)).not.toBeInTheDocument();
    const receiptCardNoMatricule = screen.getByRole('article', { name: 'OFFICIAL RECEIPT' });
    expect(receiptCardNoMatricule).toHaveClass('print-preserve', 'print:shadow-none');
    expect(within(receiptCardNoMatricule).getByRole('contentinfo')).toHaveClass('no-print');
    expect(
      within(receiptCardNoMatricule).getByText('Document Fingerprint (SHA-256)').closest('div')
    ).toHaveClass('sm:col-span-2');

    capturedJson = '';
    await user.click(
      within(receiptCardNoMatricule).getByRole('button', { name: /download json/i })
    );
    await waitFor(() => expect(capturedJson).toContain('No Matricule Cert'));
    const parsedWithoutMatricule = JSON.parse(capturedJson) as {
      title: string;
      matricule?: string;
      salt?: string;
      note?: string;
    };
    expect(parsedWithoutMatricule.title).toBe('No Matricule Cert');
    expect(parsedWithoutMatricule.matricule).toBeUndefined();
    expect(parsedWithoutMatricule.salt).toBeUndefined();
    expect(parsedWithoutMatricule.note).toBeUndefined();

    anchorClickSpy.mockRestore();
    URL.createObjectURL = originalCreateObjectURL;
    URL.revokeObjectURL = originalRevokeObjectURL;
  });

  it('shows duplicate error for valid.pdf and keeps form filled on MetaMask 4001 cancel', async () => {
    const user = userEvent.setup();
    const registry = new MockRegistry({
      writeDelayMs: 0,
      initialCaller: MOCK_ACCOUNTS.ALGER1,
    });
    renderIssuePage({ registry });

    await screen.findByRole('button', { name: /confirm and sign/i });

    // Duplicate PDF (valid.pdf is already seeded)
    const validFile = dataUrlToFile(validPdfDataUrl, 'valid.pdf');
    fireEvent.drop(screen.getByRole('button', { name: /drop the certificate here/i }), {
      dataTransfer: { files: [validFile] },
    });
    await screen.findByText(/valid\.pdf/i);

    const titleInput = screen.getByLabelText(/short public title/i);
    await user.clear(titleInput);
    await user.type(titleInput, 'Kept After Error');

    await user.click(screen.getByRole('button', { name: /confirm and sign/i }));
    expect(
      await screen.findByText('This certificate fingerprint is already registered.')
    ).toBeInTheDocument();
    expect((screen.getByLabelText(/short public title/i) as HTMLInputElement).value).toBe(
      'Kept After Error'
    );

    // Wallet cancellation (code 4001) keeps form filled
    vi.spyOn(registry, 'issueCredential').mockRejectedValueOnce({ code: 4001 });
    await user.click(screen.getByRole('button', { name: /confirm and sign/i }));
    expect(
      await screen.findByText('You cancelled the signature request in MetaMask.')
    ).toBeInTheDocument();
    expect((screen.getByLabelText(/short public title/i) as HTMLInputElement).value).toBe(
      'Kept After Error'
    );
  });

  it('supports revoking a credential from the institution table with a required reason', async () => {
    const user = userEvent.setup();
    renderIssuePage();

    const rowTitle = await screen.findByText('Introduction to Cryptography');
    const row = rowTitle.closest('tr')!;
    expect(within(row).getByText('Valid')).toBeInTheDocument();

    await user.click(within(row).getByRole('button', { name: 'Revoke' }));

    const dialog = screen.getByRole('alertdialog');
    const reasonInput = within(dialog).getByLabelText(/reason for revocation/i);
    const revokeSubmit = within(dialog).getByRole('button', {
      name: 'Revoke credential',
    });
    expect(reasonInput).toHaveFocus();
    expect(revokeSubmit).toBeDisabled();
    expect(
      within(dialog).getByText('Enter 3 to 120 characters to enable revocation.')
    ).toBeInTheDocument();

    // Too short reason shows inline error only after blur
    await user.type(reasonInput, 'ab');
    expect(
      within(dialog).queryByText('Too short: enter at least 3 characters.')
    ).not.toBeInTheDocument();
    fireEvent.blur(reasonInput);
    expect(
      within(dialog).getByText('Too short: enter at least 3 characters.')
    ).toBeInTheDocument();
    expect(revokeSubmit).toBeDisabled();

    await user.clear(reasonInput);
    await user.type(reasonInput, 'Typo in issued PDF');
    expect(revokeSubmit).toBeEnabled();
    await user.click(revokeSubmit);

    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());

    const updatedRow = screen.getByText('Introduction to Cryptography').closest('tr')!;
    expect(within(updatedRow).getAllByText('Revoked').length).toBeGreaterThanOrEqual(1);
    expect(
      within(updatedRow).queryByRole('button', { name: 'Revoke' })
    ).not.toBeInTheDocument();
  });

  it('supports Existing student receipt upload & salt normalization, clean header layout, and institutional table scoping', async () => {
    const user = userEvent.setup();
    const registry = new MockRegistry({
      writeDelayMs: 0,
      initialCaller: MOCK_ACCOUNTS.ALGER1,
    });
    const issueSpy = vi.spyOn(registry, 'issueCredential');
    renderIssuePage({ registry });

    await screen.findByRole('button', { name: /confirm and sign/i });

    // Institution name shown once as subtitle, no duplicated Network box, toggle inside Choose PDF card
    expect(
      screen.getByText("Université d'Alger 1 — Benyoucef Benkhedda")
    ).toBeInTheDocument();
    expect(
      within(screen.getByRole('main')).queryByText(/local demo network \(simulated\)/i)
    ).not.toBeInTheDocument();
    expect(
      screen.getByText('Use the same salt for every credential of the same student.')
    ).toBeInTheDocument();

    // Institution table is limited to connected ALGER1 (has 00420 and 00184, NOT ESI's 00419)
    expect(await screen.findByText('Introduction to Cryptography')).toBeInTheDocument();
    expect(screen.getByText('Embedded Systems Internship')).toBeInTheDocument();
    expect(screen.queryByText('Hackathon national, 1ère place')).not.toBeInTheDocument();

    // Switch to Existing student and load demo-receipt.json
    await user.click(screen.getByRole('button', { name: /existing student/i }));
    const receiptInput = screen.getByLabelText(/load previous receipt \(\.json\)/i, {
      selector: 'input',
    }) as HTMLInputElement;
    const receiptFile = new File([demoReceiptRaw], 'demo-receipt.json', {
      type: 'application/json',
    });
    fireEvent.change(receiptInput, { target: { files: [receiptFile] } });

    expect(
      await screen.findByText(/previous receipt loaded/i)
    ).toBeInTheDocument();
    expect((screen.getByLabelText(/matricule/i) as HTMLInputElement).value).toBe(
      MOCK_HOLDER_DEMO.matricule
    );
    expect((screen.getByLabelText(/existing salt/i) as HTMLInputElement).value).toBe(
      MOCK_HOLDER_DEMO.salt
    );

    // Edit existing salt with uppercase/spaces -> normalized on submit
    const existingSaltInput = screen.getByLabelText(/existing salt/i);
    await user.clear(existingSaltInput);
    await user.type(existingSaltInput, '  9F4A 8C21 E07B4D3E 9A10B2C4D6E8F012  ');

    const pdf = dataUrlToFile(tamperedPdfDataUrl, 'valid-tampered.pdf');
    fireEvent.drop(screen.getByRole('button', { name: /drop the certificate here/i }), {
      dataTransfer: { files: [pdf] },
    });
    await screen.findByText(/valid-tampered\.pdf/i);

    await user.click(screen.getByRole('button', { name: /confirm and sign/i }));
    expect(await screen.findByText('OFFICIAL RECEIPT')).toBeInTheDocument();

    const expectedHolderRef = computeHolderRef(
      MOCK_HOLDER_DEMO.matricule,
      MOCK_HOLDER_DEMO.salt
    );
    expect(issueSpy.mock.calls[0]?.[0].holderRef).toBe(expectedHolderRef);
  });

  it('shows error with Retry button when loading the institution table fails (not empty state)', async () => {
    const user = userEvent.setup();
    const registry = new MockRegistry({
      writeDelayMs: 0,
      initialCaller: MOCK_ACCOUNTS.ALGER1,
    });
    const rawSpy = vi.spyOn(registry, 'getRawEvents').mockRejectedValueOnce({
      code: 'NETWORK_ERROR',
      message: 'RPC offline',
    });

    renderIssuePage({ registry });

    expect(
      await screen.findByText('Cannot reach the local blockchain node. Check that it is running.')
    ).toBeInTheDocument();
    expect(screen.queryByText('No credentials issued yet')).not.toBeInTheDocument();

    const retryBtn = screen.getByRole('button', { name: /retry/i });
    rawSpy.mockRestore();
    await user.click(retryBtn);

    expect(await screen.findByText('Introduction to Cryptography')).toBeInTheDocument();
  });

  it('provides Copy button & recovery hint for new salt, optional matricule validation without blocking submit, and Batch 50 hint', async () => {
    const user = userEvent.setup();
    renderIssuePage();

    await screen.findByRole('button', { name: /confirm and sign/i });
    expect(screen.getByText('Keep it: it cannot be recovered.')).toBeInTheDocument();

    const writeTextSpy = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: writeTextSpy },
      configurable: true,
    });

    const saltVal = (screen.getByLabelText(/generated salt/i) as HTMLInputElement).value;
    await user.click(screen.getByRole('button', { name: /copy salt/i }));
    expect(writeTextSpy).toHaveBeenCalledWith(saltVal);

    // Optional short matricule error shown after blur without disabling Confirm & sign if required fields are valid
    const pdf = dataUrlToFile(tamperedPdfDataUrl, 'valid-tampered.pdf');
    fireEvent.drop(screen.getByRole('button', { name: /drop the certificate here/i }), {
      dataTransfer: { files: [pdf] },
    });
    await screen.findByText(/valid-tampered\.pdf/i);

    const matriculeInput = screen.getByLabelText(/matricule/i);
    await user.type(matriculeInput, '12');
    fireEvent.blur(matriculeInput);
    expect(
      screen.getByText('Too short: enter at least 4 letters or digits.')
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /confirm and sign/i })).toBeEnabled();

    // Switch to batch mode and verify exact hint & N / 50 counter
    await user.click(screen.getByRole('button', { name: /batch mode/i }));
    expect(screen.getByText('Up to 50 PDF files, 10 MB each.')).toBeInTheDocument();
    expect(screen.getByText('0 / 50')).toBeInTheDocument();
  });

  it('enforces batch limit of 50, detects duplicates before sending, sets zero holderRef, and issues valid batch', async () => {
    const user = userEvent.setup();
    const registry = new MockRegistry({
      writeDelayMs: 0,
      initialCaller: MOCK_ACCOUNTS.ALGER1,
    });
    const batchSpy = vi.spyOn(registry, 'issueBatch');
    renderIssuePage({ registry });

    const batchToggle = await screen.findByRole('button', { name: /batch mode/i });
    await user.click(batchToggle);

    expect(
      screen.getByText(
        'Batch mode sets no student reference (holder reference is zero for every item).'
      )
    ).toBeInTheDocument();

    // 51 files rejected
    const fiftyOne = Array.from({ length: 51 }, (_, i) =>
      new File([`%PDF-1.4\nFile ${i}`], `cert-${i}.pdf`, { type: 'application/pdf' })
    );
    fireEvent.drop(screen.getByRole('button', { name: /drop the certificate here/i }), {
      dataTransfer: { files: fiftyOne },
    });
    expect(
      await screen.findByText('A batch cannot contain more than 50 files.')
    ).toBeInTheDocument();

    // Drop duplicate pair -> blocks batch submission
    const fileA = dataUrlToFile(tamperedPdfDataUrl, 'a.pdf');
    const fileB = dataUrlToFile(resavedPdfDataUrl, 'b.pdf');
    const fileADup = dataUrlToFile(tamperedPdfDataUrl, 'a-copy.pdf');

    fireEvent.drop(screen.getByRole('button', { name: /drop the certificate here/i }), {
      dataTransfer: { files: [fileA, fileB, fileADup] },
    });

    expect(await screen.findByText('Duplicate')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /sign & issue batch/i }));
    expect(
      await screen.findByText(
        'Remove duplicate or already-registered PDFs before signing the batch.'
      )
    ).toBeInTheDocument();

    // Remove the duplicate row and issue remaining 2 files
    const removeButtons = screen.getAllByRole('button', { name: /remove file/i });
    await user.click(removeButtons[2]);
    await waitFor(() => expect(screen.queryByText('Duplicate')).not.toBeInTheDocument());

    await user.click(screen.getByRole('button', { name: /sign & issue batch \(2\)/i }));
    expect(await screen.findByText('Batch registered (2 credentials)')).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: /register a new certificate/i })
    ).toBeInTheDocument();
    expect(batchSpy.mock.calls[0]?.[0].every((item) => item.holderRef === ZeroHash)).toBe(true);
    expect(
      screen.getByRole('button', { name: /download all receipts \(json\)/i })
    ).toBeInTheDocument();
  });
});
