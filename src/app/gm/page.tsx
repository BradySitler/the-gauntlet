import type { Metadata } from "next";
import GMConsole from "@/games/finding-glinda/ui/GMConsole";

export const metadata: Metadata = { title: "Game Master · Finding Glinda", robots: { index: false } };

export default function GMPage() {
  return <GMConsole />;
}
