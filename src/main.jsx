import { useState } from "react";
import { createRoot } from "react-dom/client";

const MARKETS = [
  { code: "USD", symbol: "$", rate: 1, label: "United States" },
  { code: "CAD", symbol: "CA$", rate: 1.38, label: "Canada" },
  { code: "AUD", symbol: "A$", rate: 1.53, label: "Australia" },
  { code: "NZD", symbol: "NZ$", rate: 1.68, label: "New Zealand" },
  { code: "SGD", symbol: "S$", rate: 1.34, label: "Singapore" },
  { code: "LRD", symbol: "L$", rate: 192, label: "Liberia" },
  { code: "BSD", symbol: "B$", rate: 1, label: "Bahamas" },
  { code: "JMD", symbol: "J$", rate: 156, label: "Jamaica" },
];

const PUPPIES = [
  { id: 1, name: "Milo", breed: "Golden Retriever", age: "10 weeks", baseUsd: 850 },
  { id: 2, name: "Luna", breed: "French Bulldog", age: "12 weeks", baseUsd: 1100 },
  { id: 3, name: "Coco", breed: "Labrador Mix", age: "9 weeks", baseUsd: 650 },
];

export default function App() {
  const [market, setMarket] = useState(MARKETS[0]);
  const [selectedPuppy, setSelectedPuppy] = useState(null);

  const formatPrice = (usd) => {
    const safeMarket = MARKETS.find((m) => m.code === market.code) || MARKETS[0];
    const safeUsd = Number.isFinite(usd) ? usd : 0;
    const converted = safeUsd * safeMarket.rate;

    return `${safeMarket.symbol}${converted.toLocaleString("en-US", {
      minimumFractionDigits: safeMarket.code === "USD" ? 0 : 2,
      maximumFractionDigits: safeMarket.code === "USD" ? 0 : 2,
    })}`;
  };

  return (
    <main style={{ maxWidth: 960, margin: "0 auto", padding: 24, fontFamily: "system-ui, sans-serif" }}>
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 16, marginBottom: 24 }}>
        <h1 style={{ margin: 0 }}>Puppy Haven for Adoption</h1>
        <label>
          Market:{" "}
          <select
            value={market.code}
            onChange={(e) => {
              const next = MARKETS.find((m) => m.code === e.target.value);
              if (next) setMarket(next);
            }}
          >
            {MARKETS.map((m) => (
              <option key={m.code} value={m.code}>
                {m.label} ({m.code})
              </option>
            ))}
          </select>
        </label>
      </header>

      <section style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 16 }}>
        {PUPPIES.map((puppy) => (
          <article key={puppy.id} style={{ border: "1px solid #ddd", borderRadius: 12, padding: 16 }}>
            <h2 style={{ margin: "0 0 6px" }}>{puppy.name}</h2>
            <p style={{ margin: "0 0 4px", opacity: 0.8 }}>{puppy.breed} · {puppy.age}</p>
            <p style={{ margin: "12px 0", fontSize: 18, fontWeight: 700 }}>{formatPrice(puppy.baseUsd)}</p>
            <button
              type="button"
              onClick={() => setSelectedPuppy(puppy)}
              style={{ padding: "10px 14px", borderRadius: 8, cursor: "pointer" }}
            >
              Start Adoption
            </button>
          </article>
        ))}
      </section>

      {selectedPuppy && (
        <div style={{ marginTop: 24, padding: 16, borderRadius: 12, background: "#f5f5f5" }}>
          <strong>Inquiry started:</strong> {selectedPuppy.name} ({formatPrice(selectedPuppy.baseUsd)})
        </div>
      )}
    </main>
  );
}

createRoot(document.getElementById("root")).render(<App />);
