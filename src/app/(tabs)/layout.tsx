import { GameProvider } from "@/games/finding-glinda/ui/GameProvider";
import AppShell from "@/games/finding-glinda/ui/AppShell";
import { SessionGate } from "@/games/finding-glinda/ui/Session";

export default function TabsLayout({ children }: LayoutProps<"/">) {
  return (
    <SessionGate>
      <GameProvider>
        <AppShell>{children}</AppShell>
      </GameProvider>
    </SessionGate>
  );
}
