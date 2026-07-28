import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        bg: "#0B1020",
        bg2: "#0A0E1B",
        surface: "#111827",
        surface2: "#0F1524",
        border: "#1E293B",
        text: "#F8FAFC",
        muted: "#94A3B8",
        blue: "#2563EB",
        indigo: "#4F46E5",
        violet: "#7C3AED",
      },
      fontFamily: {
        sans: ["Poppins", "sans-serif"],
        mono: ["SF Mono", "Fira Code", "Cascadia Code", "monospace"],
      },
      borderRadius: {
        "2xl": "16px",
        "3xl": "20px",
      },
    },
  },
  plugins: [],
};

export default config;
