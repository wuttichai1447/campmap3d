import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: ["class"],
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    container: {
      center: true,
      padding: { DEFAULT: "1.25rem", lg: "2rem" },
      screens: { "2xl": "1360px" },
    },
    extend: {
      fontFamily: {
        display: [
          "Fraunces",
          "Noto Serif Thai",
          "Georgia",
          "serif",
        ],
        sans: ["Anuphan", "ui-sans-serif", "system-ui", "sans-serif"],
        mono: ["ui-monospace", "SFMono-Regular", "Menlo", "monospace"],
      },
      colors: {
        paper: {
          DEFAULT: "#F7F2E6",
          50: "#FCFAF3",
          100: "#F7F2E6",
          200: "#EFE7D4",
          300: "#E3D8BF",
        },
        forest: {
          50: "#EDF3EE",
          100: "#D6E4D8",
          200: "#A9C4AE",
          300: "#7BA184",
          400: "#4F7C5B",
          500: "#356045",
          600: "#264A34",
          700: "#1B3727",
          800: "#12271C",
          900: "#0C1B13",
          950: "#06100B",
        },
        moss: {
          300: "#B7CE8E",
          400: "#9BBB6B",
          500: "#7EA34C",
          600: "#628239",
        },
        clay: {
          300: "#DFB196",
          400: "#C98A63",
          500: "#B26B43",
          600: "#8E5231",
        },
        ember: {
          400: "#F0954B",
          500: "#E0762A",
          600: "#C15C18",
        },
        stone: {
          300: "#CFC7B6",
          400: "#AFA593",
          500: "#8C8271",
          600: "#6B6354",
        },
        status: {
          available: "#7EA34C",
          selected: "#E7B324",
          booked: "#C0503A",
          maintenance: "#8C8271",
        },
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        primary: {
          DEFAULT: "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))",
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))",
        },
        destructive: {
          DEFAULT: "hsl(var(--destructive))",
          foreground: "hsl(var(--destructive-foreground))",
        },
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
        },
        accent: {
          DEFAULT: "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))",
        },
        popover: {
          DEFAULT: "hsl(var(--popover))",
          foreground: "hsl(var(--popover-foreground))",
        },
        card: {
          DEFAULT: "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))",
        },
      },
      borderRadius: {
        lg: "var(--radius)",
        md: "calc(var(--radius) - 4px)",
        sm: "calc(var(--radius) - 8px)",
        "4xl": "2rem",
        "5xl": "2.75rem",
      },
      boxShadow: {
        soft: "0 1px 2px rgba(12,27,19,.04), 0 8px 24px -12px rgba(12,27,19,.18)",
        lift: "0 2px 4px rgba(12,27,19,.05), 0 24px 48px -24px rgba(12,27,19,.32)",
        ridge: "0 30px 70px -40px rgba(12,27,19,.6)",
        inset: "inset 0 1px 0 rgba(255,255,255,.5)",
      },
      keyframes: {
        "accordion-down": {
          from: { height: "0" },
          to: { height: "var(--radix-accordion-content-height)" },
        },
        "accordion-up": {
          from: { height: "var(--radix-accordion-content-height)" },
          to: { height: "0" },
        },
        "fade-up": {
          from: { opacity: "0", transform: "translateY(14px)" },
          to: { opacity: "1", transform: "translateY(0)" },
        },
        "sheen": {
          "0%": { transform: "translateX(-120%)" },
          "100%": { transform: "translateX(220%)" },
        },
        "pulse-ring": {
          "0%": { transform: "scale(.86)", opacity: "0.9" },
          "100%": { transform: "scale(1.5)", opacity: "0" },
        },
        "drift": {
          "0%,100%": { transform: "translate3d(0,0,0)" },
          "50%": { transform: "translate3d(0,-10px,0)" },
        },
      },
      animation: {
        "accordion-down": "accordion-down .2s ease-out",
        "accordion-up": "accordion-up .2s ease-out",
        "fade-up": "fade-up .7s cubic-bezier(.16,1,.3,1) both",
        sheen: "sheen 2.4s ease-in-out infinite",
        "pulse-ring": "pulse-ring 1.8s cubic-bezier(.2,.6,.3,1) infinite",
        drift: "drift 7s ease-in-out infinite",
      },
    },
  },
  plugins: [require("tailwindcss-animate")],
};
export default config;
