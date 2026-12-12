import { ImageResponse } from "next/og";

export const OG_SIZE = { width: 1200, height: 630 } as const;

type OgImageContent = {
  eyebrow: string;
  title: string;
  description: string;
  footer: string;
};

function truncate(text: string, max: number): string {
  return text.length <= max ? text : `${text.slice(0, max - 1).trimEnd()}…`;
}

/**
 * Social-preview card (Open Graph / Twitter). Rendered at build time or on
 * demand by next/og, so previews work on platforms that ignore SVG images.
 * Colours match the dark theme tokens in globals.css.
 */
export function renderOgImage({
  eyebrow,
  title,
  description,
  footer,
}: OgImageContent): ImageResponse {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px 72px",
          background: "#080b0d",
          backgroundImage:
            "radial-gradient(circle at 85% 10%, rgba(117,245,181,0.16), rgba(8,11,13,0) 55%)",
          color: "#eef4ef",
          fontFamily: "sans-serif",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 16,
            fontSize: 26,
            letterSpacing: 4,
            textTransform: "uppercase",
            color: "#75f5b5",
          }}
        >
          <div
            style={{
              width: 14,
              height: 14,
              borderRadius: 999,
              background: "#75f5b5",
            }}
          />
          {eyebrow}
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 28 }}>
          <div
            style={{
              fontSize: title.length > 28 ? 84 : 104,
              fontWeight: 700,
              lineHeight: 1.02,
              letterSpacing: -3,
            }}
          >
            {truncate(title, 60)}
          </div>
          <div
            style={{
              fontSize: 34,
              lineHeight: 1.35,
              color: "#bdc8c1",
              maxWidth: 980,
            }}
          >
            {truncate(description, 150)}
          </div>
        </div>

        <div
          style={{
            display: "flex",
            fontSize: 28,
            color: "#89938f",
            letterSpacing: 1,
          }}
        >
          {footer}
        </div>
      </div>
    ),
    { ...OG_SIZE },
  );
}
