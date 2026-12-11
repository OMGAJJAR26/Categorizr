import { Check, Plus } from "lucide-react";

const BASE = "inline-flex items-center gap-1 whitespace-nowrap text-xs font-semibold px-2.5 py-1 rounded-full border";

const STATUS = {
  matched: { label: "Matched", icon: Check, className: "bg-[#84CEC3]/30 text-[#0F5F55] border-[#2E9E8E]" },
  review: { label: "Needs Review", className: "bg-[#FFF1D6] text-[#8A5300] border-[#F5B54A]" },
  missing: { label: "Add Receipt", icon: Plus, className: "bg-white text-slate-900 border-slate-400" },
  no_receipt: { label: "No Receipt", className: "bg-transparent text-slate-400 border-transparent" },
  refund: { label: "Refund", className: "bg-white text-blue-600 border-blue-500" },
};

/** Status of one statement line. Becomes a button when `onClick` is given. */
const StatusPill = ({ status, onClick }) => {
  const config = STATUS[status];
  if (!config) return null;
  const Icon = config.icon;
  const content = (
    <>
      {Icon && <Icon size={12} aria-hidden="true" />}
      {config.label}
    </>
  );

  if (!onClick) return <span className={`${BASE} ${config.className}`}>{content}</span>;
  return (
    <button
      type="button"
      onClick={onClick}
      className={`${BASE} ${config.className} cursor-pointer hover:shadow focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500`}
    >
      {content}
    </button>
  );
};

export default StatusPill;
