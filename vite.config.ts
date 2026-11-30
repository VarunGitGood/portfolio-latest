import { defineConfig } from "vite";
import tailwindcss from "@tailwindcss/vite";
import { prerender } from "./prerender";
import { blog } from "./blog";

export default defineConfig({
  plugins: [tailwindcss(), prerender(), blog()],
});
