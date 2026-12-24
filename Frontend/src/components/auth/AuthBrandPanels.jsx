// The fixed left-hand panels of the Sign In and Sign Up pages. Their content is the same
// for every visitor (sample cards, no real data), exactly as in the design.

export const SignInBrand = () => (
  <>
    <div className="a2-eyebrow">Welcome back</div>
    <h1>
      See <em>where your money goes.</em>
    </h1>
    <p className="a2-sub">
      Visual reports by category, merchant and card, always up to date.
    </p>
    <div
      style={{
        width: "100%",
        maxWidth: "380px",
        background: "#FFFFFF",
        borderRadius: "24px",
        boxShadow: "0 26px 56px rgba(15,23,42,0.18)",
        border: "1px solid #D7E3F8",
        padding: "22px 24px 18px",
        display: "flex",
        flexDirection: "column",
        gap: "12px",
        zIndex: "2",
      }}
    >
      <span
        style={{
          fontSize: "12px",
          fontWeight: "700",
          letterSpacing: "0.12em",
          color: "#64748B",
        }}
      >
        EXPENSE CATEGORY
      </span>
      <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
        <span
          style={{
            width: "52px",
            height: "52px",
            borderRadius: "14px",
            background: "#EAF1FF",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <svg
            aria-hidden="true"
            width="26"
            height="26"
            viewBox="0 0 24 24"
            fill="none"
            stroke="#1D5FD6"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            style={{ display: "block", flex: "none" }}
          >
            <path d="M5 8h14l-1 11H6z"></path>
            <path d="M9 8V6.5a3 3 0 0 1 6 0V8"></path>
          </svg>
        </span>
        <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
          <span
            style={{
              fontFamily: "'Bricolage Grotesque', sans-serif",
              fontWeight: "700",
              fontSize: "22px",
              letterSpacing: "-0.02em",
              color: "#0F172A",
            }}
          >
            General Retail
          </span>
          <span style={{ fontSize: "13px", color: "#64748B" }}>
            Yearly · Jan – Dec
          </span>
        </div>
      </div>
      <span style={{ fontSize: "14px", color: "#475569" }}>
        2026 (16 receipts)
      </span>
      <span
        style={{
          fontFamily: "'Bricolage Grotesque', sans-serif",
          fontWeight: "800",
          fontSize: "40px",
          letterSpacing: "-0.03em",
          color: "#0F172A",
          lineHeight: "1.05",
        }}
      >
        $1,484.55
      </span>
      <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
        <span
          style={{
            display: "inline-block",
            borderRadius: "999px",
            fontWeight: "600",
            background: "#E3EDFF",
            color: "#1D5FD6",
            whiteSpace: "nowrap",
            fontSize: "13px",
            padding: "6px 12px",
          }}
        >
          ↑ +21.1% YoY
        </span>
        <span style={{ fontSize: "14px", fontWeight: "600", color: "#1D5FD6" }}>
          +$258.66
        </span>
      </div>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "1fr 1fr",
          alignItems: "end",
          height: "96px",
          borderBottom: "1px solid #E1E8F3",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "center",
            alignItems: "flex-end",
            gap: "6px",
          }}
        >
          <div
            style={{
              width: "34px",
              height: "52px",
              boxSizing: "border-box",
              border: "1.5px dashed #B9CBEA",
              borderBottom: "none",
              borderRadius: "6px 6px 0 0",
            }}
          ></div>
          <div
            style={{
              width: "34px",
              height: "69px",
              background: "#B8C6E0",
              borderRadius: "6px 6px 0 0",
            }}
          ></div>
        </div>
        <div
          style={{
            display: "flex",
            justifyContent: "center",
            alignItems: "flex-end",
            gap: "6px",
          }}
        >
          <div
            style={{
              width: "34px",
              height: "69px",
              boxSizing: "border-box",
              border: "1.5px dashed #B9CBEA",
              borderBottom: "none",
              borderRadius: "6px 6px 0 0",
            }}
          ></div>
          <div
            style={{
              width: "34px",
              height: "86px",
              background: "#2979FF",
              borderRadius: "6px 6px 0 0",
            }}
          ></div>
        </div>
      </div>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "1fr 1fr",
          textAlign: "center",
          fontSize: "12px",
          color: "#64748B",
          paddingTop: "6px",
        }}
      >
        <span>2025</span>
        <span style={{ fontWeight: "600", color: "#0F172A" }}>2026</span>
      </div>
      <div style={{ height: "10px" }}></div>
    </div>
  </>
);

export const SignUpBrand = () => (
  <>
    <div className="a2-eyebrow">Get started</div>
    <h1>
      Organize receipts with <em>AI-based sorting.</em>
    </h1>
    <p className="a2-sub">
      Snap, upload or forward a receipt and Categorizr fills in the details.
    </p>
    <div
      style={{
        width: "100%",
        maxWidth: "400px",
        background: "#FFFFFF",
        border: "1px solid #D7E3F8",
        borderRadius: "24px",
        boxShadow: "0 20px 44px rgba(29,95,214,0.12)",
        overflow: "hidden",
        display: "flex",
        flexDirection: "column",
      }}
    >
      <div
        style={{
          marginTop: "auto",
          padding: "34px 26px 0",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <span style={{ fontSize: "13px", fontWeight: "700", color: "#1D5FD6" }}>
          ✓ Receipt captured
        </span>
        <span
          style={{
            display: "inline-block",
            padding: "5px 12px",
            borderRadius: "999px",
            fontSize: "12px",
            fontWeight: "600",
            background: "#F1F5F9",
            color: "#475569",
            whiteSpace: "nowrap",
          }}
        >
          via Camera scan
        </span>
      </div>
      <div
        style={{
          padding: "14px 26px 6px",
          display: "flex",
          alignItems: "center",
          gap: "14px",
        }}
      >
        <span
          aria-hidden="true"
          style={{
            width: "46px",
            height: "46px",
            borderRadius: "12px",
            background: "#F96302",
            color: "#FFFFFF",
            fontWeight: "800",
            fontSize: "21px",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            flex: "none",
          }}
        >
          H
        </span>
        <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
          <span
            style={{
              fontFamily: "'Bricolage Grotesque', sans-serif",
              fontWeight: "700",
              fontSize: "21px",
              letterSpacing: "-0.02em",
              color: "#0F172A",
            }}
          >
            Home Depot
          </span>
          <span style={{ fontSize: "13px", color: "#64748B" }}>
            Jan 15, 2027
          </span>
        </div>
        <span style={{ marginLeft: "auto" }}>
          <span
            style={{
              display: "inline-block",
              padding: "5px 12px",
              borderRadius: "999px",
              fontSize: "12px",
              fontWeight: "600",
              background: "#E3EDFF",
              color: "#1D5FD6",
              whiteSpace: "nowrap",
            }}
          >
            Split by you · 2 categories
          </span>
        </span>
      </div>
      <div style={{ padding: "4px 26px 0" }}>
        <div style={{ padding: "10px 0", borderTop: "1px solid #EDF1F8" }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "10px",
              fontSize: "14px",
              color: "#0F172A",
            }}
          >
            <span style={{ flex: "1", fontWeight: "500" }}>
              Milwaukee cordless drill
            </span>
            <span style={{ fontWeight: "600" }}>$299.99</span>
            <span
              style={{
                display: "inline-block",
                padding: "5px 12px",
                borderRadius: "999px",
                fontSize: "12px",
                fontWeight: "600",
                background: "#E3EDFF",
                color: "#1D5FD6",
                whiteSpace: "nowrap",
              }}
            >
              Business
            </span>
          </div>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "6px",
              margin: "6px 0 0 14px",
            }}
          >
            <span
              style={{
                padding: "3px 10px",
                borderRadius: "999px",
                fontSize: "11px",
                fontWeight: "600",
                background: "#F1F5F9",
                color: "#64748B",
              }}
            >
              Power tool
            </span>
            <span
              style={{
                fontSize: "10px",
                fontWeight: "700",
                letterSpacing: "0.06em",
                padding: "3px 7px",
                borderRadius: "6px",
                background: "#EEF2F7",
                color: "#64748B",
              }}
            >
              AUTO
            </span>
          </div>
        </div>
        <div style={{ padding: "10px 0", borderTop: "1px solid #EDF1F8" }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "10px",
              fontSize: "14px",
              color: "#0F172A",
            }}
          >
            <span style={{ flex: "1", fontWeight: "500" }}>
              Google Nest thermostat
            </span>
            <span style={{ fontWeight: "600" }}>$129.99</span>
            <span
              style={{
                display: "inline-block",
                padding: "5px 12px",
                borderRadius: "999px",
                fontSize: "12px",
                fontWeight: "600",
                background: "#FFF1BF",
                color: "#7A5A00",
                whiteSpace: "nowrap",
              }}
            >
              Personal
            </span>
          </div>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "6px",
              margin: "6px 0 0 14px",
            }}
          >
            <span
              style={{
                padding: "3px 10px",
                borderRadius: "999px",
                fontSize: "11px",
                fontWeight: "600",
                background: "#F1F5F9",
                color: "#64748B",
              }}
            >
              Home improvement
            </span>
            <span
              style={{
                fontSize: "10px",
                fontWeight: "700",
                letterSpacing: "0.06em",
                padding: "3px 7px",
                borderRadius: "6px",
                background: "#EEF2F7",
                color: "#64748B",
              }}
            >
              AUTO
            </span>
          </div>
        </div>
      </div>
      <div style={{ padding: "0 26px" }}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: "10px",
            padding: "12px 0",
            borderTop: "1px solid #EDF1F8",
            fontSize: "14px",
          }}
        >
          <span style={{ color: "#64748B" }}>Payment method</span>
          <span
            style={{
              display: "flex",
              alignItems: "center",
              gap: "8px",
              fontWeight: "600",
              color: "#0F172A",
              whiteSpace: "nowrap",
            }}
          >
            <span
              aria-hidden="true"
              style={{
                padding: "3px 6px",
                borderRadius: "4px",
                background: "#1A1F71",
                color: "#FFFFFF",
                fontStyle: "italic",
                fontWeight: "800",
                fontSize: "11px",
              }}
            >
              VISA
            </span>
            <span>Bank of America *1819</span>
            <span
              style={{
                fontSize: "10px",
                fontWeight: "700",
                letterSpacing: "0.06em",
                padding: "3px 7px",
                borderRadius: "6px",
                background: "#EEF2F7",
                color: "#64748B",
              }}
            >
              AUTO
            </span>
          </span>
        </div>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            padding: "14px 0 16px",
            borderTop: "1px solid #EDF1F8",
          }}
        >
          <span
            style={{ fontSize: "15px", fontWeight: "600", color: "#0F172A" }}
          >
            Total
          </span>
          <span
            style={{
              fontFamily: "'Bricolage Grotesque', sans-serif",
              fontWeight: "800",
              fontSize: "28px",
              letterSpacing: "-0.02em",
              color: "#0F172A",
            }}
          >
            $462.23
          </span>
        </div>
      </div>
      <div style={{ height: "10px" }}></div>
    </div>
  </>
);
