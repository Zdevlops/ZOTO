/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: {
          950: "#07070b",
          900: "#0b0b12",
          850: "#101019",
          800: "#15151f",
          700: "#1e1e2b",
          600: "#2a2a3a",
        },
        neon: {
          lime: "#b6ff3c",
          cyan: "#3ce0ff",
          violet: "#a06bff",
          amber: "#ffb43c",
          rose: "#ff5c8a",
        },
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "-apple-system", "sans-serif"],
        mono: ["JetBrains Mono", "ui-monospace", "monospace"],
      },
      boxShadow: {
        glow: "0 0 0 1px rgba(182,255,60,.18), 0 12px 40px -12px rgba(182,255,60,.25)",
      },
      animation: {
        "fade-in": "fadeIn .25s ease-out",
        "slide-up": "slideUp .3s ease-out",
        pulseSoft: "pulseSoft 1.6s ease-in-out infinite",
      },
      keyframes: {
        fadeIn: { from: { opacity: "0" }, to: { opacity: "1" } },
        slideUp: {
          from: { opacity: "0", transform: "translateY(8px)" },
          to: { opacity: "1", transform: "translateY(0)" },
        },
        pulseSoft: {
          "0%,100%": { opacity: ".35" },
          "50%": { opacity: "1" },
        },
      },
    },
  },
  plugins: [],
};
