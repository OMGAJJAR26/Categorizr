import { useEffect, useRef, useState } from "react";
import { motion as Motion } from "framer-motion";
import { CheckCircle2, Loader2, Star, X } from "lucide-react";
import { MAX_MESSAGE_LENGTH, RATING_OPTIONS, ratingLabel } from "../../utils/feedbackPrompt";

const THANKS = {
  low: "Thanks for telling us. This helps us see what to fix.",
  high: "We're glad you like it. Your feedback helps us keep making Categorizr better.",
};

// 1 to 3 stars is a "needs work" answer, 4 and 5 a "happy" one. This decides the comment question
// and the thank-you.
const isLow = (stars) => stars > 0 && stars <= 3;
const QUESTION = {
  none: { label: "Anything you'd like to tell us?", placeholder: "Tell us what you think" },
  low: { label: "What's not working for you?", placeholder: "Tell us what went wrong or what's missing" },
  high: { label: "What do you like most?", placeholder: "Tell us what works well for you" },
};
// The character count only appears when the message is getting close to the limit.
const COUNT_FROM = Math.floor(MAX_MESSAGE_LENGTH * 0.8);

// Five stars with the matching word underneath (Bad … Excellent), a comment box that follows the
// rating, and a Submit button. `onSubmit({ rating, message })` resolves when the answer is handled.
const FeedbackModal = ({ isOpen, onClose, onSubmit, preview = false }) => {
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [thanks, setThanks] = useState(false);
  const starsRef = useRef(null);

  // A fresh popup each time it opens.
  useEffect(() => {
    if (isOpen) {
      setRating(0);
      setHover(0);
      setMessage("");
      setSubmitting(false);
      setThanks(false);
    }
  }, [isOpen]);

  // Close with Escape (not while sending).
  useEffect(() => {
    if (!isOpen) return undefined;
    const onKey = (e) => e.key === "Escape" && !submitting && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [isOpen, submitting, onClose]);

  // After the thank-you, close by itself.
  useEffect(() => {
    if (!thanks) return undefined;
    const id = setTimeout(onClose, 3000);
    return () => clearTimeout(id);
  }, [thanks, onClose]);

  // Put the cursor on the stars when it opens.
  useEffect(() => {
    if (isOpen) starsRef.current?.querySelector("button")?.focus();
  }, [isOpen]);

  if (!isOpen) return null;

  const shown = hover || rating;
  const question = QUESTION[!rating ? "none" : isLow(rating) ? "low" : "high"];
  const submit = async () => {
    if (!rating || submitting) return;
    setSubmitting(true);
    try {
      await onSubmit({ rating, message });
    } finally {
      setSubmitting(false);
      setThanks(true);
    }
  };

  const onStarKey = (e) => {
    const step = e.key === "ArrowRight" || e.key === "ArrowUp" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowDown" ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const next = Math.min(5, Math.max(1, (rating || (step > 0 ? 0 : 6)) + step));
    setRating(next);
    starsRef.current?.querySelectorAll("button")[next - 1]?.focus();
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) onClose();
      }}
    >
      <Motion.div
        role="dialog"
        aria-modal="true"
        aria-labelledby="feedback-title"
        initial={{ opacity: 0, scale: 0.96, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.2, ease: "easeOut" }}
        className="relative w-full max-w-md max-h-[92vh] overflow-y-auto rounded-3xl bg-white shadow-2xl"
      >
        {!submitting && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="absolute right-3 top-3 m-0 p-0 w-9 h-9 inline-flex items-center justify-center rounded-full text-slate-500 hover:bg-slate-100 hover:text-slate-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
          >
            <X size={18} />
          </button>
        )}

        {thanks ? (
          <div className="px-6 py-10 text-center" role="status">
            <CheckCircle2 size={56} className="mx-auto text-emerald-600" aria-hidden="true" />
            <h2 id="feedback-title" className="mt-4 text-2xl font-bold text-[#14203f]">Thank you!</h2>
            <p className="mt-2 text-slate-600">{isLow(rating) ? THANKS.low : THANKS.high}</p>
            {preview && <p className="mt-3 text-xs text-slate-500">Preview only: nothing was sent.</p>}
            <button
              type="button"
              onClick={onClose}
              className="mt-6 m-0 px-6 h-11 rounded-xl bg-[#14203f] text-white font-semibold hover:bg-[#1d2d57] focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
            >
              Close
            </button>
          </div>
        ) : (
          <div className="px-6 pt-8 pb-6">
            <h2 id="feedback-title" className="pr-8 text-2xl font-bold leading-tight text-[#14203f]">
              How's Categorizr working?
            </h2>
            <p className="mt-1 text-sm text-slate-600">You've added a few receipts. Tell us how it's going; it takes about 10 seconds.</p>

            <div
              ref={starsRef}
              role="radiogroup"
              aria-label="Your rating, from 1 to 5 stars"
              onMouseLeave={() => setHover(0)}
              className="mt-5 flex items-center justify-center gap-2"
            >
              {RATING_OPTIONS.map((o) => (
                <button
                  key={o.value}
                  type="button"
                  role="radio"
                  aria-checked={rating === o.value}
                  aria-label={`${o.value} ${o.value === 1 ? "star" : "stars"}, ${o.label}`}
                  tabIndex={rating === o.value || (!rating && o.value === 1) ? 0 : -1}
                  onClick={() => setRating(o.value)}
                  onMouseEnter={() => setHover(o.value)}
                  onKeyDown={onStarKey}
                  className="m-0 p-1 rounded-lg transition-transform hover:scale-110 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                >
                  <Star
                    size={40}
                    strokeWidth={1.6}
                    className={o.value <= shown ? "fill-amber-400 text-amber-400" : "fill-transparent text-slate-400"}
                  />
                </button>
              ))}
            </div>
            <p className="mt-1 h-6 text-center text-sm font-semibold text-slate-700" aria-live="polite">
              {ratingLabel(shown)}
            </p>

            <label htmlFor="feedback-message" className="mt-5 block text-sm font-semibold text-slate-800">
              {question.label} <span className="font-normal text-slate-500">(optional)</span>
            </label>
            <textarea
              id="feedback-message"
              value={message}
              onChange={(e) => setMessage(e.target.value.slice(0, MAX_MESSAGE_LENGTH))}
              maxLength={MAX_MESSAGE_LENGTH}
              rows={4}
              placeholder={question.placeholder}
              className="mt-1.5 m-0 w-full resize-none rounded-xl border border-slate-300 bg-white p-3 text-[15px] text-slate-800 placeholder:text-slate-500 focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-200"
            />
            {message.length >= COUNT_FROM && (
              <p className="mt-1 text-right text-xs text-slate-600 tabular-nums" aria-live="polite">
                {message.length} / {MAX_MESSAGE_LENGTH}
              </p>
            )}

            <div className="mt-4 flex items-center gap-3">
              <button
                type="button"
                onClick={onClose}
                disabled={submitting}
                className="m-0 px-4 h-11 whitespace-nowrap rounded-xl border border-slate-300 text-slate-600 font-semibold hover:bg-slate-50 disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
              >
                Maybe later
              </button>
              <button
                type="button"
                onClick={submit}
                disabled={!rating || submitting}
                aria-busy={submitting}
                aria-describedby={!rating ? "feedback-hint" : undefined}
                className="m-0 flex-1 h-11 whitespace-nowrap inline-flex items-center justify-center gap-2 rounded-xl bg-[#14203f] text-white font-semibold hover:bg-[#1d2d57] disabled:opacity-40 disabled:cursor-not-allowed focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
              >
                {submitting && <Loader2 size={18} className="animate-spin" aria-hidden="true" />}
                {submitting ? "Sending…" : "Submit feedback"}
              </button>
            </div>
            {!rating && !submitting && (
              <p className="mt-2 text-center text-sm text-slate-600" id="feedback-hint">Choose a rating to submit.</p>
            )}
            {preview && <p className="mt-3 text-center text-xs text-slate-500">Preview: nothing will be sent.</p>}
          </div>
        )}
      </Motion.div>
    </div>
  );
};

export default FeedbackModal;
