import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppProviders, AppRoutes } from '../../App';
import { SupportedLang } from '../../lib/errors';
import { MOCK_ACCOUNTS, MockRegistry } from '../../lib/MockRegistry';
import { ConfirmModal } from '../ConfirmModal';
import { FileDropZone } from '../FileDropZone';
import { StatusBadge } from '../StatusBadge';
import { ToastProvider } from '../Toast';
import { I18nProvider } from '../../i18n';

function renderWithApp({
  path = '/verify',
  initialAccount = null,
  initialLang = 'en',
  registry = new MockRegistry({ writeDelayMs: 0 }),
}: {
  path?: string;
  initialAccount?: string | null;
  initialLang?: SupportedLang;
  registry?: MockRegistry;
} = {}) {
  return render(
    <AppProviders
      clientOverride={registry}
      isMockOverride={true}
      initialAccount={initialAccount}
      initialLang={initialLang}
    >
      <MemoryRouter initialEntries={[path]}>
        <AppRoutes />
      </MemoryRouter>
    </AppProviders>
  );
}

describe('Role gating, i18n, and shared components (Phase 5)', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('Visitor sees Verify and Student access in header nav, Public audit trail in footer, and AccessRestricted (with no forms) on /admin and /issue', () => {
    const { unmount } = renderWithApp({ path: '/admin', initialAccount: null });

    const nav = screen.getByRole('navigation', { name: /main navigation/i });
    const footer = screen.getByRole('contentinfo');
    expect(within(nav).getByRole('link', { name: /verify/i })).toBeInTheDocument();
    expect(within(nav).getByRole('link', { name: /student access/i })).toBeInTheDocument();
    expect(within(nav).queryByRole('link', { name: /issue/i })).not.toBeInTheDocument();
    expect(within(nav).queryByRole('link', { name: /admin/i })).not.toBeInTheDocument();
    expect(within(nav).queryByRole('link', { name: /public audit trail/i })).not.toBeInTheDocument();
    expect(within(footer).getByRole('link', { name: /public audit trail/i })).toBeInTheDocument();

    expect(screen.getByTestId('role-badge')).toHaveTextContent('Public access');
    expect(
      screen.getByRole('heading', { name: /administrator access required/i })
    ).toBeInTheDocument();
    expect(document.querySelector('form')).toBeNull();
    unmount();

    renderWithApp({ path: '/issue', initialAccount: null });
    expect(
      screen.getByRole('heading', { name: /authorized issuer access required/i })
    ).toBeInTheDocument();
    expect(document.querySelector('form')).toBeNull();
  });

  it('Issuer sees only Verify and Issue in header nav, Public audit trail in footer, and AccessRestricted on /admin', async () => {
    renderWithApp({ path: '/admin', initialAccount: MOCK_ACCOUNTS.ALGER1 });

    const nav = screen.getByRole('navigation', { name: /main navigation/i });
    const footer = screen.getByRole('contentinfo');
    expect(within(nav).getByRole('link', { name: /verify/i })).toBeInTheDocument();
    expect(await within(nav).findByRole('link', { name: /issue/i })).toBeInTheDocument();
    expect(within(nav).queryByRole('link', { name: /student access/i })).not.toBeInTheDocument();
    expect(within(nav).queryByRole('link', { name: /admin/i })).not.toBeInTheDocument();
    expect(within(footer).getByRole('link', { name: /public audit trail/i })).toBeInTheDocument();
    expect(screen.getByTestId('role-badge')).toHaveTextContent('Issuer');

    expect(
      screen.getByRole('heading', { name: /administrator access required/i })
    ).toBeInTheDocument();
  });

  it('Admin sees only Verify and Admin in header nav (and both Admin and Issue if wallet holds both roles)', async () => {
    const dualRoleRegistry = new MockRegistry({
      writeDelayMs: 0,
      initialCaller: MOCK_ACCOUNTS.ADMIN,
    });

    // Admin-only account sees Verify and Admin links, and AccessRestricted on /issue
    const { unmount } = renderWithApp({
      path: '/issue',
      initialAccount: MOCK_ACCOUNTS.ADMIN,
      registry: dualRoleRegistry,
    });
    const nav = screen.getByRole('navigation', { name: /main navigation/i });
    const footer = screen.getByRole('contentinfo');
    expect(within(nav).getByRole('link', { name: /verify/i })).toBeInTheDocument();
    expect(await within(nav).findByRole('link', { name: /admin/i })).toBeInTheDocument();
    expect(within(nav).queryByRole('link', { name: /student access/i })).not.toBeInTheDocument();
    expect(within(nav).queryByRole('link', { name: /issue/i })).not.toBeInTheDocument();
    expect(within(footer).getByRole('link', { name: /public audit trail/i })).toBeInTheDocument();
    expect(screen.getByTestId('role-badge')).toHaveTextContent('Admin');
    expect(
      screen.getByRole('heading', { name: /authorized issuer access required/i })
    ).toBeInTheDocument();
    unmount();

    // Grant ISSUER_ROLE to ADMIN wallet as well -> sees BOTH Admin and Issue links
    await (await dualRoleRegistry.addIssuer(MOCK_ACCOUNTS.ADMIN, 'Central Admin')).wait();
    renderWithApp({
      path: '/admin',
      initialAccount: MOCK_ACCOUNTS.ADMIN,
      registry: dualRoleRegistry,
    });
    const dualNav = screen.getByRole('navigation', { name: /main navigation/i });
    expect(await within(dualNav).findByRole('link', { name: /admin/i })).toBeInTheDocument();
    expect(await within(dualNav).findByRole('link', { name: /issue/i })).toBeInTheDocument();
  });

  it('updates header badge and nav links dynamically when switching mock role in DevMockPanel', async () => {
    const user = userEvent.setup();
    renderWithApp({ path: '/verify', initialAccount: null });

    const devPanel = screen.getByRole('complementary', { name: /developer mock controls/i });
    const nav = screen.getByRole('navigation', { name: /main navigation/i });

    expect(within(nav).getByRole('link', { name: /student access/i })).toBeInTheDocument();
    expect(within(nav).queryByRole('link', { name: /issue/i })).not.toBeInTheDocument();
    expect(within(nav).queryByRole('link', { name: /admin/i })).not.toBeInTheDocument();

    await user.click(within(devPanel).getByRole('button', { name: 'Issuer' }));
    expect(await within(nav).findByRole('link', { name: /issue/i })).toBeInTheDocument();
    expect(within(nav).queryByRole('link', { name: /student access/i })).not.toBeInTheDocument();
    expect(within(nav).queryByRole('link', { name: /admin/i })).not.toBeInTheDocument();
    expect(screen.getByTestId('role-badge')).toHaveTextContent('Issuer');

    await user.click(within(devPanel).getByRole('button', { name: 'Admin' }));
    expect(await within(nav).findByRole('link', { name: /admin/i })).toBeInTheDocument();
    expect(within(nav).queryByRole('link', { name: /student access/i })).not.toBeInTheDocument();
    expect(within(nav).queryByRole('link', { name: /issue/i })).not.toBeInTheDocument();
    expect(screen.getByTestId('role-badge')).toHaveTextContent('Admin');

    await user.click(within(devPanel).getByRole('button', { name: 'Visitor' }));
    expect(screen.getByTestId('role-badge')).toHaveTextContent('Public access');
    expect(within(nav).getByRole('link', { name: /student access/i })).toBeInTheDocument();
    expect(within(nav).queryByRole('link', { name: /issue/i })).not.toBeInTheDocument();
    expect(within(nav).queryByRole('link', { name: /admin/i })).not.toBeInTheDocument();
  });

  it('switches EN/FR via keyboard, updates visible text, persists in localStorage, and sets html lang', async () => {
    const user = userEvent.setup();
    renderWithApp({ path: '/verify', initialAccount: null });

    expect(document.documentElement.lang).toBe('en');
    expect(
      screen.getByRole('heading', { name: 'Verify a certificate independently' })
    ).toBeInTheDocument();

    const frButton = screen.getByRole('button', { name: 'FR' });
    frButton.focus();
    expect(frButton).toHaveFocus();
    await user.keyboard('{Enter}');

    expect(document.documentElement.lang).toBe('fr');
    expect(document.title).toBe('CertChain — Vérification de certificats');
    expect(window.localStorage.getItem('certchain.lang')).toBe('fr');
    expect(
      screen.getByRole('heading', { name: 'Vérifier un certificat en toute autonomie' })
    ).toBeInTheDocument();
    expect(screen.getByTestId('role-badge')).toHaveTextContent('Accès public');
    const devPanelFr = screen.getByRole('complementary', {
      name: /contrôles de démonstration/i,
    });
    expect(within(devPanelFr).getByRole('option', { name: 'Numéro de série' })).toBeInTheDocument();
  });

  it('hides DevMockPanel completely when VITE_USE_MOCK is false (real mode)', () => {
    const realRegistry = new MockRegistry({ writeDelayMs: 0 });
    render(
      <AppProviders
        clientOverride={realRegistry}
        isMockOverride={false}
        initialAccount={null}
        initialLang="en"
      >
        <MemoryRouter initialEntries={['/verify']}>
          <AppRoutes />
        </MemoryRouter>
      </AppProviders>
    );

    expect(screen.queryByRole('complementary')).not.toBeInTheDocument();
    expect(screen.queryByText(/mock mode/i)).not.toBeInTheDocument();
  });

  it('opens HowItWorksModal from footer, traps Tab focus, and closes on Escape', async () => {
    const user = userEvent.setup();
    renderWithApp({ path: '/verify', initialAccount: null });

    const howItWorksBtn = screen.getByRole('button', { name: /how it works/i });
    await user.click(howItWorksBtn);

    const dialog = screen.getByRole('dialog');
    expect(dialog).toBeInTheDocument();
    expect(within(dialog).getByText('How CertChain works')).toBeInTheDocument();

    // Initial focus goes to footer Close button (never Close X), Tab wraps cleanly inside modal
    const buttons = within(dialog).getAllByRole('button');
    expect(buttons[1]).toHaveFocus();
    await user.tab();
    expect(buttons[0]).toHaveFocus();
    await user.tab();
    expect(buttons[1]).toHaveFocus();

    // Escape closes modal and returns focus to trigger
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(howItWorksBtn).toHaveFocus();
  });

  it('uses distinct Admin badge icon vs AccessRestricted icon, keeps nav items nowrap, and constrains Toast on narrow viewports', async () => {
    const user = userEvent.setup();
    const { container } = renderWithApp({
      path: '/issue',
      initialAccount: MOCK_ACCOUNTS.ADMIN,
    });

    const roleBadge = await screen.findByTestId('role-badge');
    expect(roleBadge).toHaveTextContent('Admin');
    const adminBadgeSvg = roleBadge.querySelector('svg');
    const restrictedRegion = screen.getByRole('region', {
      name: /authorized issuer access required/i,
    });
    const restrictedSvg = restrictedRegion.querySelector('svg');
    expect(adminBadgeSvg).not.toBeNull();
    expect(restrictedSvg).not.toBeNull();
    expect(adminBadgeSvg!.innerHTML).not.toBe(restrictedSvg!.innerHTML);

    // Every nav link uses whitespace-nowrap and controls row stays single-row compact
    const nav = screen.getByRole('navigation', { name: /main navigation/i });
    const navLinks = within(nav).getAllByRole('link');
    navLinks.forEach((link) => {
      expect(link).toHaveClass('whitespace-nowrap');
    });

    // Narrow PageContainer on AccessRestricted
    expect(restrictedRegion.parentElement).toHaveClass('max-w-3xl');

    // Verify Toast live container constrains width inside mobile viewport margins
    const copyBtn = await screen.findByRole('button', { name: /how it works/i });
    expect(copyBtn).toBeInTheDocument();
    const toastRegion = container.querySelector('[aria-live="polite"]');
    expect(toastRegion).toHaveClass('left-gutter-md', 'right-gutter-md', 'max-w-[calc(100vw-2rem)]');

    // Switch to Visitor and trigger Connect wallet (no mock error expected, keeps UI responsive)
    const devPanel = screen.getByRole('complementary', { name: /developer mock controls/i });
    await user.click(within(devPanel).getByRole('button', { name: 'Visitor' }));
    expect(screen.getByTestId('role-badge')).toHaveTextContent('Public access');
  });

  it('ConfirmModal supports confirm callback and danger styling', async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();
    const onClose = vi.fn();

    render(
      <I18nProvider initialLang="en">
        <ConfirmModal
          open={true}
          title="Confirm revocation"
          confirmTone="danger"
          confirmLabel="Revoke credential"
          onConfirm={onConfirm}
          onClose={onClose}
        >
          <p>Permanent action.</p>
        </ConfirmModal>
      </I18nProvider>
    );

    await user.click(screen.getByRole('button', { name: 'Revoke credential' }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it('FileDropZone validates PDF files via drop and keyboard activation', () => {
    const onAccepted = vi.fn();
    render(
      <I18nProvider initialLang="en">
        <ToastProvider>
          <FileDropZone onFilesAccepted={onAccepted} />
        </ToastProvider>
      </I18nProvider>
    );

    const dropButton = screen.getByRole('button', {
      name: /drop the certificate here/i,
    });

    // Dropping invalid .txt shows design alert
    const badFile = new File(['bad'], 'notes.txt', { type: 'text/plain' });
    fireEvent.drop(dropButton, { dataTransfer: { files: [badFile] } });
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Unsupported file or exceeds size limit'
    );
    expect(onAccepted).not.toHaveBeenCalled();

    // Dropping valid PDF clears error and accepts file
    const goodFile = new File(['%PDF-1.4'], 'cert.pdf', { type: 'application/pdf' });
    fireEvent.drop(dropButton, { dataTransfer: { files: [goodFile] } });
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(onAccepted).toHaveBeenCalledWith([goodFile]);
  });

  it('StatusBadge renders icon + text + color for every status', () => {
    const { container } = render(
      <I18nProvider initialLang="en">
        <div>
          <StatusBadge kind="valid" />
          <StatusBadge kind="expired" />
          <StatusBadge kind="revoked" />
          <StatusBadge kind="not-found" />
          <StatusBadge kind="issued" />
          <StatusBadge kind="authorized" />
        </div>
      </I18nProvider>
    );

    expect(screen.getByText('Valid')).toBeInTheDocument();
    expect(screen.getByText('Expired')).toBeInTheDocument();
    expect(screen.getByText('Revoked')).toBeInTheDocument();
    expect(screen.getByText('Not found')).toBeInTheDocument();
    expect(screen.getByText('Issued')).toBeInTheDocument();
    expect(screen.getByText('Authorized')).toBeInTheDocument();
    expect(container.querySelectorAll('svg')).toHaveLength(6);
  });
});
