import { TabBar } from "@/components/TabBar";

export default function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <div style={{ minHeight: "100dvh", display: "flex", flexDirection: "column" }}>
      <main
        style={{
          flex: 1,
          minHeight: 0,
          paddingBottom: "calc(84px + env(safe-area-inset-bottom))",
          paddingTop: "env(safe-area-inset-top)",
        }}
      >
        {children}
      </main>
      <TabBar />
    </div>
  );
}
