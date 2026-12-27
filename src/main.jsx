import { useState } from "react";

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
    const safeMarket = MARKETS.find((m) => m.code === market?.code) || MARKETS[0];
    const safeUsd = Number.isFinite(usd) ? usd : 0;
    const converted = (safeUsd * safeMarket.rate).toLocaleString(undefined, {
      maximumFractionDigits: safeMarket.code === "LRD" ? 0 : 2,
    });
    return `${safeMarket.symbol}${converted} ${safeMarket.code}`;
  };

  return (
    <main style={{ maxWidth: 960, margin: "0 auto", padding: 24, fontFamily: "system-ui, sans-serif" }}>
      <header style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: 16, marginBottom: 24 }}>
        <div>
          <h1 style={{ margin: 0 }}>Puppy Haven for Adoption</h1>
          <p style={{ margin: "4px 0 0", opacity: 0.75 }}>International multi-currency adoption listings</p>
        </div>
        <label style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <span>Currency:</span>
          <select
            value={market.code}
            onChange={(e) => setMarket(MARKETS.find((m) => m.code === e.target.value) || MARKETS[0])}
            style={{ padding: "8px 12px", borderRadius: 8 }}
          >
            {MARKETS.map((m) => (
              <option key={m.code} value={m.code}>
                {m.code} — {m.label}
              </option>
            ))}
          </select>
        </label>
      </header>

      <section style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 16 }}>
        {PUPPIES.map((puppy) => (
          <article key={puppy.id} style={{ border: "1px solid #333", borderRadius: 12, padding: 16 }}>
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
        <div style={{ marginTop: 24, padding: 16, borderRadius: 12, background: "#18181b", color: "#fff" }}>
          <strong>Inquiry started:</strong> {selectedPuppy.name} ({formatPrice(selectedPuppy.baseUsd)})
        </div>
      )}
    </main>
  );
}
