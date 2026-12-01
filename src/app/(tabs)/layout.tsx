import { GameProvider } from "@/games/finding-glinda/ui/GameProvider";
import AppShell from "@/games/finding-glinda/ui/AppShell";

export default function TabsLayout({ children }: LayoutProps<"/">) {
  return (
    <GameProvider>
      <AppShell>{children}</AppShell>
    </GameProvider>
  );
}
