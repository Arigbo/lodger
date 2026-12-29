import { describe, expect, it } from "vitest";
import { FALLBACK_LISTING_IMAGES, MIN_LISTING_PHOTOS, fallbackListingImage, listingCover } from "./listing-images";
import { countListingPhotos } from "./property-drafts";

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

describe("countListingPhotos", () => {
  const file = { length: 1 };

  it("counts chosen files and photos saved with a draft, but not the video", () => {
    const values = { kitchenImage: file, bedroomImage: null, propertyVideo: file };
    expect(countListingPhotos(values, { bathroom: "https://x/b.jpg", video: "https://x/v.mp4" })).toBe(2);
  });

  it("doesn't count a slot twice when it has both a new file and a saved photo", () => {
    expect(countListingPhotos({ kitchenImage: file }, { kitchen: "https://x/k.jpg" })).toBe(1);
  });

  it("requires at least three photos", () => {
    expect(MIN_LISTING_PHOTOS).toBe(3);
  });
});
