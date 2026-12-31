import { RETURNS_POLICY, TRADER } from '@/lib/pricing';

// UK distance selling: the trader's legal name, a geographic address and the
// returns position must be visible before a customer pays. Kept in one place so
// the footer and every checkout show the same words.
const TraderDetails = ({ compact = false }: { compact?: boolean }) => (
  <div className={compact ? 'text-xs text-muted-foreground space-y-1' : 'text-sm text-muted-foreground space-y-1'}>
    <p>
      {TRADER.tradingName} is a trading name of {TRADER.legalName}, {TRADER.addressLines.join(', ')}.
    </p>
    <p>
      Returns: {RETURNS_POLICY}
    </p>
    <p>
      Contact: <a href={`mailto:${TRADER.email}`} className="underline">{TRADER.email}</a>
    </p>
  </div>
);

export default TraderDetails;
