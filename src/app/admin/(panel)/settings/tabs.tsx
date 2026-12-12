import { Tabs } from "@/components/admin/ui";

export function SettingsTabs({ current }: { current: string }) {
  return (
    <Tabs
      current={current}
      tabs={[
        { key: "store", label: "Tienda", href: "/admin/settings/store" },
        { key: "team", label: "Equipo", href: "/admin/settings/team" },
        { key: "activity", label: "Actividad", href: "/admin/settings/activity" },
        { key: "system", label: "Sistema", href: "/admin/settings/system" },
      ]}
    />
  );
}
