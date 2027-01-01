import { describe, expect, it } from 'vitest';
import { addPhotos, draftMediaUrls, draftPhotos, makeCover, photoLabelText, photoUrls, suggestedLabel, type ListingPhoto } from './listing-photos';

const p = (url: string, label: ListingPhoto['label'] = 'room'): ListingPhoto => ({ url, label });

describe('draftPhotos', () => {
  it('reads the photos list, cleaning unknown labels', () => {
    expect(draftPhotos({ photos: [p('a'), { url: 'b', label: 'livingRoom' as never }, { url: '', label: 'room' }] })).toEqual([p('a'), p('b', 'other')]);
  });

  it('turns older one-photo-per-slot drafts into photos, room first', () => {
    expect(draftPhotos({ kitchen: 'k', bedroom: 'b', bathroom: 't', video: 'v' })).toEqual([p('b', 'room'), p('t', 'bathroom'), p('k', 'kitchen')]);
  });

  it('handles a missing media object', () => {
    expect(draftPhotos(undefined)).toEqual([]);
  });
});

describe('draftMediaUrls', () => {
  it('lists every stored file once, including the video and old slots', () => {
    expect(draftMediaUrls({ photos: [p('a'), p('b')], video: 'v', kitchen: 'a', other: 'o' }).sort()).toEqual(['a', 'b', 'o', 'v']);
  });
});

describe('makeCover', () => {
  it('moves the chosen photo first and keeps the rest in order', () => {
    expect(photoUrls(makeCover([p('a'), p('b'), p('c')], 2))).toEqual(['c', 'a', 'b']);
  });

  it('ignores the current cover and out-of-range indexes', () => {
    const photos = [p('a'), p('b')];
    expect(makeCover(photos, 0)).toBe(photos);
    expect(makeCover(photos, 5)).toBe(photos);
  });
});

describe('addPhotos', () => {
  it('adds several photos at once, skipping duplicates', () => {
    expect(photoUrls(addPhotos([p('a')], [p('b'), p('a'), p('c')]))).toEqual(['a', 'b', 'c']);
  });

  it('stops at the limit', () => {
    expect(addPhotos([p('a')], [p('b'), p('c')], 2)).toHaveLength(2);
  });
});

describe('suggestedLabel', () => {
  it('suggests the next kind of photo students look for', () => {
    expect(suggestedLabel([])).toBe('room');
    expect(suggestedLabel([p('a', 'room')])).toBe('bathroom');
    expect(suggestedLabel([p('a', 'room'), p('b', 'bathroom'), p('c', 'kitchen')])).toBe('building');
    expect(suggestedLabel([p('a', 'room'), p('b', 'bathroom'), p('c', 'kitchen'), p('d', 'building')])).toBe('other');
  });
});

describe('photoLabelText', () => {
  it('uses labels that fit student homes', () => {
    expect(photoLabelText('bathroom')).toBe('Bathroom & toilet');
    expect(photoLabelText('kitchen')).toBe('Kitchen / cooking area');
    expect(photoLabelText('nonsense')).toBe('Other');
  });
});
