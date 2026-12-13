// Switch for the Statements Hub and Email Import (Gmail) screens, which use mock data only.
//
// ON  in `npm run dev`, and in any build made with VITE_ENABLE_NEW_FEATURES=true (staging).
// OFF in every other build, so production hides the Settings entries and the routes.
export const NEW_FEATURES_ENABLED =
  import.meta.env.DEV || import.meta.env.VITE_ENABLE_NEW_FEATURES === "true";
