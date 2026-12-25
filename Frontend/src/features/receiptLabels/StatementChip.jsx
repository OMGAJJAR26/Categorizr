// Bank "Statement ✓" chip: this receipt was found on a bank statement.
const StatementChip = () => (
  <span className="inline-flex items-center whitespace-nowrap rounded-md border border-[#2E9E8E] bg-[#84CEC3]/30 px-1.5 py-px text-xs font-medium text-[#0F5F55]">
    <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true" className="mr-1">
      <path
        fill="currentColor"
        d="M6 .8 .8 3.4V5h10.4V3.4zM1.8 5.8h1.6v3.6H1.8zm3.4 0h1.6v3.6H5.2zm3.4 0h1.6v3.6H8.6zM.8 10.2h10.4v1H.8z"
      />
    </svg>
    Statement ✓
  </span>
);

export default StatementChip;
