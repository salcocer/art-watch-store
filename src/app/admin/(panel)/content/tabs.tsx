import { Tabs } from "@/components/admin/ui";

export function ContentTabs({ current }: { current: string }) {
  return (
    <Tabs
      current={current}
      tabs={[
        { key: "posts", label: "Blog", href: "/admin/content" },
        { key: "pages", label: "Páginas legales", href: "/admin/content/pages" },
        { key: "texts", label: "Textos de la web", href: "/admin/content/texts" },
      ]}
    />
  );
}
