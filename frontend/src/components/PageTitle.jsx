import InfoDialog from "./InfoDialog.jsx";
export default function PageTitle({ title, purpose, children }) {
  return (
    <header className="poc-title">
      <div>
        <p className="poc-kicker">GTA ONLINE / YOUR WORKSPACE</p>
        <div className="poc-title-line">
          <h1>{title}</h1>
          <InfoDialog title={title} label={"What is " + title + " for?"}>
            <p>{purpose}</p>
          </InfoDialog>
        </div>
      </div>
      {children}
    </header>
  );
}
