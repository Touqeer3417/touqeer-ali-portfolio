import { ImageResponse } from "next/og";

import { siteConfig } from "@/lib/site";

export const size = { width: 64, height: 64 };
export const contentType = "image/png";

// Generated brand mark (replaces the profile photo that was used as the favicon,
// which is unreadable at 16-32 px).
export default function Icon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#080b0d",
          color: "#75f5b5",
          fontSize: 34,
          fontWeight: 700,
          borderRadius: 14,
          letterSpacing: -1,
        }}
      >
        {siteConfig.shortName}
      </div>
    ),
    { ...size },
  );
}
