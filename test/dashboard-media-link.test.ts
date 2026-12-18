import { classifyMediaLink, isYouTubeLink } from '../apps/dashboard-web/src/lib/mediaLink';

describe('classifyMediaLink (add-product link field)', () => {
  it('classifies YouTube links of all host shapes as youtube', () => {
    expect(classifyMediaLink('https://www.youtube.com/watch?v=abc123')).toBe('youtube');
    expect(classifyMediaLink('https://youtube.com/shorts/xYz')).toBe('youtube');
    expect(classifyMediaLink('https://youtu.be/abc123')).toBe('youtube');
    expect(classifyMediaLink('https://music.youtube.com/watch?v=x')).toBe('youtube');
    expect(classifyMediaLink('https://m.youtube.com/watch?v=x&t=30s')).toBe('youtube');
    expect(isYouTubeLink('https://youtu.be/abc123')).toBe(true);
  });

  it('classifies external image URLs as image', () => {
    expect(
      classifyMediaLink('https://tse1.mm.bing.net/th/id/OIP.vBBVlIOdbnNycA6_8VthwQHaFj?r=0.5')
    ).toBe('image');
    expect(classifyMediaLink('http://example.com/img/photo.jpg')).toBe('image');
    expect(classifyMediaLink('https://cdn.example.io/a/b/c.png?w=800')).toBe('image');
    expect(isYouTubeLink('https://tse1.mm.bing.net/th/id/OIP')).toBe(false);
  });

  it('never treats image hosts as youtube even when the path mentions youtube', () => {
    expect(classifyMediaLink('https://example.com/youtube.com')).toBe('image');
    expect(classifyMediaLink('https://notyoutube.com/watch?v=x')).toBe('image');
  });

  it('returns empty for blank input', () => {
    expect(classifyMediaLink('')).toBe('empty');
    expect(classifyMediaLink('   ')).toBe('empty');
  });

  it('returns other for junk, partial typing and non-http protocols', () => {
    expect(classifyMediaLink('not a url')).toBe('other');
    expect(classifyMediaLink('https://')).toBe('other');
    expect(classifyMediaLink('ftp://example.com/a.jpg')).toBe('other');
    expect(classifyMediaLink('data:image/png;base64,AAAA')).toBe('other');
    expect(classifyMediaLink('javascript:alert(1)')).toBe('other');
  });

  it('trims surrounding whitespace before classifying', () => {
    expect(classifyMediaLink('  https://youtu.be/abc123  ')).toBe('youtube');
    expect(classifyMediaLink(' https://example.com/a.jpg ')).toBe('image');
  });
});
