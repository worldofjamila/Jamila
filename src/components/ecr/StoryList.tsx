"use client";
import Link from "next/link";
import { useState } from "react";
import { Art } from "@/components/Art";
import { Icon } from "@/components/icons";
import { StoryForm } from "@/components/ecr/StoryForm";
import { mediaUrl } from "@/lib/media";
import type { Story } from "@/lib/types";

export function StoryList({ stories, players }: { stories: (Story & { sessions: string })[]; players: Record<string, string[]> }) {
  const [creating, setCreating] = useState(false);
  return (
    <>
      <div className="ph">
        <div>
          <h2>Histoires</h2>
          <p>Visible et modifiable uniquement par le maître du jeu.</p>
        </div>
        <button className="btn p" onClick={() => setCreating(true)}>
          <Icon id="i-plus" />
          Nouvelle histoire
        </button>
      </div>
      <div className="stories">
        {stories.map((s) => (
          <Link key={s.id} href={`/ecriture/${s.id}`} className="card story">
            {s.cover ? (
              <div className="art">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={mediaUrl(s.cover)} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
              </div>
            ) : (
              <Art seed={s.id} />
            )}
            <div className="pad">
              <span className={"badge" + (s.status.startsWith("En cours") ? " b" : "")} style={{ justifySelf: "start" }}>
                {s.status}
                {s.sessions}
              </span>
              <h3 style={{ fontSize: 18 }}>{s.title}</h3>
              <p>{s.summary}</p>
              <div className="ppl">
                {(players[s.id] ?? []).map((x, i) => (
                  <div key={i} className="av">
                    {x}
                  </div>
                ))}
              </div>
            </div>
          </Link>
        ))}
        <div className="card newc" onClick={() => setCreating(true)} role="button" tabIndex={0}>
          <div style={{ display: "grid", justifyItems: "center", gap: 8 }}>
            <Icon id="i-plus" style={{ width: 28, height: 28 }} />
            Nouvelle histoire
          </div>
        </div>
      </div>
      {creating && <StoryForm onClose={() => setCreating(false)} />}
    </>
  );
}
