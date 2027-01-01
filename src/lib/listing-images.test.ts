import { describe, expect, it } from "vitest";
import { FALLBACK_LISTING_IMAGES, MIN_LISTING_PHOTOS, fallbackListingImage, listingCover } from "./listing-images";

describe("listingCover", () => {
  it("uses the listing's first photo when it has one", () => {
    expect(listingCover({ id: "a", images: ["", "https://x/1.jpg"] })).toEqual({ src: "https://x/1.jpg", isFallback: false });
  });

  it("falls back to a labelled example photo when there are none", () => {
    const cover = listingCover({ id: "a", images: [] });
    expect(cover.isFallback).toBe(true);
    expect(FALLBACK_LISTING_IMAGES).toContain(cover.src);
  });

  it("picks the same fallback for a listing every time", () => {
    expect(fallbackListingImage("listing-42")).toBe(fallbackListingImage("listing-42"));
  });
});

describe("MIN_LISTING_PHOTOS", () => {
  it("requires at least three photos (firestore.rules checks the same number)", () => {
    expect(MIN_LISTING_PHOTOS).toBe(3);
  });
});
