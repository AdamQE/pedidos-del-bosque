import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        bosque: {
          950: "#042f25",
          900: "#064735",
          800: "#0b5b45",
          700: "#167257",
          100: "#e8f4ed"
        },
        dorado: "#f4c84f",
        crema: "#fff8e7",
        tinta: "#121212"
      },
      fontFamily: {
        sans: ["Nunito Sans", "Montserrat", "Segoe UI", "system-ui", "sans-serif"]
      },
      boxShadow: {
        suave: "0 18px 45px rgba(0, 0, 0, 0.18)"
      }
    }
  },
  plugins: []
};

export default config;
