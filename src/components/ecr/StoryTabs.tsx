import Link from "next/link";

/** Onglets d'une histoire : script, notes illustrées, galerie d'images. */
export function StoryTabs({ storyId, firstPage, on }: { storyId: string; firstPage?: string; on: "script" | "notes" | "galerie" }) {
  const tabs = [
    ["script", "Script", `/ecriture/${storyId}`],
    ["notes", "Notes illustrées", `/ecriture/${storyId}/pages/${firstPage ?? "nouvelle"}`],
    ["galerie", "Galerie", `/ecriture/${storyId}/galerie`],
  ] as const;
  return (
    <div className="tabs">
      {tabs.map(([k, label, href]) =>
        k === on ? (
          <a key={k} className="on">
            {label}
          </a>
        ) : (
          <Link key={k} href={href}>
            {label}
          </Link>
        ),
      )}
    </div>
  );
}
