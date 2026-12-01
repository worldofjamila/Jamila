"use client";
import Link from "next/link";
import { useActionState } from "react";
import { createFirstMj } from "./actions";

export function InstallForm() {
  const [state, action, pending] = useActionState(createFirstMj, {});
  if (state.ok)
    return (
      <p className="ok-msg">
        Le compte est créé. <Link href="/">Ouvrir le grimoire</Link> et connectez-vous.
      </p>
    );
  return (
    <form action={action} style={{ display: "grid", gap: 14 }}>
      <label className="field">
        Identifiant (pour se connecter)
        <input name="username" required placeholder="ex. leo.mj" autoCapitalize="none" />
      </label>
      <label className="field">
        Nom affiché
        <input name="name" required placeholder="ex. Léo" />
      </label>
      <label className="field">
        Mot de passe (8 caractères minimum)
        <input name="password" type="password" required minLength={8} />
      </label>
      {state.error && <p className="err">{state.error}</p>}
      <button className="btn p" disabled={pending} style={{ justifyContent: "center" }}>
        {pending ? "Création…" : "Créer le compte du maître du jeu"}
      </button>
    </form>
  );
}
