/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        // Graphite black canvas -> deep charcoal surfaces -> electric red accent.
        graphite: { 950: "#08090B", 900: "#0C0D10", 850: "#111318", 800: "#15171D" },
        charcoal: { 700: "#1B1E25", 600: "#232732", 500: "#2C313D", 400: "#3A404E" },
        ash: { 400: "#8A90A0", 300: "#A7ADBB", 200: "#C8CDD8" },
        ember: { 600: "#B3121C", 500: "#E0192A", 400: "#FF3142", 300: "#FF6B77" },
        signal: { ok: "#3DD68C", warn: "#F2B33D", bad: "#FF3142", idle: "#6B7280" },
      },
      fontFamily: {
        sans: ["Inter var", "Inter", "Segoe UI", "system-ui", "sans-serif"],
        mono: ["JetBrains Mono", "Cascadia Code", "Consolas", "monospace"],
      },
      fontSize: {
        "2xs": ["0.6875rem", { lineHeight: "1rem", letterSpacing: "0.04em" }],
      },
      borderRadius: { xl2: "0.875rem" },
      boxShadow: {
        panel: "0 1px 0 0 rgba(255,255,255,0.03) inset, 0 8px 24px -12px rgba(0,0,0,0.9)",
        ember: "0 0 0 1px rgba(224,25,42,0.35), 0 8px 28px -10px rgba(224,25,42,0.45)",
      },
      keyframes: {
        "fade-up": { from: { opacity: "0", transform: "translateY(6px)" }, to: { opacity: "1", transform: "none" } },
        pulse_ring: { "0%,100%": { opacity: "1" }, "50%": { opacity: "0.45" } },
      },
      animation: { "fade-up": "fade-up 220ms cubic-bezier(0.22,1,0.36,1)" },
    },
  },
  plugins: [],
};
