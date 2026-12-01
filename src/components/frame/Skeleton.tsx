/** Aperçu affiché instantanément pendant le chargement d'une page. */
export function PageSkeleton() {
  return (
    <div className="skel" aria-busy="true" aria-label="Chargement de la page">
      <i className="sk-crumb" />
      <i className="sk-title" />
      <i className="sk-sub" />
      <div className="sk-body">
        <i />
        <i />
        <i className="short" />
        <i />
        <i className="mid" />
      </div>
      <span className="sk-quill" aria-hidden="true">
        ✒
      </span>
    </div>
  );
}
