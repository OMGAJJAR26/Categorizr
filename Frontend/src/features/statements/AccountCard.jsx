import { Link } from "react-router-dom";
import { Check, ChevronRight } from "lucide-react";
import { formatStatementDate } from "./format";

const ReconcileStatus = ({ hasStatement, unreconciled }) => {
  if (!hasStatement) return <span className="text-sm text-slate-400">—</span>;
  if (unreconciled > 0) {
    return (
      <span className="whitespace-nowrap text-xs font-semibold px-2.5 py-1 rounded-full bg-[#FC9B28] text-white">
        {unreconciled} Unreconciled
      </span>
    );
  }
  return (
    <span className="whitespace-nowrap inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full bg-[#84CEC3]/30 text-[#0F5F55] border border-[#2E9E8E]">
      <Check size={12} aria-hidden="true" /> Reconciled
    </span>
  );
};

const AccountCard = ({ account, unreconciled }) => (
  <Link
    to={`/statements/${account.id}`}
    className="flex items-center gap-3 bg-white border border-slate-200 rounded-xl shadow-sm p-4 hover:shadow-md hover:border-blue-300 transition focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
  >
    <span
      className="w-14 h-9 flex-shrink-0 rounded-md flex items-center justify-center text-[11px] font-bold text-white"
      style={{ backgroundColor: account.color }}
      aria-hidden="true"
    >
      {account.brand}
    </span>
    <span className="flex-1 min-w-0">
      <span className="block font-semibold text-slate-900 break-words">{account.name}</span>
      <span className="block text-xs text-slate-500">
        {account.lastStatement
          ? `Last statement ${formatStatementDate(account.lastStatement)}`
          : "No statements yet"}
      </span>
    </span>
    <ReconcileStatus hasStatement={Boolean(account.lastStatement)} unreconciled={unreconciled} />
    <ChevronRight size={16} className="text-slate-400 flex-shrink-0" aria-hidden="true" />
  </Link>
);

export default AccountCard;
