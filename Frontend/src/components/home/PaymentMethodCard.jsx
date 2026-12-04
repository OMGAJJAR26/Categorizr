import { parsePaymentDisplay } from "../../utils/paymentMethodUtils";
import { usePaymentDisplay } from "../../hooks/usePaymentDisplay";
import { paymentMethodDimension } from "./summaryDimensions";
import SummaryCardV2 from "./SummaryCardV2";

// The band colour of each method, in turn: teal, navy, violet, then round again.
const PAYMENT_BANDS = [
  { bg: "#1f5f5b", fg: "#ffffff" },
  { bg: "#1b2f6b", fg: "#ffffff" },
  { bg: "#5b3f9e", fg: "#ffffff" },
];

// A little bank card: dark tile with a gold chip.
const CardGlyph = () => (
  <span aria-hidden="true" className="shrink-0 w-14 h-10 rounded-lg bg-[#0f1d36] ring-1 ring-white/30 p-1.5 flex flex-col justify-between">
    <span className="block w-4 h-3 rounded-[3px] bg-[#e8c877]" />
    <span className="block w-8 h-[3px] rounded-full bg-white/40" />
  </span>
);

// One payment method at a time: coloured band, the card network's logo at the top right.
const PaymentMethodCard = ({ receipts, methods, formatCurrency }) => {
  const { getPaymentLogo } = usePaymentDisplay();

  return (
    <SummaryCardV2
      cardId="payment"
      label="Payment Method"
      receipts={receipts}
      entities={methods}
      dimension={paymentMethodDimension}
      formatCurrency={formatCurrency}
      controls="rail"
      theme={(card) => ({ band: PAYMENT_BANDS[card.index % PAYMENT_BANDS.length], accent: PAYMENT_BANDS[card.index % PAYMENT_BANDS.length].bg })}
      renderIdentity={() => <CardGlyph />}
      renderTitle={(method) => {
        const { issuer, last4 } = parsePaymentDisplay(method.name);
        return (
          <>
            {issuer || method.name}
            {last4 && <span className="ml-2 text-base font-medium opacity-75">•••• {last4}</span>}
          </>
        );
      }}
      renderBadge={(method) => {
        const logo = getPaymentLogo(method.name);
        if (!logo) return null;
        return (
          <span className="inline-flex items-center justify-center h-9 min-w-[56px] px-2 rounded-lg bg-white shadow-sm">
            <img src={logo} alt="" className="max-h-6 max-w-[52px] object-contain" />
          </span>
        );
      }}
    />
  );
};

export default PaymentMethodCard;
