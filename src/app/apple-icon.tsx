import { ImageResponse } from "next/og";

import { siteConfig } from "@/lib/site";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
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
          fontSize: 96,
          fontWeight: 700,
          letterSpacing: -3,
        }}
      >
        {siteConfig.shortName}
      </div>
    ),
    { ...size },
  );
}
