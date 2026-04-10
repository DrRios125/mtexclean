import { ImageResponse } from "next/og";

export const size = {
  width: 192,
  height: 192,
};

export const contentType = "image/png";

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
          background: "#0F5C5B",
          borderRadius: 42,
          color: "#F8FBFA",
          fontSize: 118,
          fontWeight: 700,
        }}
      >
        M
      </div>
    ),
    size,
  );
}
