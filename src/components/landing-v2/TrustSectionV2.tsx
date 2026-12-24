import { useReveal } from "./useReveal";

const trustPoints = [
  {
    icon: (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
        <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
      </svg>
    ),
    title: "Zero Sponsored Picks",
    description:
      "We don't take money from brands. Ever. Our recommendations are based purely on fit and quality.",
    status: "VERIFIED",
  },
  {
    icon: (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
        <circle cx="12" cy="12" r="3" />
      </svg>
    ),
    title: "Transparent Reasoning",
    description:
      "Every recommendation comes with clear explanations. You'll know exactly why each pick works for you.",
    status: "ACTIVE",
  },
  {
    icon: (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
        <path d="M20.84 4.61a5.5 5.5 0 00-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 00-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 000-7.78z" />
      </svg>
    ),
    title: "Built by Enthusiasts",
    description:
      "We've been through the frustration of bad gear purchases. This tool exists because we needed it ourselves.",
    status: "CONFIRMED",
  },
  {
    icon: (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
        <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
      </svg>
    ),
    title: "Data-Driven Matching",
    description:
      "We don't test products ourselves. We score curated specs, manufacturer data, and published reviews such as RTINGS against your answers.",
    status: "ENABLED",
  },
];

const TrustSectionV2 = () => {
  const { ref, revealed } = useReveal(0.1);

  return (
    <section
      id="why-trust-us"
      ref={ref}
      className="relative py-24 md:py-32"
      style={{ background: "var(--v2-bg-surface)" }}
    >
      {/* Top border */}
      <div
        className="absolute top-0 left-0 right-0 h-px"
        style={{
          background:
            "linear-gradient(90deg, transparent, var(--v2-border-bright), transparent)",
        }}
      />

      <div className="max-w-7xl mx-auto px-5 sm:px-8">
        {/* Header */}
        <div className="text-center mb-16 md:mb-20">
          <div
            className={`v2-reveal ${revealed ? "v2-revealed" : ""}`}
            style={{
              fontFamily: "var(--v2-font-mono)",
              fontSize: "11px",
              letterSpacing: "0.15em",
              color: "var(--v2-primary)",
              marginBottom: "16px",
              textTransform: "uppercase",
            }}
          >
            [ System Integrity ]
          </div>
          <h2
            className={`v2-reveal v2-reveal-d1 ${revealed ? "v2-revealed" : ""}`}
            style={{
              fontFamily: "var(--v2-font-display)",
              fontSize: "clamp(28px, 4vw, 48px)",
              letterSpacing: "0.03em",
              marginBottom: "12px",
            }}
          >
            WHY{" "}
            <span
              style={{
                background: "linear-gradient(135deg, var(--v2-primary), #00cc7d)",
                WebkitBackgroundClip: "text",
                WebkitTextFillColor: "transparent",
                backgroundClip: "text",
              }}
            >
              TRUST US
            </span>
          </h2>
          <p
            className={`v2-reveal v2-reveal-d2 ${revealed ? "v2-revealed" : ""}`}
            style={{
              fontFamily: "var(--v2-font-body)",
              fontSize: "17px",
              color: "var(--v2-text-muted)",
              maxWidth: "560px",
              margin: "0 auto",
            }}
          >
            We're not here to push products. We're here to help you stop wasting
            money on gear that doesn't fit.
          </p>
        </div>

        {/* Trust Points Grid */}
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5 lg:gap-6">
          {trustPoints.map((point, index) => (
            <div
              key={point.title}
              className={`v2-reveal ${revealed ? "v2-revealed" : ""}`}
              style={{ transitionDelay: `${0.15 + index * 0.1}s` }}
            >
              <div className="v2-card v2-card-glow group text-center" style={{ padding: "28px 20px" }}>
                {/* Status indicator */}
                <div
                  style={{
                    fontFamily: "var(--v2-font-mono)",
                    fontSize: "9px",
                    letterSpacing: "0.15em",
                    color: "var(--v2-primary)",
                    marginBottom: "16px",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: "6px",
                  }}
                >
                  <span
                    style={{
                      width: "6px",
                      height: "6px",
                      borderRadius: "50%",
                      background: "var(--v2-primary)",
                      display: "inline-block",
                      animation: "v2-blink 2s step-end infinite",
                    }}
                  />
                  {point.status}
                </div>

                {/* Icon */}
                <div
                  className="mx-auto mb-5"
                  style={{
                    width: "56px",
                    height: "56px",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    border: "1px solid var(--v2-border)",
                    background: "var(--v2-primary-dim)",
                    color: "var(--v2-primary)",
                    transition: "background 0.3s ease, color 0.3s ease",
                    clipPath:
                      "polygon(50% 0%, 100% 25%, 100% 75%, 50% 100%, 0% 75%, 0% 25%)",
                  }}
                >
                  {point.icon}
                </div>

                {/* Title */}
                <h3
                  style={{
                    fontFamily: "var(--v2-font-ui)",
                    fontSize: "16px",
                    fontWeight: 700,
                    marginBottom: "8px",
                    letterSpacing: "0.02em",
                  }}
                >
                  {point.title}
                </h3>

                {/* Description */}
                <p
                  style={{
                    fontFamily: "var(--v2-font-body)",
                    fontSize: "14px",
                    lineHeight: 1.7,
                    color: "var(--v2-text-muted)",
                  }}
                >
                  {point.description}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default TrustSectionV2;
