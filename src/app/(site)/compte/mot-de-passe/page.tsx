import { PasswordForm } from "@/components/compte/PasswordForm";
import { requireMe } from "@/lib/auth";

export const metadata = { title: "Mot de passe" };

export default async function MotDePasse() {
  const me = await requireMe();
  return (
    <>
      <div className="crumb">
        Compte / <b>Mot de passe</b>
      </div>
      <div className="ph">
        <div>
          <h2>Modifier le mot de passe</h2>
          <p>
            Connecté avec l&apos;identifiant <b>{me.username}</b>.
          </p>
        </div>
      </div>
      <PasswordForm username={me.username} />
    </>
  );
}
