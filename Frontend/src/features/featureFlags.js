// Switch for the Email Import (Gmail) screen and the Auto-Imported receipt label.
//
// ON  in `npm run dev`, and in any build made with VITE_ENABLE_NEW_FEATURES=true (staging).
// OFF in every other build, so production hides the Settings entry, the route and the label.
export const NEW_FEATURES_ENABLED =
  import.meta.env.DEV || import.meta.env.VITE_ENABLE_NEW_FEATURES === "true";
