import { defineConfig, loadEnv } from "vite";
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "VITE_FOLIO_");
  const ref = env.VITE_FOLIO_PROJECT,
    key = env.VITE_FOLIO_PUBLISHABLE_KEY;
  if (
    (ref || key) &&
    (!/^[a-z0-9]{20}$/.test(ref || "") ||
      !/^sb_publishable_[A-Za-z0-9_-]+$/.test(key || ""))
  )
    throw Error(
      "Supply a Supabase project reference and publishable client key together.",
    );
  return { build: { target: ["safari14", "chrome89"] } };
});
