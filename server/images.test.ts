import { describe, expect, it } from "vitest";
import { MAX_IMAGE_BYTES, parseImageDataUrl } from "./images";

const url = (mime: string, bytes: Buffer) => `data:${mime};base64,${bytes.toString("base64")}`;
const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4]);

describe("product photo validation", () => {
  it("accepts a real JPEG header", () => expect(parseImageDataUrl(url("image/jpeg", jpeg)).mime).toBe("image/jpeg"));
  it("rejects SVG and HTML", () => {
    expect(() => parseImageDataUrl(url("image/svg+xml", Buffer.from("<svg/>")))).toThrow();
    expect(() => parseImageDataUrl(url("text/html", Buffer.from("<p>")))).toThrow();
  });
  it("rejects content that does not match its declared type", () => expect(() => parseImageDataUrl(url("image/png", jpeg))).toThrow());
  it("rejects oversized photos", () => expect(() => parseImageDataUrl(url("image/jpeg", Buffer.concat([jpeg, Buffer.alloc(MAX_IMAGE_BYTES)])))).toThrow());
});
