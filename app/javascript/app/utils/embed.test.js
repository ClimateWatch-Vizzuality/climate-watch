import { getEmbedConfig, getFullSiteLink, getEmbedSubtitle } from './embed';

const at = (pathname, search = '') => ({ pathname, search });

describe('getEmbedConfig', () => {
  it('leaves pages outside /embed as they are', () => {
    const config = getEmbedConfig(at('/net-zero-tracker'));
    expect(config.isEmbed).toBe(false);
    expect(config.isStreamlined).toBe(false);
    expect(config.showFilters).toBe(true);
    expect(config.showTable).toBe(true);
  });

  it('hides filters and table in an embed by default', () => {
    const config = getEmbedConfig(at('/embed/ghg-emissions'));
    expect(config.isStreamlined).toBe(true);
    expect(config.showFilters).toBe(false);
    expect(config.showTable).toBe(false);
    expect(config.showButtons).toBe(true);
  });

  it('reads the options from the address', () => {
    const config = getEmbedConfig(
      at(
        '/embed/ghg-emissions',
        '?filters=true&table=true&buttons=false&title=My%20title&subtitle=Mine'
      )
    );
    expect(config.showFilters).toBe(true);
    expect(config.showTable).toBe(true);
    expect(config.showButtons).toBe(false);
    expect(config.title).toBe('My title');
    expect(config.subtitle).toBe('Mine');
  });

  it('keeps the NDC Partnership embed as it is', () => {
    const config = getEmbedConfig(at('/embed/ndcs-explore', '?isNdcp=true'));
    expect(config.isEmbed).toBe(true);
    expect(config.isStreamlined).toBe(false);
    expect(config.showFilters).toBe(true);
  });
});

describe('getFullSiteLink', () => {
  it('drops /embed and the embed options, keeps the selection', () => {
    expect(
      getFullSiteLink(
        at('/embed/ghg-emissions', '?breakBy=sector&filters=true&title=x')
      )
    ).toBe('/ghg-emissions?breakBy=sector');
  });
});

describe('getEmbedSubtitle', () => {
  it('names the indicator and the location', () => {
    expect(getEmbedSubtitle('Net-zero Target Status', ['World'])).toBe(
      'Net-zero Target Status for World'
    );
  });

  it('joins up to three locations and counts the rest', () => {
    expect(getEmbedSubtitle('X', ['A', 'B', 'C'])).toBe('X for A, B and C');
    expect(getEmbedSubtitle('X', ['A', 'B', 'C', 'D', 'E'])).toBe(
      'X for A, B, C and 2 more'
    );
  });

  it('returns nothing without an indicator', () => {
    expect(getEmbedSubtitle(undefined, ['World'])).toBe(null);
  });
});
