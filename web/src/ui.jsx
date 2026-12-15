import React from "react";
export function Field({ label, children, ...props }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children || <input {...props} />}
    </label>
  );
}
export function Card({ title, children, actions, className = "" }) {
  return (
    <section className={"card " + className}>
      {title && (
        <div className="section-heading">
          <h3>{title}</h3>
          {actions}
        </div>
      )}
      {children}
    </section>
  );
}
export function Badge({ children, tone = "" }) {
  return <span className={"badge " + tone}>{children}</span>;
}
export function Empty({ children = "Nothing here yet." }) {
  return <div className="empty">{children}</div>;
}
export function Modal({ title, children, onClose }) {
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <section
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="modal"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="section-heading">
          <h2>{title}</h2>
          <button className="quiet" onClick={onClose}>
            Close ×
          </button>
        </div>
        {children}
      </section>
    </div>
  );
}
export function Stats({ items }) {
  return (
    <div className="stats">
      {items.map(([label, value, detail]) => (
        <div className="stat" key={label}>
          <span>{label}</span>
          <strong>{value}</strong>
          <small>{detail}</small>
        </div>
      ))}
    </div>
  );
}
export function Download({ data, name, children = "Export JSON" }) {
  return (
    <button
      className="secondary"
      onClick={() => {
        let a = document.createElement("a");
        let url = URL.createObjectURL(
          new Blob([JSON.stringify(data, null, 2)], {
            type: "application/json",
          }),
        );
        a.href = url;
        a.download = name;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      }}
    >
      {children}
    </button>
  );
}
export function FileInput({ onValue }) {
  return (
    <input
      type="file"
      accept="image/jpeg,image/png,image/webp"
      onChange={(e) => {
        let f = e.target.files[0];
        if (!f) return;
        if (f.size > 250000) {
          alert("Choose an image smaller than 250 KB for this prototype.");
          return;
        }
        let r = new FileReader();
        r.onload = () => onValue(r.result);
        r.readAsDataURL(f);
      }}
    />
  );
}
export function Spark({ values, color = "#087f72" }) {
  let min = Math.min(...values),
    max = Math.max(...values),
    range = max - min || 1;
  return (
    <svg
      viewBox="0 0 300 70"
      className="spark"
      aria-label="Recent simulated trend"
    >
      <path
        d={`M 0 65 ${values.map((v, i) => `L ${(i * 300) / Math.max(1, values.length - 1)} ${60 - ((v - min) / range) * 50}`).join(" ")} L 300 70 L 0 70`}
        fill={color}
        opacity=".08"
      />
      <polyline
        points={values
          .map(
            (v, i) =>
              `${(i * 300) / Math.max(1, values.length - 1)},${60 - ((v - min) / range) * 50}`,
          )
          .join(" ")}
        fill="none"
        stroke={color}
        strokeWidth="2.5"
      />
    </svg>
  );
}
