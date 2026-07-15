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
        ink: "#0F172A",
        muted: "#64748B",
        subtle: "#64748B",
        line: "#E2E8F0",
        wash: "#F6FAFF",
        card: "#FFFFFF",
        accent: "#1677FF",
        "accent-dark": "#0F63D9",
        "accent-soft": "#EAF4FF",
        success: "#22C55E",
        failure: "#EF4444",
      },
      boxShadow: {
        soft: "0 18px 50px rgba(22, 119, 255, 0.08)",
        lift: "0 24px 60px rgba(22, 119, 255, 0.10)",
      },
    },
  },
  plugins: [],
};

export default config;
