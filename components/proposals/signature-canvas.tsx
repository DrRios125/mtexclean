"use client";

import { useEffect, useRef } from "react";
import SignaturePad from "signature_pad";

import { cn } from "@/lib/utils";

export function SignatureCanvas({
  value,
  onChange,
  disabled = false,
}: {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const padRef = useRef<SignaturePad | null>(null);
  const valueRef = useRef(value);

  useEffect(() => {
    valueRef.current = value;
  }, [value]);

  useEffect(() => {
    const canvas = canvasRef.current;

    if (!canvas) {
      return undefined;
    }

    const resize = () => {
      const ratio = Math.max(window.devicePixelRatio || 1, 1);
      const rect = canvas.getBoundingClientRect();

      canvas.width = rect.width * ratio;
      canvas.height = rect.height * ratio;
      const context = canvas.getContext("2d");
      context?.scale(ratio, ratio);
      context?.clearRect(0, 0, rect.width, rect.height);

      if (valueRef.current && padRef.current) {
        padRef.current.fromDataURL(valueRef.current, {
          ratio,
          width: rect.width,
          height: rect.height,
        });
      }
    };

    const pad = new SignaturePad(canvas, {
      backgroundColor: "rgb(255,255,255)",
      penColor: "rgb(23,48,56)",
      minWidth: 0.8,
      maxWidth: 2.1,
      throttle: 8,
    });
    padRef.current = pad;
    resize();
    const handleEndStroke = () => {
      onChange(pad.isEmpty() ? "" : pad.toDataURL("image/png"));
    };

    pad.addEventListener("endStroke", handleEndStroke);

    window.addEventListener("resize", resize);

    return () => {
      window.removeEventListener("resize", resize);
      pad.removeEventListener("endStroke", handleEndStroke);
      pad.off();
      padRef.current = null;
    };
  }, [onChange]);

  useEffect(() => {
    const pad = padRef.current;

    if (!pad) {
      return;
    }

    if (!value) {
      pad.clear();
      return;
    }

    if (pad.toDataURL("image/png") !== value) {
      pad.fromDataURL(value);
    }
  }, [value]);

  return (
    <div
      className={cn(
        "overflow-hidden rounded-[1.5rem] border border-border/70 bg-white shadow-inner",
        disabled && "pointer-events-none opacity-60",
      )}
    >
      <canvas
        ref={canvasRef}
        className="block h-64 w-full touch-none bg-[linear-gradient(180deg,rgba(248,244,236,0.62),rgba(255,255,255,1))]"
      />
    </div>
  );
}
