const clientToken = import.meta.env['VITE_PAYMENTS_CLIENT_TOKEN'] as string | undefined;

export function PaymentTestModeBanner() {
  if (!clientToken) {
    return (
      <div className="w-full border-b border-destructive/40 bg-surface-2 px-4 py-2 text-center text-sm text-destructive">
        Payments aren't live yet. Finish payments setup before taking real cards.
      </div>
    );
  }
  if (clientToken.startsWith("pk_test_")) {
    return (
      <div className="w-full border-b border-primary/40 bg-surface-2 px-4 py-2 text-center text-sm text-primary">
        Payments in the preview are in test mode.
      </div>
    );
  }
  return null;
}
