// "Matched" shown to the right of the cloud icon on a receipt whose bank / card statement line has
// been matched to it.
const MatchedLabel = ({ receipt }) =>
  receipt?.statementMatched ? (
    <span
      className="ml-1 inline-flex items-center rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-bold text-emerald-700 border border-emerald-300 flex-shrink-0"
      title="Matched to a bank or card statement"
    >
      Matched
    </span>
  ) : null;

export default MatchedLabel;
