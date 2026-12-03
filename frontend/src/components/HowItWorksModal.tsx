import { useI18n } from '../i18n';
import { ConfirmModal } from './ConfirmModal';

export interface HowItWorksModalProps {
  open: boolean;
  onClose: () => void;
}

export function HowItWorksModal({ open, onClose }: HowItWorksModalProps) {
  const { t } = useI18n();

  return (
    <ConfirmModal
      open={open}
      onClose={onClose}
      title={t.howItWorks.title}
      cancelLabel={t.common.close}
    >
      <p className="font-body text-body-md text-light-on-surface-variant">
        {t.howItWorks.intro}
      </p>
      <ol className="flex flex-col gap-gutter-sm">
        {t.howItWorks.steps.map((step) => (
          <li
            key={step.title}
            className="rounded-sm border border-light-outline-variant bg-light-surface-container-low p-gutter-md"
          >
            <h4 className="font-title text-title-md text-light-on-surface">{step.title}</h4>
            <p className="font-body text-body-md text-light-on-surface-variant mt-gutter-xs">
              {step.body}
            </p>
          </li>
        ))}
      </ol>
    </ConfirmModal>
  );
}
