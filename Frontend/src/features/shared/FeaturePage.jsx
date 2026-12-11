import { useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import Header from "../../components/Header";

/** Shared page frame for the new screens: app header, back link and title. */
const FeaturePage = ({ title, backTo = "/settings", backLabel = "Settings", actions, children }) => {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 via-slate-50 to-blue-50/30">
      <Header />
      <main className="max-w-4xl mx-auto px-4 sm:px-6 py-6">
        <button
          type="button"
          onClick={() => navigate(backTo)}
          className="flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-slate-900 transition-colors"
        >
          <ArrowLeft size={16} /> {backLabel}
        </button>
        <div className="flex flex-wrap items-end justify-between gap-3 mt-4 mb-5">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">{title}</h1>
            <div className="w-12 h-0.5 bg-blue-500 rounded-full mt-3" />
          </div>
          {actions}
        </div>
        {children}
      </main>
    </div>
  );
};

export default FeaturePage;
