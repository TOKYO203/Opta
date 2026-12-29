export function DemoNotice({ className = "" }: { className?: string }) {
  return (
    <div className={`mkt-demo-notice ${className}`.trim()} role="note">
      <strong>Mode démonstration</strong>
      <span>
        Les produits marqués « Démo » sont fictifs. Le paiement et les commandes
        réelles sont désactivés.
      </span>
    </div>
  );
}
