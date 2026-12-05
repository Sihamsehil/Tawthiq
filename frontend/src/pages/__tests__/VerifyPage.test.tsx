import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ZeroHash } from 'ethers';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import resavedPdfDataUrl from '../../../samples/valid-resaved.pdf?inline';
import tamperedPdfDataUrl from '../../../samples/valid-tampered.pdf?inline';
import validPdfDataUrl from '../../../samples/valid.pdf?inline';
import { AppProviders, AppRoutes } from '../../App';
import { SupportedLang } from '../../lib/errors';
import { hashFile, MAX_PDF_BYTES } from '../../lib/hash';
import { MOCK_ACCOUNTS, MockRegistry } from '../../lib/MockRegistry';
import { CredentialStatus, CredentialType, RegistryClient } from '../../types/credential';

function dataUrlToFile(dataUrl: string, name: string): File {
  const base64 = dataUrl.split(',')[1] ?? '';
  const binary = window.atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new File([bytes], name, { type: 'application/pdf' });
}

function renderVerify({
  lang = 'en',
  registry = new MockRegistry({ writeDelayMs: 0 }),
  initialPath = '/verify',
}: {
  lang?: SupportedLang;
  registry?: RegistryClient;
  initialPath?: string;
} = {}) {
  return render(
    <AppProviders
      clientOverride={registry}
      isMockOverride={true}
      initialAccount={null}
      initialLang={lang}
    >
      <MemoryRouter initialEntries={[initialPath]}>
        <AppRoutes />
      </MemoryRouter>
    </AppProviders>
  );
}

describe('VerifyPage (Phase 6)', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('returns Valid when dropping valid.pdf and resets via Check another file', async () => {
    const user = userEvent.setup();
    renderVerify();

    const heroHeading = screen.getByRole('heading', {
      name: /verify a certificate independently/i,
    });
    expect(heroHeading).toHaveClass('text-display-lg-mobile', 'sm:text-display-lg');
    expect(heroHeading.closest('.max-w-3xl')).not.toBeNull();

    const dropButton = screen.getByRole('button', {
      name: /drop the certificate here/i,
    });
    const validFile = dataUrlToFile(validPdfDataUrl, 'valid.pdf');

    fireEvent.drop(dropButton, { dataTransfer: { files: [validFile] } });

    expect(await screen.findByText('This document is authentic')).toBeInTheDocument();
    const main = screen.getByRole('main');
    expect(within(main).getByText('VERIFIED RECORD')).toBeInTheDocument();
    expect(within(main).queryByText(/^Valid$/i)).not.toBeInTheDocument();
    expect(
      within(main).queryByRole('button', { name: /issuer address/i })
    ).not.toBeInTheDocument();
    expect(
      screen.getByText("École nationale supérieure d'informatique (ESI)")
    ).toBeInTheDocument();
    expect(screen.getByText('Hackathon national, 1ère place')).toBeInTheDocument();
    expect(screen.getByText('2026-05-18')).toBeInTheDocument();
    expect(screen.getByText('No expiry')).toBeInTheDocument();
    expect(screen.getByText('CC-2026-00419')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /check another file/i }));
    expect(
      screen.getByRole('button', { name: /drop the certificate here/i })
    ).toBeInTheDocument();
  });

  it('returns Not found when dropping valid-tampered.pdf or valid-resaved.pdf', async () => {
    const { unmount } = renderVerify();

    const tamperedFile = dataUrlToFile(tamperedPdfDataUrl, 'valid-tampered.pdf');
    fireEvent.drop(screen.getByRole('button', { name: /drop the certificate here/i }), {
      dataTransfer: { files: [tamperedFile] },
    });
    expect(await screen.findByText('No record matches this file')).toBeInTheDocument();
    expect(within(screen.getByRole('main')).getByText('Not found')).toBeInTheDocument();
    unmount();

    renderVerify();
    const resavedFile = dataUrlToFile(resavedPdfDataUrl, 'valid-resaved.pdf');
    fireEvent.drop(screen.getByRole('button', { name: /drop the certificate here/i }), {
      dataTransfer: { files: [resavedFile] },
    });
    expect(await screen.findByText('No record matches this file')).toBeInTheDocument();
  });

  it('rejects a .txt file or a PDF over 10 MB with the design error banner', () => {
    renderVerify();
    const dropButton = screen.getByRole('button', {
      name: /drop the certificate here/i,
    });

    const txtFile = new File(['plain text'], 'readme.txt', { type: 'text/plain' });
    fireEvent.drop(dropButton, { dataTransfer: { files: [txtFile] } });
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Unsupported file or exceeds size limit'
    );

    const largePdf = new File(
      [new Uint8Array(MAX_PDF_BYTES + 1)],
      'huge.pdf',
      { type: 'application/pdf' }
    );
    fireEvent.drop(dropButton, { dataTransfer: { files: [largePdf] } });
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Please select a PDF file under 10 MB.'
    );
  });

  it('shows serial guidance, cleans pasted serials, disables submit until valid, and returns lookup result for 419, 00419, and CC-2026-00419', async () => {
    const user = userEvent.setup();
    renderVerify();

    const input = screen.getByLabelText(/certificate serial number/i);
    const lookupBtn = screen.getByRole('button', { name: /look up serial/i });

    expect(
      screen.queryByText(
        'Example: CC-2026-00419. You can also type just the number, for example 419.'
      )
    ).not.toBeInTheDocument();
    expect(input).toHaveAttribute('placeholder', 'CC-2026-00419');
    expect(lookupBtn).toBeDisabled();

    // Bad serial waits until blur to display error
    await user.type(input, 'bad');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    fireEvent.blur(input);
    expect(screen.getByRole('alert')).toHaveTextContent(
      /invalid serial number \(example: cc-2026-00419 or 419\)/i
    );
    expect(lookupBtn).toBeDisabled();

    // Paste with spaces cleans up automatically
    fireEvent.paste(input, {
      clipboardData: { getData: () => '  CC - 2026 - 00419  ' },
    });
    expect(input).toHaveValue('CC-2026-00419');
    expect(screen.getByText('Looks good')).toBeInTheDocument();
    expect(lookupBtn).toBeEnabled();

    for (const query of ['419', '00419', 'CC-2026-00419']) {
      const serialField = screen.getByLabelText(/certificate serial number/i);
      await user.clear(serialField);
      await user.type(serialField, query);
      await user.click(screen.getByRole('button', { name: /look up serial/i }));

      expect(
        await screen.findByText(
          'This confirms a record exists. To prove a document is genuine, upload the PDF.'
        )
      ).toBeInTheDocument();
      const main = screen.getByRole('main');
      expect(
        within(main).getByText("École nationale supérieure d'informatique (ESI)")
      ).toBeInTheDocument();
      expect(within(main).getByText('CC-2026-00419')).toBeInTheDocument();
      expect(within(main).getByText('Valid')).toBeInTheDocument();
      expect(
        within(main).queryByText('Hackathon national, 1ère place')
      ).not.toBeInTheDocument();

      await user.click(screen.getByRole('button', { name: /check another file/i }));
    }

    const serialField = screen.getByLabelText(/certificate serial number/i);
    await user.clear(serialField);
    await user.type(serialField, '99999');
    await user.click(screen.getByRole('button', { name: /look up serial/i }));

    expect(
      await screen.findByText('No record matches this serial number')
    ).toBeInTheDocument();
    expect(within(screen.getByRole('main')).getByText('Not found')).toBeInTheDocument();
  });

  it('ensures Revoked beats Expired on VerifyPage', async () => {
    let clock = 1_780_000_000;
    const registry = new MockRegistry({
      writeDelayMs: 0,
      initialCaller: MOCK_ACCOUNTS.ESI,
      nowProvider: () => clock,
    });

    const pdf = new File(['%PDF-1.4\nRevoked and Expired'], 'test.pdf', {
      type: 'application/pdf',
    });
    const docHash = await hashFile(pdf);

    await (
      await registry.issueCredential({
        docHash,
        credType: CredentialType.Course,
        expiresAt: clock + 100,
        holderRef: ZeroHash,
        title: 'Revoked Before Expiry',
      })
    ).wait();

    clock += 10;
    await (await registry.revokeCredential(docHash, 'Mistake')).wait();

    // Advance past expiry date
    clock += 500;
    expect((await registry.verify(docHash)).status).toBe(CredentialStatus.Revoked);

    renderVerify({ registry });
    fireEvent.drop(screen.getByRole('button', { name: /drop the certificate here/i }), {
      dataTransfer: { files: [pdf] },
    });

    expect(
      await screen.findByText(/this credential was revoked on/i)
    ).toBeInTheDocument();
    expect(screen.queryByText(/authentic, but expired/i)).not.toBeInTheDocument();
  });

  it('works cleanly in French and handles RPC unreachable errors without raw hex', async () => {
    const user = userEvent.setup();
    const { unmount: unmountFr } = renderVerify({ lang: 'fr' });

    expect(
      screen.getByRole('heading', { name: 'Vérifier un certificat en toute autonomie' })
    ).toBeInTheDocument();

    const validFile = dataUrlToFile(validPdfDataUrl, 'valid.pdf');
    fireEvent.drop(screen.getByRole('button', { name: /déposez le certificat ici/i }), {
      dataTransfer: { files: [validFile] },
    });

    expect(await screen.findByText('Ce document est authentique')).toBeInTheDocument();
    expect(screen.getByText('REGISTRE VÉRIFIÉ')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /vérifier un autre fichier/i }));
    unmountFr();

    // Test RPC unreachable state
    const failingRegistry = new MockRegistry({ writeDelayMs: 0 });
    vi.spyOn(failingRegistry, 'verify').mockRejectedValueOnce({
      code: 'NETWORK_ERROR',
      message: 'Failed to fetch http://127.0.0.1:8545 0xdeadbeef',
    });

    const { unmount } = renderVerify({ lang: 'en', registry: failingRegistry });
    fireEvent.drop(
      screen.getByRole('button', { name: /drop the certificate here/i }),
      { dataTransfer: { files: [validFile] } }
    );

    expect(await screen.findByText('Unable to reach the registry')).toBeInTheDocument();
    expect(
      screen.getByText('Cannot reach the local blockchain node. Check that it is running.')
    ).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveClass('border-revoked');
    expect(screen.queryByText(/0xdeadbeef/)).not.toBeInTheDocument();
    unmount();
  });

  it('allows DevMockPanel to force each Verify result state', async () => {
    const user = userEvent.setup();
    renderVerify();

    const devPanel = screen.getByRole('complementary', { name: /developer mock controls/i });
    const select = within(devPanel).getByLabelText(/verify preview/i);

    await user.selectOptions(select, 'valid');
    expect(await screen.findByText('This document is authentic')).toBeInTheDocument();
    expect(within(screen.getByRole('main')).queryByText(/^Valid$/i)).not.toBeInTheDocument();

    await user.selectOptions(select, 'expired');
    expect(
      await screen.findByText('Authentic, but expired on 2026-09-01')
    ).toBeInTheDocument();
    const expiredDateCell = within(screen.getByRole('main')).getByText('2026-09-01');
    expect(expiredDateCell).toHaveClass('text-expired');

    await user.selectOptions(select, 'revoked');
    expect(
      await screen.findByText('This credential was revoked on 2026-11-12')
    ).toBeInTheDocument();
    const revokedMain = screen.getByRole('main');
    expect(within(revokedMain).getByText('USTHB — Bab Ezzouar')).toBeInTheDocument();
    expect(within(revokedMain).getByText('2026-11-12')).toBeInTheDocument();
    expect(within(revokedMain).getByText('CC-2026-00302')).toBeInTheDocument();
    expect(within(revokedMain).getByText(/0x19d2/i)).toBeInTheDocument();
    expect(
      within(revokedMain).queryByText('National AI Symposium Participation')
    ).not.toBeInTheDocument();

    await user.selectOptions(select, 'not-found');
    expect(await screen.findByText('No record matches this file')).toBeInTheDocument();

    await user.selectOptions(select, 'serial');
    expect(
      await screen.findByText(
        'This confirms a record exists. To prove a document is genuine, upload the PDF.'
      )
    ).toBeInTheDocument();
    expect(
      within(screen.getByRole('main')).queryByText('Hackathon national, 1ère place')
    ).not.toBeInTheDocument();
  });

  it('auto-verifies via QR URL ?serial= and ?hash= params and clears params on reset', async () => {
    const user = userEvent.setup();
    const { unmount } = renderVerify({ initialPath: '/verify?serial=CC-2026-00419' });

    expect(
      await screen.findByText(
        'This confirms a record exists. To prove a document is genuine, upload the PDF.'
      )
    ).toBeInTheDocument();
    expect(within(screen.getByRole('main')).getByText('CC-2026-00419')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /check another file/i }));
    expect(
      await screen.findByRole('heading', { name: /verify a certificate independently/i })
    ).toBeInTheDocument();
    unmount();

    const validFile = dataUrlToFile(validPdfDataUrl, 'valid.pdf');
    const validHash = await hashFile(validFile);
    renderVerify({ initialPath: `/verify?hash=${validHash}` });

    expect(await screen.findByText('This document is authentic')).toBeInTheDocument();
  });

  it('renders optional QR verification controls and reports invalid QR image uploads', async () => {
    renderVerify();

    expect(screen.getByText('Verify via QR code')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /upload qr image/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /scan with camera/i })).toBeInTheDocument();

    const fileInput = screen.getByLabelText(/upload qr image/i) as HTMLInputElement;
    const invalidFile = new File(['not an image'], 'bad.txt', { type: 'text/plain' });
    fireEvent.change(fileInput, { target: { files: [invalidFile] } });

    expect(
      await screen.findByText('Please choose a valid image file (.png, .jpg, .svg).')
    ).toBeInTheDocument();
  });
});
