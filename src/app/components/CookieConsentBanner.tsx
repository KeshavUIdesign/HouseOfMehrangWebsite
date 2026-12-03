import React, { useState, useEffect } from "react"

interface CookieConsentConfig {
  enabled: boolean
  headline: string
  body: string
  privacyPolicyLink: string
  cookieDurationDays: number
  categories: {
    essential: boolean
    analytics: boolean
    marketing: boolean
  }
}

export function CookieConsentBanner() {
  const [visible, setVisible] = useState(false)
  const [showPreferences, setShowPreferences] = useState(false)
  const [config, setConfig] = useState<CookieConsentConfig | null>(null)

  // Granular choices
  const [analyticsConsent, setAnalyticsConsent] = useState(false)
  const [marketingConsent, setMarketingConsent] = useState(false)

  useEffect(() => {
    // 1. Check if user already made a choice
    const savedConsent = localStorage.getItem("hom_cookie_consent")
    if (savedConsent) {
      try {
        const parsed = JSON.parse(savedConsent)
        // If analytics consent was previously granted, activate tracking scripts
        if (parsed.analytics) {
          loadTrackingScripts()
        }
      } catch {}
      return
    }

    // 2. Fetch studio DPDP cookie settings from backend
    fetch("/api/analytics/config")
      .then((res) => res.json())
      .then((data) => {
        if (data.cookieConsent && data.cookieConsent.enabled) {
          setConfig(data.cookieConsent)
          setVisible(true)
        }
      })
      .catch(() => {
        // Fallback default
        setConfig({
          enabled: true,
          headline: "We honour your privacy under India's DPDP Act",
          body: "House of Mehrang uses essential cookies to ensure secure digital atelier browsing and optional analytics cookies to evaluate design interest.",
          privacyPolicyLink: "/privacy",
          cookieDurationDays: 180,
          categories: { essential: true, analytics: false, marketing: false },
        })
        setVisible(true)
      })
  }, [])

  const loadTrackingScripts = () => {
    fetch("/api/analytics/config")
      .then((res) => res.json())
      .then((data) => {
        // Load Google Analytics 4 if configured
        if (data.ga4Id && !window.document.getElementById("ga4-script")) {
          const script = document.createElement("script")
          script.id = "ga4-script"
          script.async = true
          script.src = `https://www.googletagmanager.com/gtag/js?id=${data.ga4Id}`
          document.head.appendChild(script)

          const inlineScript = document.createElement("script")
          inlineScript.id = "ga4-inline"
          inlineScript.innerHTML = `
            window.dataLayer = window.dataLayer || [];
            function gtag(){dataLayer.push(arguments);}
            gtag('js', new Date());
            gtag('config', '${data.ga4Id}', { anonymize_ip: true });
          `
          document.head.appendChild(inlineScript)
        }

        // Load Microsoft Clarity if configured
        if (data.clarityId && !window.document.getElementById("clarity-script")) {
          const clarityScript = document.createElement("script")
          clarityScript.id = "clarity-script"
          clarityScript.innerHTML = `
            (function(c,l,a,r,i,t,y){
                c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};
                t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;
                y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);
            })(window, document, "clarity", "script", "${data.clarityId}");
          `
          document.head.appendChild(clarityScript)
        }
      })
      .catch(() => {})
  }

  const handleAcceptAll = () => {
    const consent = {
      essential: true,
      analytics: true,
      marketing: true,
      timestamp: new Date().toISOString(),
    }
    localStorage.setItem("hom_cookie_consent", JSON.stringify(consent))
    loadTrackingScripts()
    setVisible(false)
  }

  const handleEssentialOnly = () => {
    const consent = {
      essential: true,
      analytics: false,
      marketing: false,
      timestamp: new Date().toISOString(),
    }
    localStorage.setItem("hom_cookie_consent", JSON.stringify(consent))
    setVisible(false)
  }

  const handleSaveCustom = () => {
    const consent = {
      essential: true,
      analytics: analyticsConsent,
      marketing: marketingConsent,
      timestamp: new Date().toISOString(),
    }
    localStorage.setItem("hom_cookie_consent", JSON.stringify(consent))
    if (analyticsConsent) {
      loadTrackingScripts()
    }
    setVisible(false)
  }

  if (!visible || !config) return null

  return (
    <div
      role="region"
      aria-label="Privacy and Cookie Consent"
      style={{
        position: "fixed",
        bottom: "24px",
        right: "24px",
        maxWidth: "440px",
        width: "calc(100vw - 48px)",
        background: "#0F4C5C",
        color: "#FFFFFF",
        borderRadius: "12px",
        boxShadow: "0 20px 40px -10px rgba(0, 0, 0, 0.4), 0 0 0 1px rgba(255, 255, 255, 0.1)",
        padding: "24px",
        zIndex: 999999,
        fontFamily: "'Hanken Grotesk', -apple-system, BlinkMacSystemFont, sans-serif",
        animation: "fadeInUp 0.3s cubic-bezier(0.16, 1, 0.3, 1)",
      }}
    >
      <div style={{ display: "flex", alignItems: "flex-start", gap: "12px", marginBottom: "12px" }}>
        <span style={{ fontSize: "20px" }}>🛡️</span>
        <div>
          <h3 style={{ fontSize: "15px", fontWeight: "600", margin: "0 0 4px", color: "#F9FAFB", letterSpacing: "-0.01em" }}>
            {config.headline}
          </h3>
          <span style={{ fontSize: "11px", color: "#D48B38", textTransform: "uppercase", letterSpacing: "0.06em", fontWeight: "600" }}>
            DPDP ACT COMPLIANT ATELIER
          </span>
        </div>
      </div>

      <p style={{ fontSize: "12px", color: "#E5E7EB", margin: "0 0 16px", lineHeight: "1.5" }}>
        {config.body} &nbsp;
        <a
          href={config.privacyPolicyLink || "/privacy"}
          style={{ color: "#D48B38", textDecoration: "underline", fontWeight: "500" }}
        >
          Read Privacy Policy
        </a>
      </p>

      {/* Expanded Granular Preferences Drawer */}
      {showPreferences && (
        <div
          style={{
            background: "rgba(255, 255, 255, 0.08)",
            borderRadius: "8px",
            padding: "14px",
            marginBottom: "16px",
            display: "flex",
            flexDirection: "column",
            gap: "10px",
            fontSize: "12px",
            border: "1px solid rgba(255, 255, 255, 0.12)",
          }}
        >
          <label style={{ display: "flex", alignItems: "center", justifyContent: "space-between", cursor: "not-allowed" }}>
            <span>
              <strong>Essential Session Cookies</strong>
              <div style={{ fontSize: "11px", color: "#9CA3AF" }}>Required for cart, visualizer & secure login</div>
            </span>
            <input type="checkbox" checked disabled style={{ width: "16px", height: "16px", accentColor: "#D48B38" }} />
          </label>

          <label style={{ display: "flex", alignItems: "center", justifyContent: "space-between", cursor: "pointer" }}>
            <span>
              <strong>Analytics & Discovery Measurement</strong>
              <div style={{ fontSize: "11px", color: "#9CA3AF" }}>Helps our studio understand artwork popularity</div>
            </span>
            <input
              type="checkbox"
              checked={analyticsConsent}
              onChange={(e) => setAnalyticsConsent(e.target.checked)}
              style={{ width: "16px", height: "16px", accentColor: "#D48B38" }}
            />
          </label>

          <label style={{ display: "flex", alignItems: "center", justifyContent: "space-between", cursor: "pointer" }}>
            <span>
              <strong>Design Inspiration Personalisation</strong>
              <div style={{ fontSize: "11px", color: "#9CA3AF" }}>Tailored wall art recommendations</div>
            </span>
            <input
              type="checkbox"
              checked={marketingConsent}
              onChange={(e) => setMarketingConsent(e.target.checked)}
              style={{ width: "16px", height: "16px", accentColor: "#D48B38" }}
            />
          </label>
        </div>
      )}

      {/* Action Buttons */}
      <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
        {!showPreferences ? (
          <>
            <div style={{ display: "flex", gap: "8px" }}>
              <button
                type="button"
                onClick={handleAcceptAll}
                style={{
                  flex: 1,
                  padding: "10px 16px",
                  background: "#D48B38",
                  color: "#FFFFFF",
                  border: "none",
                  borderRadius: "6px",
                  fontSize: "13px",
                  fontWeight: "600",
                  cursor: "pointer",
                  transition: "background 0.15s ease",
                }}
              >
                Accept All
              </button>
              <button
                type="button"
                onClick={handleEssentialOnly}
                style={{
                  flex: 1,
                  padding: "10px 16px",
                  background: "rgba(255, 255, 255, 0.12)",
                  color: "#FFFFFF",
                  border: "1px solid rgba(255, 255, 255, 0.2)",
                  borderRadius: "6px",
                  fontSize: "13px",
                  fontWeight: "500",
                  cursor: "pointer",
                }}
              >
                Essential Only
              </button>
            </div>
            <button
              type="button"
              onClick={() => setShowPreferences(true)}
              style={{
                background: "transparent",
                border: "none",
                color: "#9CA3AF",
                fontSize: "12px",
                cursor: "pointer",
                textAlign: "center",
                padding: "4px",
                textDecoration: "underline",
              }}
            >
              Customise Preferences
            </button>
          </>
        ) : (
          <div style={{ display: "flex", gap: "8px" }}>
            <button
              type="button"
              onClick={handleSaveCustom}
              style={{
                flex: 1,
                padding: "10px 16px",
                background: "#D48B38",
                color: "#FFFFFF",
                border: "none",
                borderRadius: "6px",
                fontSize: "13px",
                fontWeight: "600",
                cursor: "pointer",
              }}
            >
              Save My Preferences
            </button>
            <button
              type="button"
              onClick={() => setShowPreferences(false)}
              style={{
                padding: "10px 16px",
                background: "transparent",
                color: "#E5E7EB",
                border: "1px solid rgba(255, 255, 255, 0.2)",
                borderRadius: "6px",
                fontSize: "13px",
                cursor: "pointer",
              }}
            >
              Back
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
