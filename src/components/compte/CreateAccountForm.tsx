"use client";
import { useActionState, useState } from "react";
import { createAccount } from "@/app/(site)/compte/actions";
import { Icon } from "@/components/icons";
import type { Role } from "@/lib/types";

const WORDS = ["Brume", "Cendre", "Étoile", "Vharn", "Ostrel", "Givre", "Sel", "Lune", "Sable", "Ronce"];
export function genPassword() {
  const w = () => WORDS[(Math.random() * WORDS.length) | 0].normalize("NFD").replace(/[̀-ͯ]/g, "");
  return `${w()}-${w()}-${10 + ((Math.random() * 89) | 0)}`;
}

const ROLES: { v: Role; t: string; d: string }[] = [
  { v: "invite", t: "Invité", d: "Lit l'encyclopédie et les fiches." },
  { v: "joueur", t: "Joueur", d: "Gère son personnage et ses notes." },
  { v: "mj", t: "Maître du jeu", d: "Accès complet, écriture comprise." },
];

export function CreateAccountForm({ chars }: { chars: { id: string; name: string }[] }) {
  const [state, action, pending] = useActionState(createAccount, {});
  const [role, setRole] = useState<Role>("joueur");
  const [pw, setPw] = useState("");
  const [seen, setSeen] = useState(state);
  if (state !== seen) {
    setSeen(state);
    if (state.ok) {
      setPw("");
      setRole("joueur");
    }
  }

  return (
    <form className="card form" style={{ maxWidth: 720 }} action={action}>
      <div className="g2">
        <label>
          Identifiant
          <input name="username" required placeholder="ex. clara.m" autoCapitalize="none" autoComplete="off" pattern="[a-zA-Z0-9][a-zA-Z0-9._\-]{1,31}" />
        </label>
        <label>
          Nom affiché
          <input name="name" required placeholder="ex. Clara" />
        </label>
      </div>
      <label>
        Mot de passe provisoire
        <span className="inl">
          <input name="password" required minLength={8} value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="off" />
          <button className="btn" type="button" onClick={() => setPw(genPassword())}>
            Générer
          </button>
        </span>
      </label>
      <div style={{ display: "grid", gap: 6 }}>
        <span style={{ fontWeight: 500, fontSize: 14 }}>Profil</span>
        <input type="hidden" name="role" value={role} />
        <div className="radios" role="radiogroup">
          {ROLES.map((r) => (
            <div
              key={r.v}
              className={"radio" + (role === r.v ? " on" : "")}
              role="radio"
              aria-checked={role === r.v}
              tabIndex={0}
              onClick={() => setRole(r.v)}
              onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), setRole(r.v))}
            >
              <b>{r.t}</b>
              <small>{r.d}</small>
            </div>
          ))}
        </div>
      </div>
      {role === "joueur" && (
        <label>
          Personnage affilié (facultatif)
          <select className="in" name="character" defaultValue="">
            <option value="">Aucun pour l&apos;instant</option>
            {chars.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
      )}
      <div className="hint">
        <Icon id="i-lock" />
        <span>Le joueur pourra changer son mot de passe depuis Compte, puis Mot de passe.</span>
      </div>
      {state.error && <p className="err">{state.error}</p>}
      {state.ok && (
        <div className="ok-msg" role="status">
          <Icon id="i-check" /> {state.ok}
        </div>
      )}
      <div className="acts">
        <button className="btn p" disabled={pending}>
          <Icon id="i-plus" />
          {pending ? "Création…" : "Créer le compte"}
        </button>
      </div>
    </form>
  );
}
