import type { Metadata } from "next";
import Report from "@/games/finding-glinda/ui/tabs/Report";

export const metadata: Metadata = { title: "File a report · Finding Glinda" };

export default function ReportPage() {
  return <Report />;
}
