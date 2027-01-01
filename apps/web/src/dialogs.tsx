import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { X } from "lucide-react";
import { useI18n } from "./i18n";
import { DangerButton, PrimaryButton, SecondaryButton } from "./staff-ui";

type ConfirmOptions = {
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
};

type ConfirmContextValue = {
  confirm: (options: ConfirmOptions) => Promise<boolean>;
};

const ConfirmContext = createContext<ConfirmContextValue | null>(null);

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const { t } = useI18n();
  const [pending, setPending] = useState<(ConfirmOptions & { resolve: (value: boolean) => void }) | null>(null);

  const confirm = useCallback((options: ConfirmOptions) => {
    return new Promise<boolean>((resolve) => {
      setPending({ ...options, resolve });
    });
  }, []);

  const value = useMemo(() => ({ confirm }), [confirm]);

  function close(result: boolean) {
    pending?.resolve(result);
    setPending(null);
  }

  return (
    <ConfirmContext.Provider value={value}>
      {children}
      {pending ? (
        <Modal
          open
          title={pending.title}
          onClose={() => close(false)}
          labelledBy="confirm-dialog-title"
        >
          <p className="text-sm leading-relaxed text-[#3f3a36]">{pending.message}</p>
          <div className="mt-5 flex flex-wrap justify-end gap-2">
            <SecondaryButton type="button" onClick={() => close(false)}>
              {pending.cancelLabel ?? t("confirm.cancel")}
            </SecondaryButton>
            {pending.danger ? (
              <DangerButton type="button" onClick={() => close(true)}>
                {pending.confirmLabel ?? t("confirm.continue")}
              </DangerButton>
            ) : (
              <PrimaryButton type="button" onClick={() => close(true)}>
                {pending.confirmLabel ?? t("confirm.continue")}
              </PrimaryButton>
            )}
          </div>
        </Modal>
      ) : null}
    </ConfirmContext.Provider>
  );
}

export function useConfirm() {
  const ctx = useContext(ConfirmContext);
  if (!ctx) {
    throw new Error("useConfirm must be used inside ConfirmProvider");
  }
  return ctx.confirm;
}

export async function confirmKeys(
  confirm: (options: ConfirmOptions) => Promise<boolean>,
  t: (key: string) => string,
  titleKey: string,
  bodyKey: string,
  confirmLabelKey?: string,
  danger = false,
) {
  return confirm({
    title: t(titleKey),
    message: t(bodyKey),
    confirmLabel: confirmLabelKey ? t(confirmLabelKey) : t("confirm.continue"),
    danger,
  });
}

export function Modal({
  open,
  title,
  onClose,
  children,
  labelledBy = "dialog-title",
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  labelledBy?: string;
}) {
  const { t } = useI18n();

  useEffect(() => {
    if (!open) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center p-3 sm:items-center sm:p-6">
      <button
        type="button"
        className="absolute inset-0 bg-black/45"
        aria-label={t("buttons.close")}
        onClick={onClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        className="relative z-10 max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[#e4d9c8] bg-[#fffcf7] p-4 shadow-xl sm:p-5"
      >
        <div className="mb-4 flex items-start justify-between gap-3">
          <h2 id={labelledBy} className="text-lg font-semibold text-[#1c1917]">
            {title}
          </h2>
          <button
            type="button"
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl hover:bg-[#f6f1e8]"
            onClick={onClose}
            aria-label={t("buttons.close")}
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function FormModal({
  open,
  title,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <Modal open={open} title={title} onClose={onClose}>
      {children}
    </Modal>
  );
}
